import { useRef, useState } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { AppShell, SidebarBrand, SidebarNav } from './app-shell'
import { AppSwitcher, type AppSwitcherItem } from './app-switcher'
import { AccountMenu } from './account-menu'
import { Drawer } from './drawer'
import { SaveBar } from './save-bar'
import { SidebarSearchTrigger } from './sidebar-search-trigger'
import { useToastTopOffset } from './use-toast-top-offset'

const apps: readonly AppSwitcherItem[] = [
  { id: 'console', name: 'Console', href: '#console', current: true },
  { id: 'operations', name: 'Operations', href: '#operations' },
]

afterEach(() => {
  document.documentElement.style.removeProperty('--ui-toast-top')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('AppShell', () => {
  it('updates page clearance on save bar resize and removes it on close or unmount', () => {
    let height = 59.6
    let resize = () => {}
    const disconnect = vi.fn()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 300, height))
    vi.stubGlobal('ResizeObserver', class {
      constructor(onResize: () => void) { resize = onResize }
      observe() {}
      disconnect = disconnect
    })
    const fixture = (open: boolean, mounted = true) => (
      <AppShell>{mounted && <SaveBar open={open} onSave={() => {}} />}</AppShell>
    )
    const { container, rerender } = render(fixture(false))
    const shell = container.querySelector<HTMLElement>('[data-slot="app-shell"]')!
    const clearance = () => shell.style.getPropertyValue('--ui-save-bar-clearance')
    expect(clearance()).toBe('')
    rerender(fixture(true))
    expect(clearance()).toBe('calc(60px + var(--ui-save-bar-bottom) + 1.25rem)')

    height = 114
    resize()
    expect(clearance()).toBe('calc(114px + var(--ui-save-bar-bottom) + 1.25rem)')
    rerender(fixture(false))
    expect(clearance()).toBe('')
    expect(disconnect).toHaveBeenCalledOnce()

    rerender(fixture(true))
    expect(clearance()).toContain('114px')
    rerender(fixture(true, false))
    expect(clearance()).toBe('')
    expect(disconnect).toHaveBeenCalledTimes(2)
  })

  it('clears page and document clearance when both save bars start exiting together', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, 0, 300, this.classList.contains('modal-save') ? 140 : 60)
    })
    const fixture = (pageOpen: boolean, modalOpen: boolean) => (
      <AppShell>
        <SaveBar open={pageOpen} onSave={() => {}} />
        <Drawer open onClose={() => {}} title="Settings">
          <SaveBar open={modalOpen} onSave={() => {}} className="modal-save" />
        </Drawer>
      </AppShell>
    )
    const { container, rerender } = render(fixture(true, true))
    const shell = container.querySelector<HTMLElement>('[data-slot="app-shell"]')!
    const root = document.documentElement
    const height = () => root.style.getPropertyValue('--ui-save-bar-height')
    const clearance = () => shell.style.getPropertyValue('--ui-save-bar-clearance')
    expect(height()).toBe('140px')
    expect(clearance()).toContain('60px')
    rerender(fixture(true, false))
    expect(height()).toBe('60px')
    rerender(fixture(true, true))
    expect(height()).toBe('140px')

    rerender(fixture(false, false))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(height()).toBe('')
    expect(clearance()).toBe('')
    expect(root.style.getPropertyValue('--ui-save-bar-clearance')).toBe('')
  })

  it('combines the sidebar brand and switcher with a separate action, then closes the drawer on selection', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onRefresh = vi.fn()
    const { container } = render(
      <AppShell
        navigationLabel="Menu"
        sidebar={<SidebarNav items={[{ id: 'overview', label: 'Overview', href: '#overview' }]} />}
        appSwitcher={{ apps, label: 'Applications', onSelect, className: 'font-mono' }}
        sidebarHeaderAction={({ mobile }) => (
          <button type="button" onClick={onRefresh}>{mobile ? 'Refresh mobile' : 'Refresh'}</button>
        )}
      >
        <h1>Workspace</h1>
      </AppShell>,
    )

    const desktop = within(screen.getByRole('complementary'))
    const trigger = desktop.getByRole('button', { name: 'Applications, Console' })
    const refresh = desktop.getByRole('button', { name: 'Refresh' })
    expect(trigger).toHaveAttribute('data-variant', 'brand')
    expect(trigger).toHaveClass('flex-1', 'font-mono')
    expect(trigger.closest('[data-slot="app-shell-sidebar-header"]')).toContainElement(refresh)
    expect(trigger).not.toContainElement(refresh)
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
    await user.click(refresh)
    expect(onRefresh).toHaveBeenCalledOnce()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
    const drawer = await screen.findByRole('dialog', { name: 'Menu' })
    const mobileTrigger = within(drawer).getByRole('button', { name: 'Applications, Console' })
    expect(mobileTrigger).toHaveAttribute('data-variant', 'brand')
    expect(mobileTrigger).toHaveClass('w-full', 'font-mono')
    expect(within(drawer).queryByRole('button', { name: /Refresh/ })).toBeNull()
    await user.click(mobileTrigger)
    const popover = await within(drawer).findByRole('dialog', { name: 'Applications' })
    await user.click(within(popover).getByRole('link', { name: 'Operations' }))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(apps[1])
    await waitFor(() => expect(drawer).not.toBeInTheDocument())
  })

  it('keeps an explicit sidebar header above an outline switcher and places the action by the header', async () => {
    const user = userEvent.setup()
    render(
      <AppShell
        navigationLabel="Menu"
        sidebar={<nav>Sections</nav>}
        sidebarHeader={<SidebarBrand title="Workspace Brand" />}
        sidebarHeaderAction={<button type="button">Refresh</button>}
        appSwitcher={{ apps, label: 'Applications' }}
      >
        <h1>Workspace</h1>
      </AppShell>,
    )

    const brand = screen.getByText('Workspace Brand').closest('[data-slot="sidebar-brand"]')
    const refresh = screen.getByRole('button', { name: 'Refresh' })
    const trigger = screen.getByRole('button', { name: 'Applications, Console' })
    const header = brand?.closest('[data-slot="app-shell-sidebar-header"]')
    expect(header).toContainElement(refresh)
    expect(header?.nextElementSibling).toContainElement(trigger)
    expect(trigger).toHaveAttribute('data-variant', 'outline')
    await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
    const drawer = await screen.findByRole('dialog', { name: 'Menu' })
    expect(within(drawer).getByRole('button', { name: 'Applications, Console' })).toHaveAttribute('data-variant', 'outline')
  })

  it('renders a compact brand switcher in the topbar', async () => {
    const { container } = render(
      <AppShell topbar="Tools" appSwitcher={{ apps, label: 'Applications', variant: 'brand' }}>
        <h1>Workspace</h1>
      </AppShell>,
    )
    const trigger = within(screen.getByRole('banner')).getByRole('button', { name: 'Applications, Console' })
    expect(trigger).toHaveAttribute('data-variant', 'brand')
    expect(trigger).not.toHaveClass('w-full')
    expect(trigger).not.toHaveClass('flex-1')
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
  })

  it('renders a skip link as the first focusable element targeting main', async () => {
    const user = userEvent.setup()
    render(
      <AppShell
        mainId="workspace-content"
        topbar={<button type="button">Topbar action</button>}
      >
        <h1>Workspace</h1>
      </AppShell>,
    )

    await user.tab()
    const skip = screen.getByRole('link', { name: 'Перейти к содержимому' })
    expect(skip).toHaveFocus()
    expect(skip).toHaveAttribute('href', '#workspace-content')

    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'workspace-content')
    expect(main).toHaveAttribute('tabindex', '-1')

    await user.click(skip)
    expect(main).toHaveFocus()
  })

  it('hides the desktop header in sidebar-only mode and supports sidebar render props and footer', async () => {
    const user = userEvent.setup()
    const onEnvSwitch = vi.fn()
    render(
      <AppShell
        navigationLabel="Menu"
        mobileBrand={<span>Mobile Brand</span>}
        mobileActions={<button type="button">Quick Action</button>}
        sidebar={({ mobile, closeNavigation }) => (
          <div>
            {!mobile && <SidebarBrand title="Desktop Brand" href="#home" />}
            <SidebarNav
              activeId="overview"
              items={[{ id: 'overview', label: 'Overview', href: '#overview' }]}
            />
            <button
              type="button"
              onClick={() => {
                onEnvSwitch()
                closeNavigation()
              }}
            >
              Switch env
            </button>
          </div>
        )}
        sidebarFooter={({ mobile }) => (
          <div data-testid={mobile ? 'mobile-footer' : 'desktop-footer'}>Profile Footer</div>
        )}
      >
        <h1>Content</h1>
      </AppShell>,
    )

    const header = document.querySelector('[data-slot="app-shell-header"]')
    expect(header).toHaveClass('lg:hidden')
    expect(header).toHaveClass('h-12')
    expect(screen.getByText('Mobile Brand')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Quick Action' })).toBeVisible()
    expect(screen.getByTestId('desktop-footer')).toBeInTheDocument()

    const menuButton = screen.getByRole('button', { name: 'Открыть навигацию' })
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton).toHaveAttribute('aria-haspopup', 'dialog')

    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveAttribute('data-side', 'left')
    expect(dialog.parentElement).toHaveAttribute('data-placement', 'left')
    expect(screen.getByTestId('mobile-footer')).toBeInTheDocument()
    // Brand inside sidebar render prop was skipped for mobile drawer.
    expect(dialog.querySelector('[data-slot="sidebar-brand"]')).toBeNull()

    const envButtons = screen.getAllByRole('button', { name: 'Switch env' })
    await user.click(envButtons[envButtons.length - 1])
    expect(onEnvSwitch).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument())
  })

  it('keeps the profile popover inside the mobile drawer and restores focus on Escape', async () => {
    const user = userEvent.setup()
    render(
      <AppShell
        navigationLabel="Menu"
        sidebar={<nav>Sections</nav>}
        sidebarFooter={<AccountMenu user={{ name: 'Jane Doe' }} placement="sidebar" about={() => {}} />}
      >
        <h1>Workspace</h1>
      </AppShell>,
    )

    await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
    const drawer = await screen.findByRole('dialog', { name: 'Menu' })
    const trigger = within(drawer).getByRole('button', { name: 'Jane Doe, Профиль и настройки' })
    await user.click(trigger)
    const popover = await within(drawer).findByRole('dialog', { name: 'Профиль и настройки' })
    expect(within(popover).getByRole('button', { name: 'О системе' })).toBeVisible()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(popover).not.toBeInTheDocument()
    expect(drawer).toBeVisible()
  })

  it('tracks header bottom offset in --ui-toast-top and cleans up on unmount', () => {
    const callbacks: ResizeObserverCallback[] = []
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) { callbacks.push(cb) }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver)

    let currentBottom = 56
    let currentHeight = 56
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.slot === 'app-shell-header') {
        return {
          top: 0, left: 0, right: 1200, width: 1200,
          bottom: currentBottom, height: currentHeight,
          x: 0, y: 0, toJSON: () => ({}),
        }
      }
      return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) }
    })

    const { unmount } = render(
      <AppShell topbar={<div>Horizontal Topbar</div>}>
        <h1>Topbar page</h1>
      </AppShell>,
    )

    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('max(1rem, 64px)')

    currentBottom = 92
    for (const cb of callbacks) cb([], {} as ResizeObserver)
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('max(1rem, 100px)')

    currentBottom = 28
    screen.getByRole('main').dispatchEvent(new Event('scroll'))
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('max(1rem, 36px)')

    currentBottom = -4
    window.dispatchEvent(new Event('scroll'))
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('1rem')

    currentBottom = 44
    window.dispatchEvent(new Event('resize'))
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('max(1rem, 52px)')

    currentHeight = 0
    for (const cb of callbacks) cb([], {} as ResizeObserver)
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('1rem')

    unmount()
    expect(document.documentElement.style.getPropertyValue('--ui-toast-top')).toBe('')
  })

  it('supports a custom header and restores the previous offset when disabled', () => {
    const property = '--ui-toast-top'
    const style = document.documentElement.style
    style.setProperty(property, '5rem', 'important')
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ bottom: 60, height: 60 } as DOMRect)

    function CustomHeader({ enabled }: { enabled: boolean }) {
      const header = useRef<HTMLElement>(null)
      useToastTopOffset(header, enabled)
      return <header ref={header}>Custom header</header>
    }

    const { rerender } = render(<CustomHeader enabled={false} />)
    expect(style.getPropertyValue(property)).toBe('5rem')
    rerender(<CustomHeader enabled />)
    expect(style.getPropertyValue(property)).toBe('max(1rem, 68px)')
    rerender(<CustomHeader enabled={false} />)
    expect(style.getPropertyValue(property)).toBe('5rem')
    expect(style.getPropertyPriority(property)).toBe('important')
    bounds.mockClear()
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    expect(bounds).not.toHaveBeenCalled()
  })

  it.each([
    ['disable', 'short'],
    ['disable', 'tall'],
    ['unmount', 'short'],
    ['unmount', 'tall'],
  ] as const)('keeps the active header offset on %s of the %s header', (operation, first) => {
    const property = '--ui-toast-top'
    const style = document.documentElement.style
    style.setProperty(property, '5rem', 'important')
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const height = Number(this.dataset.height)
      return { bottom: height, height } as DOMRect
    })

    function Header({ height, enabled }: { height: number; enabled: boolean }) {
      const ref = useRef<HTMLElement>(null)
      useToastTopOffset(ref, enabled)
      return <header ref={ref} data-height={height} />
    }

    const headers = (short: boolean, tall: boolean) => <>
      {(short || operation === 'disable') && <Header key="short" height={48} enabled={short} />}
      {(tall || operation === 'disable') && <Header key="tall" height={96} enabled={tall} />}
    </>
    const { rerender } = render(headers(true, true))
    expect(style.getPropertyValue(property)).toBe('max(1rem, 104px)')
    rerender(headers(first !== 'short', first !== 'tall'))
    expect(style.getPropertyValue(property)).toBe(first === 'short' ? 'max(1rem, 104px)' : 'max(1rem, 56px)')
    rerender(headers(false, false))
    expect(style.getPropertyValue(property)).toBe('5rem')
    expect(style.getPropertyPriority(property)).toBe('important')
  })

  it('uses a rem floor even with a larger root font and a mostly scrolled header', () => {
    const root = document.documentElement
    const previousSize = root.style.fontSize
    root.style.fontSize = '24px'
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ bottom: 12, height: 56 } as DOMRect)
    try {
      render(<AppShell topbar="Topbar"><p>Page</p></AppShell>)
      expect(root.style.getPropertyValue('--ui-toast-top')).toBe('max(1rem, 20px)')
    } finally {
      root.style.fontSize = previousSize
    }
  })

  it('supports legacy sidebar + topbar mode simultaneously', () => {
    render(
      <AppShell sidebar={<div>Nav</div>} topbar={<div>Legacy Topbar</div>}>
        <h1>Legacy</h1>
      </AppShell>,
    )
    const header = document.querySelector('[data-slot="app-shell-header"]')
    expect(header).not.toHaveClass('lg:hidden')
    expect(screen.getByText('Legacy Topbar')).toBeVisible()
  })

  it('auto-closes navigation drawer when viewport grows to >= 1024px', async () => {
    const user = userEvent.setup()
    let listener: ((event: { matches: boolean }) => void) | null = null
    const mql = {
      matches: false,
      media: '(min-width: 1024px)',
      addEventListener: vi.fn((event: string, cb: (ev: { matches: boolean }) => void) => {
        if (event === 'change') listener = cb
      }),
      removeEventListener: vi.fn(),
    }
    vi.stubGlobal('matchMedia', vi.fn(() => mql))

    render(
      <AppShell
        navigationLabel="Menu"
        sidebar={
          <SidebarNav
            activeId="overview"
            items={[{ id: 'overview', label: 'Overview', href: '#overview' }]}
          />
        }
      >
        <h1>Content</h1>
      </AppShell>,
    )

    await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeInTheDocument()

    act(() => {
      mql.matches = true
      listener?.({ matches: true })
    })

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument())
    vi.unstubAllGlobals()
  })

  it('renders sticky sidebarHeader on desktop only and aligns active SidebarNav border', async () => {
    const user = userEvent.setup()
    render(
      <AppShell
        navigationLabel="Menu"
        mobileBrand={<span>Mobile Brand</span>}
        sidebarHeader={<SidebarBrand title="Sticky Desktop Brand" wrapTitle />}
        sidebar={
          <SidebarNav
            activeId="overview"
            items={[
              { id: 'overview', label: 'Overview', href: '#overview' },
              { id: 'services', label: 'Services', href: '#services' },
            ]}
          />
        }
      >
        <h1>Content</h1>
      </AppShell>,
    )

    const aside = document.querySelector('[data-slot="app-shell-sidebar"]')
    const sidebarHeader = aside?.querySelector('[data-slot="app-shell-sidebar-header"]')
    expect(sidebarHeader).toBeInTheDocument()
    expect(sidebarHeader).toHaveClass('flex', 'h-14', 'shrink-0', 'items-center', 'border-b', 'border-line', 'px-2.5')
    expect(sidebarHeader).toHaveTextContent('Sticky Desktop Brand')
    expect(sidebarHeader?.nextElementSibling).toHaveClass('overflow-y-auto')

    const activeIndicator = aside?.querySelector('[data-slot="sidebar-nav-active"]')
    expect(activeIndicator).toHaveClass('border', 'border-[color:var(--selection-outline)]', 'bg-selected')

    // Mobile drawer must NOT duplicate desktop sidebarHeader
    await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(dialog.querySelector('[data-slot="app-shell-sidebar-header"]')).toBeNull()
    expect(dialog).not.toHaveTextContent('Sticky Desktop Brand')
  })

  it('preserves 15rem (240px) desktop sidebar width token', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const css = readFileSync(resolve(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/\[data-slot='app-shell'\]\[data-has-sidebar='true'\]\s*\{\s*--ui-sidebar-width:\s*15rem;/)

    render(
      <AppShell sidebar={<nav>Nav</nav>}>
        <p>Main</p>
      </AppShell>,
    )
    expect(document.querySelector('[data-slot="app-shell-sidebar"]')).toHaveClass('lg:w-(--ui-sidebar-width)')
  })
})

