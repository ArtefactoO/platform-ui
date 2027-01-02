import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { SearchInput } from './search-input'

function SearchInputHarness({ collapsible = false } = {}) {
  const [value, setValue] = useState('')
  return (
    <SearchInput
      value={value}
      onChange={setValue}
      ariaLabel="Поиск аккаунта"
      collapsible={collapsible}
    />
  )
}

describe('SearchInput', () => {
  it('shows one shared clear action only while the query is not empty', async () => {
    const user = userEvent.setup()
    render(<SearchInputHarness />)

    const input = screen.getByRole('textbox', { name: 'Поиск аккаунта' })
    expect(screen.queryByRole('button', { name: 'Очистить поиск' })).not.toBeInTheDocument()

    await user.type(input, 'test')
    expect(input).toHaveValue('test')

    const clear = screen.getByRole('button', { name: 'Очистить поиск' })
    expect(clear).toHaveClass('ui-control-feedback', 'ui-touch-target')
    clear.focus()
    await user.keyboard('{Enter}')
    expect(input).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Очистить поиск' })).not.toBeInTheDocument()
  })

  it.each([false, true])('keeps clear disabled with collapsible=%s', async collapsible => {
    const user = userEvent.setup()
    let changes = 0
    render(<SearchInput value="test" onChange={() => changes++} collapsible={collapsible} disabled ariaLabel="Поиск" />)
    expect(screen.getByRole('textbox', { name: 'Поиск' })).toBeDisabled()
    const clear = screen.getByRole('button', { name: 'Очистить поиск' })
    expect(clear).toBeDisabled()
    await user.click(clear)
    fireEvent.keyDown(clear, { key: 'Escape' })
    expect(changes).toBe(0)
  })

  it('supports a compact shared toolbar presentation', () => {
    render(
      <SearchInput
        value=""
        onChange={() => undefined}
        ariaLabel="Компактный поиск"
        density="compact"
        className="w-72"
      />,
    )

    expect(screen.getByRole('textbox', { name: 'Компактный поиск' })).toHaveClass(
      'input',
      'text-xs',
    )
    expect(screen.getByRole('textbox', { name: 'Компактный поиск' }).parentElement).toHaveClass(
      'w-72',
    )
  })
})

describe('collapsible SearchInput', () => {
  it('opens from the keyboard, focuses the field and clamps the width to its container', async () => {
    const user = userEvent.setup()
    render(<SearchInputHarness collapsible />)

    const trigger = screen.getByRole('button', { name: 'Поиск аккаунта', expanded: false })
    expect(trigger).toHaveClass('size-8')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.tab()
    expect(trigger).toHaveFocus()
    await user.keyboard('{Enter}')

    const input = screen.getByRole('textbox', { name: 'Поиск аккаунта' })
    expect(input).toHaveFocus()
    expect(input.parentElement).toHaveClass('w-64', 'sm:w-72', 'max-w-full', 'min-w-0', 'ui-motion-reduce:transition-none')
  })

  it('preserves a query on blur, clears it with Escape, then restores focus to the trigger', async () => {
    const user = userEvent.setup()
    const outsideKey = vi.fn()
    render(<div onKeyDown={outsideKey}><SearchInputHarness collapsible /><button>Дальше</button></div>)

    await user.click(screen.getByRole('button', { name: 'Поиск аккаунта' }))
    const input = screen.getByRole('textbox', { name: 'Поиск аккаунта' })
    await user.type(input, 'queue')
    await user.click(screen.getByRole('button', { name: 'Дальше' }))
    expect(input).toHaveValue('queue')
    expect(screen.getByRole('button', { name: 'Очистить поиск' })).toBeVisible()

    await user.click(input)
    outsideKey.mockClear()
    await user.keyboard('{Escape}')
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Поиск аккаунта', expanded: false })).toHaveFocus()
    expect(outsideKey).not.toHaveBeenCalled()
  })

  it('collapses an empty field when focus leaves and follows external filter changes', async () => {
    const user = userEvent.setup()
    const example = (value: string) => <>
      <SearchInput collapsible value={value} onChange={() => {}} placeholder="Поиск задач" />
      <button>Дальше</button>
    </>
    const { rerender } = render(example(''))
    await user.click(screen.getByRole('button', { name: 'Поиск задач' }))
    await user.tab()
    const next = screen.getByRole('button', { name: 'Дальше' })
    expect(next).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Поиск задач' })).toBeVisible()

    rerender(example('queue'))
    const input = screen.getByRole('textbox', { name: 'Поиск задач' })
    expect(input).toHaveValue('queue')
    expect(next).toHaveFocus()
    rerender(example(''))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(next).toHaveFocus()
  })

  it('cancels a pending debounced query when clearing', () => {
    vi.useFakeTimers()
    try {
      const onChange = vi.fn()
      render(<SearchInput collapsible value="" onChange={onChange} debounceMs={200} ariaLabel="Поиск задач" />)
      fireEvent.click(screen.getByRole('button', { name: 'Поиск задач' }))
      const input = screen.getByRole('textbox', { name: 'Поиск задач' })
      fireEvent.change(input, { target: { value: 'queue' } })
      fireEvent.click(screen.getByRole('button', { name: 'Очистить поиск' }))
      expect(input).toHaveValue('')
      expect(input).toHaveFocus()
      act(() => vi.advanceTimersByTime(200))
      expect(onChange.mock.calls).toEqual([['']])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('controlled search with debounce', () => {
  it.each(['', 'pending'])('applies an external filter while %j is pending', pending => {
    vi.useFakeTimers()
    try {
      const onChange = vi.fn()
      const example = (value: string) => <>
        <SearchInput collapsible value={value} onChange={onChange} debounceMs={600} ariaLabel="Поиск задач" />
        <button>Дальше</button>
      </>
      const { rerender } = render(example('first'))
      const input = screen.getByRole('textbox', { name: 'Поиск задач' })
      input.focus()
      fireEvent.change(input, { target: { value: pending } })
      const outside = screen.getByRole('button', { name: 'Дальше' })
      act(() => outside.focus())
      act(() => vi.advanceTimersByTime(80))
      rerender(example('second'))

      expect(outside).toHaveFocus()
      expect(screen.getByRole('textbox', { name: 'Поиск задач' })).toHaveValue('second')
      act(() => vi.advanceTimersByTime(600))
      expect(onChange).not.toHaveBeenCalled()
      expect(screen.getByRole('textbox', { name: 'Поиск задач' })).toHaveValue('second')
    } finally {
      vi.useRealTimers()
    }
  })

  it('emits the typed query after the debounce and clears with Escape without sending a stale draft', () => {
    vi.useFakeTimers()
    try {
      const onChange = vi.fn()
      render(<SearchInput collapsible value="" onChange={onChange} debounceMs={600} ariaLabel="Поиск задач" />)
      fireEvent.click(screen.getByRole('button', { name: 'Поиск задач' }))
      const input = screen.getByRole('textbox', { name: 'Поиск задач' })
      fireEvent.change(input, { target: { value: 'ready' } })
      act(() => vi.advanceTimersByTime(600))
      fireEvent.change(input, { target: { value: 'pending' } })
      fireEvent.keyDown(input, { key: 'Escape' })
      expect(input).toHaveValue('')
      expect(input).toHaveFocus()
      fireEvent.keyDown(input, { key: 'Escape' })
      expect(screen.getByRole('button', { name: 'Поиск задач' })).toHaveFocus()
      act(() => vi.advanceTimersByTime(600))
      expect(onChange.mock.calls).toEqual([['ready'], ['']])
    } finally {
      vi.useRealTimers()
    }
  })
})
