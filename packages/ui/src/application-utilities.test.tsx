import { createI18n } from '@sintezza/platform-ui-core/i18n'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AppSwitcher } from './app-switcher'
import { CommandPalette } from './command-palette'
import { Dialog } from './dialog'
import { Drawer } from './drawer'
import { ErrorBoundary } from './error-boundary'
import { installChunkReload } from './chunk-reload'
import { Pagination } from './pagination'
import { SessionStatePage } from './session-state-page'
import { useHotkeys } from './use-hotkeys'

const apps = [
  { id: 'ops', name: 'Ops Console', href: '#ops', current: true },
  { id: 'inventory', name: 'Inventory', href: '#inventory', description: 'Managed resources' },
]

it('marks the active application and navigates to another by keyboard', async () => {
  const user = userEvent.setup()
  const select = vi.fn()
  render(<AppSwitcher apps={apps} onSelect={select} />)
  const trigger = screen.getByRole('button', { name: /Ops Console/ })
  await user.click(trigger)
  expect(screen.getByRole('link', { name: 'Ops Console' })).toHaveAttribute('aria-current', 'page')
  await user.keyboard('{End}{Enter}')
  expect(select).toHaveBeenCalledWith(apps[1])
  await waitFor(() => expect(trigger).toHaveFocus())
})