describe('AppSwitcher', () => {
  const decorativeTitle = <svg aria-hidden="true"><title>Decorative mark</title></svg>

  it('keeps titles left aligned and uses the visible string title in the accessible name', () => {
    const { rerender } = render(<AppSwitcher apps={apps} label="Applications" />)
    const trigger = screen.getByRole('button', { name: 'Applications, Console' })
    expect(trigger).toHaveAttribute('data-variant', 'outline')
    expect(screen.getByText('Console')).toHaveClass('min-w-0', 'flex-1', 'text-left', 'truncate')

    rerender(
      <AppSwitcher
        apps={apps}
        label="Applications"
        variant="brand"
        brandTitle="Operations and Monitoring Console"
        brandIcon={<svg data-testid="brand-mark" width={28} height={28} />}
        wrapTitle
      />,
    )
    expect(trigger).toHaveAccessibleName('Applications, Operations and Monitoring Console')
    expect(trigger).toHaveAttribute('data-variant', 'brand')
    const icon = within(trigger).getByTestId('brand-mark')
    expect(icon).toHaveAttribute('width', '28')
    expect(icon.parentElement).not.toHaveClass('[&>svg]:size-4')
    expect(screen.getByText('Operations and Monitoring Console')).toHaveClass(
      'min-w-0', 'flex-1', 'text-left', 'line-clamp-2', 'whitespace-normal',
    )
  })

  it.each([
    ['console', 'Applications, Console'],
    ['unknown', 'Applications'],
  ])('uses the rendered JSX title and preserves the fallback for a textless title (%s)', (currentAppId, fallback) => {
    const { rerender } = render(
      <AppSwitcher apps={apps} currentAppId={currentAppId} label="Applications" brandTitle={<strong>Workspace</strong>} />,
    )
    const trigger = screen.getByRole('button', { name: 'Applications, Workspace' })
    expect(trigger).toHaveAttribute('aria-labelledby')
    expect(trigger).not.toHaveAttribute('aria-label')

    rerender(
      <AppSwitcher apps={apps} currentAppId={currentAppId} label="Applications" brandTitle={decorativeTitle} />,
    )
    expect(trigger).toHaveAccessibleName(fallback)
    expect(trigger).not.toHaveAttribute('aria-labelledby')
  })

  it('uses the fallback when the JSX title contains only hidden text or an ARIA label', () => {
    render(
      <AppSwitcher apps={apps} label="Applications" brandTitle={
        <>
          <strong hidden>Hidden title</strong>
          <strong aria-hidden="true">Decorative text</strong>
          <strong style={{ display: 'none' }}>Hidden by CSS</strong>
          <span aria-label="Decorative label" />
        </>
      } />,
    )
    expect(screen.getByRole('button', { name: 'Applications, Console' })).not.toHaveAttribute('aria-labelledby')
  })

  it('updates the accessible name when the title component switches between an icon and text', async () => {
    let updateTitle: (value: string) => void = () => {}
    function Title() {
      const [text, setText] = useState('')
      updateTitle = setText
      return text ? <strong>{text}</strong> : decorativeTitle
    }

    render(<AppSwitcher apps={apps} label="Applications" brandTitle={<Title />} />)
    const trigger = screen.getByRole('button', { name: 'Applications, Console' })
    act(() => updateTitle('Workspace'))
    await waitFor(() => expect(trigger).toHaveAccessibleName('Applications, Workspace'))
    act(() => updateTitle(''))
    await waitFor(() => expect(trigger).toHaveAccessibleName('Applications, Console'))
  })

  it('supports arrow navigation, Home, End and Escape with the sync hint and current app', async () => {
    const user = userEvent.setup()
    render(<AppSwitcher apps={apps} label="Applications" syncHint="Shared settings" />)
    const trigger = screen.getByRole('button', { name: 'Applications, Console' })
    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Applications' })
    const consoleLink = within(popover).getByRole('link', { name: 'Console', current: 'page' })
    const operationsLink = within(popover).getByRole('link', { name: 'Operations' })
    expect(within(popover).getByText('Shared settings')).toBeVisible()
    await user.keyboard('{End}')
    expect(operationsLink).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(consoleLink).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(operationsLink).toHaveFocus()
    await user.keyboard('{Home}')
    expect(consoleLink).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(popover).not.toBeInTheDocument()
  })
})

