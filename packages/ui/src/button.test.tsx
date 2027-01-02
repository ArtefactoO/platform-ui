import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FormEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './button'

describe('Button', () => {
  it('uses the shared tactile interaction surface without changing button semantics', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()

    render(<Button onClick={onClick}>Сохранить</Button>)

    const button = screen.getByRole('button', { name: 'Сохранить' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('button', 'ui-control-feedback', 'ui-touch-target')
    expect(button).not.toHaveClass('ui-action-sheen')

    await user.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it.each([['sm', 'button--sm'], ['md', 'button--md'], ['lg', 'button--lg']] as const)(
    'sets the desktop height for %s and keeps the larger touch target',
    (size, height) => {
      render(<Button size={size}>Сохранить</Button>)
      expect(screen.getByRole('button')).toHaveClass(height, 'ui-touch-target')
    },
  )

  it('keeps native keyboard activation and disabled behavior in forms', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault())
    const { rerender } = render(
      <form onSubmit={onSubmit}><Button onClick={onClick}>Сохранить</Button></form>,
    )

    const button = screen.getByRole('button', { name: 'Сохранить' })
    button.focus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
    expect(onSubmit).not.toHaveBeenCalled()

    rerender(<form onSubmit={onSubmit}><Button disabled onClick={onClick}>Сохранить</Button></form>)
    await user.click(button)
    expect(button).toBeDisabled()
    expect(onClick).toHaveBeenCalledOnce()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

it('blocks activation while loading, preserves the label and caller aria-busy when idle', async () => {
  const click = vi.fn()
  const { rerender } = render(<Button variant="warning" loading onClick={click}>Restart</Button>)
  const button = screen.getByRole('button', { name: 'Restart' })
  expect(button).toBeDisabled()
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(button).toHaveClass('bg-warn-soft', 'text-warn')
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  await userEvent.click(button)
  expect(click).not.toHaveBeenCalled()
  rerender(<Button aria-busy="false" onClick={click}>Restart</Button>)
  expect(button).toHaveAttribute('aria-busy', 'false')
  expect(button.querySelector('svg')).toBeNull()
  await userEvent.click(button)
  expect(click).toHaveBeenCalledOnce()
})