describe('command palette', () => {
  it('starts with an empty search when the shortcut reopens it during exit', async () => {
    const user = userEvent.setup()
    render(<CommandPalette shortcut="Meta+k" commands={[{ id: 'first', label: 'First', onSelect: vi.fn() }]} />)
    await user.click(screen.getByRole('button', { name: 'Команды' }))
    await user.type(screen.getByRole('combobox'), 'zzz')
    expect(screen.queryByRole('option', { name: 'First' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(document.querySelector('[data-slot="dialog-exit"]')).toBeInTheDocument()
    await user.keyboard('{Meta>}k{/Meta}')
    const input = screen.getByRole('combobox')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')
    await waitFor(() => expect(screen.getByRole('option', { name: 'First' })).toBeVisible())
  })

  it('supports a custom controlled trigger, errors, retry and app selection', async () => {
    const user = userEvent.setup()
    const changed = vi.fn()
    const retry = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(false)
      return <CommandPalette
        open={open}
        onOpenChange={(value) => { setOpen(value); changed(value) }}
        trigger={<button type="button">Find</button>}
        commands={[]}
        apps={apps}
        error="Search unavailable"
        onRetry={retry}
      />
    }
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Find' }))
    expect(changed).toHaveBeenCalledWith(true)
    expect(screen.getByRole('alert')).toHaveTextContent('Search unavailable')
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(retry).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('option', { name: /Inventory/ }))
    expect(changed).toHaveBeenLastCalledWith(false)
    expect(location.hash).toBe('#inventory')
    history.replaceState(null, '', location.pathname)
  })

  it.each(['{Enter}', ' '])('activates only Retry via %s and keeps Enter in search', async (key) => {
    const user = userEvent.setup()
    const select = vi.fn()
    const retry = vi.fn()
    const changed = vi.fn()
    render(<CommandPalette
      open
      onOpenChange={changed}
      commands={[{ id: 'list', label: 'List entries', onSelect: select }]}
      error="Search unavailable"
      onRetry={retry}
    />)

    const input = screen.getByRole('combobox')
    expect(input).toHaveFocus()
    await waitFor(() => expect(screen.getByRole('option')).toHaveAttribute('aria-selected', 'true'))
    await user.tab()
    expect(screen.getByRole('button', { name: 'Повторить' })).toHaveFocus()
    await user.keyboard(key)
    expect(retry).toHaveBeenCalledOnce()
    expect(select).not.toHaveBeenCalled()
    expect(changed).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.tab({ shift: true })
    expect(input).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(retry).toHaveBeenCalledOnce()
    expect(select).toHaveBeenCalledOnce()
    expect(changed).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('shows loading without a trigger or an empty result message', async () => {
    const { rerender } = render(<CommandPalette commands={[]} trigger={null} loading open={false} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    rerender(<CommandPalette commands={[]} trigger={null} loading open />)
    expect(screen.getByRole('status')).toHaveTextContent('Загрузка')
    expect(screen.queryByText('Ничего не найдено')).not.toBeInTheDocument()
  })
})

describe('modal hotkeys', () => {
  it.each([Dialog, Drawer])('blocks page keys over $name and accepts an explicit inner scope', async (Modal) => {
    const page = vi.fn()
    const allowed = vi.fn()
    const scoped = vi.fn()
    function Harness({ open }: { open: boolean }) {
      const scopeRef = useRef<HTMLDivElement>(null)
      useHotkeys({ x: page })
      useHotkeys({ x: allowed }, { allowInDialog: true })
      useHotkeys({ x: scoped }, { scopeRef })
      return <><button type="button">Page</button><Modal open={open} onClose={() => {}} title="Modal">
        <div ref={scopeRef}><button type="button">Inside</button></div>
      </Modal></>
    }
    const { rerender } = render(<Harness open />)
    const inside = screen.getByRole('button', { name: 'Inside' })
    inside.focus()
    fireEvent.keyDown(inside, { key: 'x', code: 'KeyX' })
    fireEvent.keyDown(window, { key: 'x', code: 'KeyX' })
    expect(page).not.toHaveBeenCalled()
    expect(allowed).toHaveBeenCalledTimes(2)
    expect(scoped).toHaveBeenCalledOnce()
    rerender(<Harness open={false} />)
    fireEvent.keyDown(window, { key: 'x', code: 'KeyX' })
    expect(page).toHaveBeenCalledOnce()
  })

  it('respects native dialogs even when the event target is outside', () => {
    function Harness() {
      useHotkeys({ x: hit })
      return <dialog open />
    }
    const hit = vi.fn()
    render(<Harness />)
    fireEvent.keyDown(window, { key: 'x', code: 'KeyX' })
    expect(hit).not.toHaveBeenCalled()
  })
})

it('renders session details inside a named main landmark', () => {
  render(<SessionStatePage kind="forbidden" appName="Ops Console" primaryAction={<a href="#help">Help</a>} />)
  const main = screen.getByRole('main', { name: 'Доступ ограничен' })
  expect(within(main).getByRole('link', { name: 'Help' })).toBeVisible()
})

it.each([
  { label: 'missing', apps: undefined },
  { label: 'empty', apps: [] },
])('renders a static session header when the application list is $label', ({ apps }) => {
  render(
    <SessionStatePage
      appName="Ops Console"
      brandIcon={<svg data-testid="brand-icon" />}
      apps={apps}
      primaryAction={null}
    />,
  )
  const header = within(screen.getByRole('banner'))
  expect(header.getByText('Ops Console')).toBeVisible()
  expect(header.getByTestId('brand-icon').parentElement).toHaveAttribute('aria-hidden', 'true')
  expect(header.queryByRole('button')).not.toBeInTheDocument()
})

it.each(['brand', 'active'] as const)('constrains the %s image in the session switcher header', (source) => {
  const icon = <img src="/logo-512.svg" alt="" />
  render(
    <SessionStatePage
      kind="forbidden"
      appName="Console"
      brandIcon={source === 'brand' ? icon : undefined}
      apps={[{ ...apps[0], icon: source === 'active' ? icon : undefined }, apps[1]]}
      primaryAction={null}
    />,
  )
  const trigger = screen.getByRole('button', { name: 'Приложения, Console' })
  const image = trigger.querySelector('img')
  expect(image).toBeInTheDocument()
  expect(image?.parentElement).toHaveAttribute('aria-hidden', 'true')
  expect(image?.parentElement).toHaveClass('[&>img]:size-6', '[&>img]:object-contain', '[&>svg]:size-6')
})

it.each(['forbidden', 'logged-out', 'expired'] as const)(
  'switches applications from the %s session page and preserves the accessible name',
  async (kind) => {
    const user = userEvent.setup()
    const originalUrl = window.location.href
    render(<SessionStatePage kind={kind} appName="Console" apps={apps} primaryAction={null} />)
    const trigger = within(screen.getByRole('banner')).getByRole('button', { name: 'Приложения, Console' })

    try {
      await user.tab()
      expect(trigger).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(trigger).toHaveAccessibleName('Приложения, Console')
      await user.keyboard('{End}{Enter}')
      await waitFor(() => expect(window.location.hash).toBe('#inventory'))
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveAccessibleName('Приложения, Console')
    } finally {
      window.history.replaceState(null, '', originalUrl)
    }
  },
)

it('paginates using localized controls and respects cursor loading', async () => {
  const { Provider } = createI18n({}, { storageKey: 'pagination-test', defaultLanguage: 'en' })
  const user = userEvent.setup()
  const page = vi.fn()
  const load = vi.fn()
  const { rerender } = render(<Provider><Pagination page={1} pageCount={3} onPageChange={page} /></Provider>)
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  expect(page).toHaveBeenCalledWith(2)
  rerender(<Provider><Pagination mode="cursor" count={12} total={20} hasMore loading onLoadMore={load} /></Provider>)
  expect(screen.getByText('Showing 12 of 20')).toBeVisible()
  expect(screen.getByRole('button')).toBeDisabled()
  rerender(<Provider><Pagination mode="cursor" count={12} hasMore onLoadMore={load} /></Provider>)
  await user.click(screen.getByRole('button', { name: 'Show more' }))
  expect(load).toHaveBeenCalledOnce()
})

it('recovers a failed section when reset keys change', async () => {
  const reset = vi.fn()
  const onError = vi.fn()
  function Section({ failed }: { failed: boolean }) {
    if (failed) throw new Error('test section')
    return <p>Recovered</p>
  }
  const { rerender } = render(<ErrorBoundary resetKeys={[0]} onReset={reset} onError={onError}><Section failed /></ErrorBoundary>)
  expect(screen.getByRole('alert')).toHaveTextContent('Не удалось открыть раздел')
  expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'test section' }), expect.anything())
  rerender(<ErrorBoundary resetKeys={[1]} onReset={reset} onError={onError}><Section failed={false} /></ErrorBoundary>)
  expect(await screen.findByText('Recovered')).toBeVisible()
  expect(reset).toHaveBeenCalledOnce()
})

it.each(['error', 'string'])('copies only a fixed diagnostic category for a %s exception', async (kind) => {
  const user = userEvent.setup()
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
  const detail = 'demo-marker https://example.internal/section?value=fixture-query'
  const error = kind === 'error'
    ? Object.assign(new TypeError(detail), { name: 'fixture-name', stack: `fixture-stack ${detail}` })
    : detail
  function Harness() {
    const [failed, setFailed] = useState(true)
    function Section() {
      if (failed) throw error
      return <p>Section restored</p>
    }
    return <ErrorBoundary onReset={() => setFailed(false)}><Section /></ErrorBoundary>
  }
  try {
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Скопировать диагностику' }))
    const safeText = kind === 'error' ? 'Error type: TypeError' : 'Error type: NonErrorThrown'
    expect(writeText).toHaveBeenCalledExactlyOnceWith(safeText)
    await user.click(screen.getByRole('button', { name: 'Перезагрузить раздел' }))
    expect(screen.getByText('Section restored')).toBeVisible()
  } finally {
    writeText.mockRestore()
  }
})

it('handles Vite preload failures once, permits custom handling and unsubscribes', () => {
  const handler = vi.fn(() => false as const)
  const dispose = installChunkReload({ onStaleChunk: handler })
  const payload = new Error('missing chunk')
  const event = Object.assign(new Event('vite:preloadError', { cancelable: true }), { payload })
  window.dispatchEvent(new ErrorEvent('error', { message: 'unrelated error' }))
  expect(handler).not.toHaveBeenCalled()
  expect(window.dispatchEvent(event)).toBe(false)
  expect(handler).toHaveBeenCalledWith(payload)
  window.dispatchEvent(new Event('vite:preloadError'))
  expect(handler).toHaveBeenCalledOnce()
  dispose()

  sessionStorage.setItem('test:recent-reload', String(Date.now()))
  const reload = installChunkReload({ storageKey: 'test:recent-reload' })
  expect(window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))).toBe(true)
  act(reload)
  sessionStorage.removeItem('test:recent-reload')
})