describe('SidebarBrand', () => {
  it('renders link, button, or static brand with separate action slot', async () => {
    const user = userEvent.setup()
    const onBrandClick = vi.fn()
    const onRefresh = vi.fn()

    const { rerender } = render(
      <SidebarBrand
        title="Console"
        subtitle="Operations"
        href="#home"
        action={<button type="button" onClick={onRefresh}>Refresh</button>}
      />,
    )

    const link = screen.getByRole('link', { name: /Console/ })
    expect(link).toHaveAttribute('href', '#home')
    const refresh = screen.getByRole('button', { name: 'Refresh' })
    expect(link.contains(refresh)).toBe(false)
    await user.click(refresh)
    expect(onRefresh).toHaveBeenCalledOnce()

    rerender(<SidebarBrand title="Console" onClick={onBrandClick} />)
    await user.click(screen.getByRole('button', { name: 'Console' }))
    expect(onBrandClick).toHaveBeenCalledOnce()
  })

  it('supports wrapTitle for 2-line wrapping without truncation hacks', () => {
    const { rerender } = render(<SidebarBrand title="Long Console Title" />)
    const defaultTitle = screen.getByText('Long Console Title')
    expect(defaultTitle).toHaveClass('truncate')
    expect(defaultTitle).not.toHaveClass('line-clamp-2')
    expect(defaultTitle.closest('[data-slot="sidebar-brand"]')).toHaveClass('h-14')

    rerender(<SidebarBrand title="Long Console Title" wrapTitle />)
    const wrappedTitle = screen.getByText('Long Console Title')
    expect(wrappedTitle).toHaveClass('line-clamp-2', 'whitespace-normal', 'leading-tight')
    expect(wrappedTitle).not.toHaveClass('truncate')
    expect(wrappedTitle.closest('[data-slot="sidebar-brand"]')).toHaveClass('min-h-14')
  })
})

it('pins the optional search between the header and scrollable navigation on desktop and in the drawer', async () => {
  const user = userEvent.setup()
  const { container } = render(
    <AppShell
      appSwitcher={{ apps, wrapTitle: true, brandTitle: 'Operations and Monitoring Console' }}
      sidebar={<SidebarNav items={[{ id: 'overview', label: 'Overview', href: '#overview' }]} />}
      sidebarSearch={({ mobile, closeNavigation }) => (
        <SidebarSearchTrigger label={mobile ? 'Search mobile' : 'Search desktop'} onClick={closeNavigation} />
      )}
    >
      <p>Workspace</p>
    </AppShell>,
  )

  const header = container.querySelector('[data-slot="app-shell-sidebar-header"]')
  const search = header?.nextElementSibling
  expect(header).toHaveClass('h-14')
  expect(search).toHaveAttribute('data-slot', 'app-shell-sidebar-search')
  expect(search).toHaveClass('scrollbar-gutter-stable', 'px-3')
  expect(search?.nextElementSibling).toHaveClass('scrollbar-gutter-stable', 'px-3')
  expect(search).toContainElement(screen.getByRole('button', { name: 'Search desktop' }))
  expect(search?.nextElementSibling).toHaveClass('overflow-y-auto')

  await user.click(screen.getByRole('button', { name: 'Открыть навигацию' }))
  const drawer = screen.getByRole('dialog', { name: 'Навигация' })
  const mobileSearch = drawer.querySelector('[data-slot="drawer-header"]')?.nextElementSibling
  expect(mobileSearch).toHaveAttribute('data-slot', 'app-shell-sidebar-search')
  expect(mobileSearch).toHaveClass('scrollbar-gutter-stable', 'px-4')
  expect(mobileSearch?.nextElementSibling).toHaveClass('scrollbar-gutter-stable', 'px-4', 'pt-4', 'pb-[var(--ui-modal-body-pb,1rem)]')
  expect(mobileSearch?.nextElementSibling).toHaveAttribute('data-slot', 'drawer-body')
  await user.click(within(drawer).getByRole('button', { name: 'Search mobile' }))
  expect(screen.queryByRole('dialog', { name: 'Навигация' })).not.toBeInTheDocument()
})
