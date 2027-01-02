import { useState } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TimezoneProvider, getBrowserTimeZone, type Language } from '@sintezza/platform-ui-core'
import { createI18n } from './i18n'
import { AccountMenu, AccountTrigger, getUserInitials } from './account-menu'
import { Dialog } from './dialog'

const KEYS = {
  palette: 'acc-test-palette',
  theme: 'acc-test-theme',
  contrast: 'acc-test-theme-contrast',
  motion: 'acc-test-theme-motion',
  custom: 'acc-test-palette:custom',
  recent: 'acc-test-recent',
  lang: 'acc-test-lang',
  tz: 'acc-test-tz',
}

it.each(['topbar', 'sidebar'] as const)('uses the same idle and interactive styles in the %s trigger', (placement) => {
  const account = { name: 'Alex Morgan', role: 'Admin', email: 'alex@example.com' }
  const { rerender } = render(<AccountTrigger user={account} placement={placement} />)
  const trigger = screen.getByRole('button', { name: account.name })
  expect(trigger).not.toHaveTextContent(account.role)
  expect(trigger).not.toHaveTextContent(account.email)
  expect(trigger).toHaveAttribute('data-placement', placement)
  expect(trigger).toHaveAttribute('data-state', 'closed')
  expect(trigger).not.toHaveClass('border-line-strong')
  expect(trigger).toHaveClass(
    'border-transparent', 'bg-transparent', 'hover:border-line', 'hover:bg-hover',
    'data-[state=open]:border-line', 'data-[state=open]:bg-selected',
  )
  rerender(<AccountTrigger user={account} placement={placement} open />)
  expect(trigger).toHaveAttribute('data-state', 'open')
})

afterEach(() => {
  for (const key of Object.values(KEYS)) localStorage.removeItem(key)
  const root = document.documentElement
  root.removeAttribute('style')
  delete root.dataset.palette
  delete root.dataset.theme
  delete root.dataset.themePreference
  delete root.dataset.contrast
  delete root.dataset.motion
  delete root.dataset.customTheme
  root.lang = ''
})

describe('getUserInitials', () => {
  it('computes initials along word boundaries and emails', () => {
    expect(getUserInitials('Алексей Иванов')).toBe('АИ')
    expect(getUserInitials('ops.admin@example.com')).toBe('OA')
    expect(getUserInitials('operator')).toBe('OP')
    expect(getUserInitials('Alex', 'XY')).toBe('XY')
  })
})

describe('AccountMenu', () => {
  it('limits the persistent thumb transition to the motion preference switch', async () => {
    const user = userEvent.setup()
    render(<AccountMenu user={{ name: 'Оператор' }} themeOptions={{ paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme }} defaultOpen />)
    const control = await screen.findByRole('switch', { name: 'Анимации' })
    const thumb = control.querySelector('[data-slot="switch-thumb"]')
    expect(control).toHaveClass('ui-account-motion-switch')
    await user.click(control)
    expect(control).not.toBeChecked()
    expect(document.documentElement.dataset.motion).toBe('reduced')
    expect(control.querySelector('[data-slot="switch-thumb"]')).toBe(thumb)
  })

  it('follows changes to system motion until the switch makes an explicit choice', async () => {
    const media = Object.assign(new EventTarget(), { matches: true })
    const original = window.matchMedia
    const normal = Object.assign(new EventTarget(), { matches: false })
    vi.stubGlobal('matchMedia', (query: string) => query === '(prefers-reduced-motion: reduce)'
      ? media : original?.(query) ?? normal)
    try {
      const user = userEvent.setup()
      render(<AccountMenu user={{ name: 'Alex' }} open
        themeOptions={{ paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme }} />)
      const motion = screen.getByRole('switch', { name: 'Анимации' })
      expect(motion).not.toBeChecked()
      expect(document.documentElement).not.toHaveAttribute('data-motion')

      act(() => {
        media.matches = false
        media.dispatchEvent(new Event('change'))
      })
      expect(motion).toBeChecked()
      act(() => {
        media.matches = true
        media.dispatchEvent(new Event('change'))
      })
      expect(motion).not.toBeChecked()

      await user.click(motion)
      expect(motion).toBeChecked()
      expect(document.documentElement.dataset.motion).toBe('full')
      expect(localStorage.getItem(KEYS.motion)).toBe('on')
      await user.keyboard(' ')
      expect(motion).not.toBeChecked()
      expect(motion).toHaveFocus()
      expect(document.documentElement.dataset.motion).toBe('reduced')
      expect(localStorage.getItem(KEYS.motion)).toBe('off')
    } finally { vi.unstubAllGlobals() }
  })

  it('controls theme, palette, contrast, language via useUILanguageControl, timezone with local tooltip, about dialog, and 2-click logout', async () => {
    const user = userEvent.setup()
    const { Provider } = createI18n({}, { storageKey: KEYS.lang, defaultLanguage: 'ru' })
    const onAction = vi.fn()
    const onLogout = vi.fn()

    render(
      <Provider>
        <TimezoneProvider storageKey={KEYS.tz}>
          <AccountMenu
            placement="sidebar"
            user={{ name: 'Алексей Иванов', email: 'alexey@example.com', role: 'Admin' }}
            themeOptions={{ paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme }}
            preferencesSlot={<span>Настройки приложения</span>}
            actions={[{ id: 'tokens', label: 'Токены доступа', onSelect: onAction }]}
            about={{
              appName: 'Operations Portal',
              version: '1.2.3',
              entries: [{ id: '1', date: '2026-01-15', text: 'Initial release' }],
            }}
            onLogout={onLogout}
          />
        </TimezoneProvider>
      </Provider>,
    )

    const trigger = screen.getByRole('button', { name: 'Алексей Иванов, Профиль и настройки' })
    expect(trigger).toHaveTextContent('Алексей Иванов')
    expect(trigger).not.toHaveTextContent('Admin')
    expect(trigger).not.toHaveTextContent('alexey@example.com')
    expect(trigger.querySelector('[data-slot="account-timezone-badge"]')).toBeNull()

    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    expect(within(popover).getByText('Admin')).toBeVisible()
    expect(within(popover).getByText('alexey@example.com')).toBeVisible()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.tab()
    expect(within(popover).getByRole('button', { name: 'О системе' })).toHaveFocus()

    // Switch theme mode -> light
    await user.click(within(popover).getByRole('radio', { name: 'Светлая' }))
    expect(document.documentElement.dataset.theme).toBe('light')

    // Switch palette -> Cobalt
    await user.click(within(popover).getByRole('button', { name: 'Cobalt' }))
    expect(document.documentElement.dataset.palette).toBe('cobalt')

    // Switch contrast -> high
    await user.click(within(popover).getByRole('radio', { name: 'Высокий' }))
    expect(document.documentElement.dataset.contrast).toBe('high')

    const timezoneTrigger = () => within(popover).getByRole('button', { name: /Локальное время.*Часовой пояс/ })
    const tzButton = timezoneTrigger()
    expect(tzButton.closest('.flex')).toHaveTextContent('Время')
    expect(tzButton).not.toHaveAttribute('aria-controls')
    expect(popover.querySelector('[data-slot="account-live-clock"]')).not.toBeInTheDocument()
    await user.hover(tzButton)
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent(`${getBrowserTimeZone()} · `))
    await user.click(tzButton)

    const picker = popover.querySelector('[data-slot="account-timezone-picker"]')!
    expect(Array.from(popover.children)).toEqual([picker])
    expect(tzButton).not.toBeInTheDocument()
    expect(within(popover).queryByText('Настройки приложения')).not.toBeInTheDocument()
    expect(within(popover).queryByRole('button', { name: 'Выйти' })).not.toBeInTheDocument()
    expect(within(popover).queryByRole('radiogroup')).not.toBeInTheDocument()
    expect(within(popover).getByRole('heading', { name: 'Часовой пояс' })).toBeVisible()

    const combobox = within(popover).getByRole('combobox', { name: 'Поиск часового пояса' })
    await waitFor(() => expect(combobox).toHaveFocus())
    const clock = picker.querySelector('[data-slot="account-live-clock"]')
    expect(clock?.parentElement).toContainElement(within(popover).getByRole('button', { name: 'Назад' }))
    expect(clock).toHaveTextContent(/^\d{2}:\d{2}:\d{2}$/)
    expect(combobox).toHaveAttribute('aria-expanded', 'true')
    expect(combobox).toHaveAttribute('aria-autocomplete', 'list')
    expect(combobox.closest('[data-slot="account-timezone-search-row"]')).toHaveClass(
      'focus-within:outline-2',
      'focus-within:-outline-offset-2',
      'focus-within:outline-focus',
    )
    expect(within(popover).getByRole('listbox', { name: 'Часовой пояс' })).toHaveClass('h-60', 'overflow-y-auto')

    await user.click(within(popover).getByRole('button', { name: 'Назад' }))
    expect(picker).not.toBeInTheDocument()
    expect(within(popover).getByText('Настройки приложения')).toBeVisible()
    await waitFor(() => expect(timezoneTrigger()).toHaveFocus())

    await user.click(timezoneTrigger())
    const emptySearch = within(popover).getByRole('combobox')
    await waitFor(() => expect(emptySearch).toHaveFocus())
    await user.paste('zzzzzzzz')
    const noMatches = within(popover).getByRole('option', { name: 'Ничего не найдено' })
    expect(noMatches).toHaveAttribute('aria-disabled', 'true')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(emptySearch).not.toHaveAttribute('aria-activedescendant')
    expect(emptySearch).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(within(popover).queryByRole('listbox')).not.toBeInTheDocument()
    await waitFor(() => expect(timezoneTrigger()).toHaveFocus())
    expect(screen.getByRole('dialog', { name: 'Профиль и настройки' })).toBe(popover)

    await user.click(timezoneTrigger())
    const listbox = within(popover).getByRole('listbox', { name: 'Часовой пояс' })
    expect(listbox.querySelectorAll('button')).toHaveLength(0)

    const localOption = within(listbox).getByRole('option', { name: /Локальное время/ })
    expect(localOption.tagName).toBe('DIV')
    expect(localOption).toHaveAttribute('aria-selected', 'true')
    expect(localOption.querySelector('[data-slot="timezone-local-resolved"]')).toHaveTextContent(
      getBrowserTimeZone(),
    )

    // Hovering Local time still opens real Tooltip with browser timezone hint
    await user.hover(within(localOption).getByText('Локальное время'))
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent(`Берется автоматически из настроек браузера (${getBrowserTimeZone()})`)
    await user.unhover(within(localOption).getByText('Локальное время'))

    // Search and select Asia/Tashkent -> trigger gets UTC+5 badge and includes it in accessible name
    const searchInput = within(popover).getByRole('combobox', { name: 'Поиск часового пояса' })
    await waitFor(() => expect(searchInput).toHaveFocus())
    await user.paste('Tashkent')
    const tashkentOption = within(listbox).getByRole('option', { name: /Asia\/Tashkent/ })
    await user.click(tashkentOption)
    expect(trigger.querySelector('[data-slot="account-timezone-badge"]')).toHaveTextContent('UTC+5')
    expect(trigger).toHaveAccessibleName('Алексей Иванов, UTC+5, Профиль и настройки')
    expect(localStorage.getItem(KEYS.tz)).toBe('Asia/Tashkent')
    await waitFor(() => expect(within(popover).getByRole('button', { name: /Asia\/Tashkent.*Часовой пояс/ })).toHaveFocus())

    // Switch language -> EN via createI18n's automatic useUILanguageControl
    await user.click(within(popover).getByRole('radio', { name: 'EN, English' }))
    expect(document.documentElement.lang).toBe('en')
    expect(within(popover).getByText('Sign out')).toBeVisible()

    // 2-click logout: first click enters confirmation, does not call onLogout yet
    await user.click(within(popover).getByRole('button', { name: 'Sign out' }))
    expect(onLogout).not.toHaveBeenCalled()
    expect(within(popover).getByRole('button', { name: 'Confirm sign out' })).toBeVisible()
    await user.click(within(popover).getByRole('button', { name: 'Cancel' }))
    expect(within(popover).getByRole('button', { name: 'Sign out' })).toBeVisible()

    const header = popover.querySelector<HTMLElement>('[data-slot="account-menu-header"]')!
    const about = within(header).getByRole('button', { name: 'About' })
    expect(about).toHaveTextContent(/^$/)
    await user.hover(about)
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('About'))
    await user.click(about)
    const aboutDialog = await screen.findByRole('dialog', { name: 'About' })
    expect(within(aboutDialog).getByText('Operations Portal')).toBeInTheDocument()
    await user.click(within(aboutDialog).getAllByRole('button', { name: 'Close' })[0])
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'About' })).not.toBeInTheDocument())
    await waitFor(() => expect(document.querySelector('[data-slot="account-trigger"]')).toHaveFocus())

    // Reopen, open Custom Theme Editor dialog
    await user.click(screen.getByRole('button', { name: 'Алексей Иванов, UTC+5, Account and settings' }))
    const reopened = await screen.findByRole('dialog', { name: 'Account and settings' })
    await user.click(within(reopened).getByRole('button', { name: 'Custom theme' }))
    const customDialog = await screen.findByRole('dialog', { name: 'Custom theme' })
    expect(within(customDialog).getByRole('button', { name: 'Apply theme' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Custom theme' })).not.toBeInTheDocument())

    // Reopen and perform 2-click logout
    await user.click(screen.getByRole('button', { name: 'Алексей Иванов, UTC+5, Account and settings' }))
    const reopened2 = await screen.findByRole('dialog', { name: 'Account and settings' })
    await user.click(within(reopened2).getByRole('button', { name: 'Sign out' }))
    await user.click(within(reopened2).getByRole('button', { name: 'Confirm sign out' }))
    expect(onLogout).toHaveBeenCalledOnce()
  })

  it('renders the supplied languages in order and supports keyboard selection', async () => {
    // Future catalog entries for the three- and four-language layouts.
    const languages = ['en', 'fr', 'ru'] as readonly Language[]
    const onLanguageChange = vi.fn()
    const user = userEvent.setup()
    render(
      <AccountMenu
        user={{ name: 'Jane Doe' }}
        language="en"
        languages={languages}
        onLanguageChange={onLanguageChange}
        defaultOpen
      />,
    )

    const group = screen.getByRole('radiogroup', { name: 'Язык интерфейса' })
    const options = within(group).getAllByRole('radio')
    expect(options.map((option) => option.textContent)).toEqual(['EN', 'FR', 'RU'])
    expect(options[0]).toBeChecked()
    options[0].focus()
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(options[1]).toHaveFocus())
    await user.keyboard(' ')
    expect(onLanguageChange).toHaveBeenLastCalledWith('fr')
  })

  it('switches to a Select for four languages and closes it before the profile popover', async () => {
    const languages = ['en', 'fr', 'de', 'ru'] as readonly Language[]
    const onLanguageChange = vi.fn()
    const user = userEvent.setup()
    render(
      <AccountMenu
        user={{ name: 'Jane Doe' }}
        language="en"
        languages={languages}
        onLanguageChange={onLanguageChange}
        defaultOpen
      />,
    )

    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    const select = within(popover).getByRole('combobox', { name: 'Язык интерфейса' })
    expect(select).toHaveTextContent('English')
    expect(within(popover).queryByRole('radiogroup')).not.toBeInTheDocument()
    select.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findAllByRole('option')).toHaveLength(4)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(select).toHaveFocus())
    expect(popover).toBeInTheDocument()
    await user.keyboard('{Enter}')
    await user.click(await screen.findByRole('option', { name: 'DE' }))
    expect(onLanguageChange).toHaveBeenLastCalledWith('de')
    expect(popover).toBeInTheDocument()
  })

  it('renders the selected time zone tooltip in the page overlay landmark', async () => {
    const user = userEvent.setup()
    function showPopover(this: HTMLElement) {
      this.style.display = 'block'
    }
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover')
    Object.defineProperty(HTMLElement.prototype, 'showPopover', { configurable: true, value: showPopover })
    try {
      render(<main>
        <TimezoneProvider storageKey={KEYS.tz}>
          <AccountMenu user={{ name: 'Jane Doe' }} />
        </TimezoneProvider>
      </main>)
      await user.click(screen.getByRole('button', { name: 'Jane Doe, Профиль и настройки' }))
      const popover = screen.getByRole('dialog', { name: 'Профиль и настройки' })
      await user.click(within(popover).getByRole('button', { name: /Часовой пояс/ }))
      await user.type(within(popover).getByRole('combobox'), 'Asia/Tokyo')
      await user.click(within(popover).getByRole('option', { name: /Asia\/Tokyo/ }))

      const target = within(popover).getByRole('button', { name: /Asia\/Tokyo/ })
      await user.hover(target)
      const hint = await screen.findByRole('tooltip')
      expect(screen.getByRole('region', { name: 'Всплывающие элементы' })).toContainElement(hint)
      expect(target.parentElement).toHaveAttribute('aria-describedby', hint.id)
      expect(hint).toHaveTextContent('Asia/Tokyo')
      expect((await axe(document.body, { runOnly: ['region'] })).violations).toEqual([])
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'showPopover', original)
      else Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
    }
  })

  it('supports keyboard navigation via aria-activedescendant while keeping focus in search input and passes axe', async () => {
    const user = userEvent.setup()
    render(
      <TimezoneProvider storageKey={KEYS.tz}>
        <AccountMenu
          placement="topbar"
          user={{ name: 'Jane Doe' }}
          themeOptions={{ paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme }}
          onLogout={() => {}}
        />
      </TimezoneProvider>,
    )

    const trigger = screen.getByRole('button', { name: 'Jane Doe, Профиль и настройки' })
    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })

    const tzDisclosure = within(popover).getByRole('button', { name: /Часовой пояс/ })
    await user.click(tzDisclosure)

    const combobox = within(popover).getByRole('combobox', { name: 'Поиск часового пояса' })
    await waitFor(() => expect(combobox).toHaveFocus())

    const listbox = within(popover).getByRole('listbox', { name: 'Часовой пояс' })
    expect(combobox).toHaveAttribute('aria-controls', listbox.id)

    const options = within(listbox).getAllByRole('option')
    expect(options.length).toBeGreaterThan(2)
    expect(combobox).toHaveAttribute('aria-activedescendant', options[0].id)

    await user.keyboard('{ArrowDown}')
    expect(combobox).toHaveFocus()
    expect(combobox).toHaveAttribute('aria-activedescendant', options[1].id)

    await user.keyboard('{End}')
    expect(combobox).toHaveFocus()
    expect(combobox).toHaveAttribute('aria-activedescendant', options[options.length - 1].id)

    await user.keyboard('{Home}')
    expect(combobox).toHaveFocus()
    expect(combobox).toHaveAttribute('aria-activedescendant', options[0].id)

    await user.keyboard('{ArrowUp}')
    expect(combobox).toHaveFocus()
    expect(combobox).toHaveAttribute('aria-activedescendant', options[options.length - 1].id)

    await user.paste('Tashkent')
    const filteredOptions = within(listbox).getAllByRole('option')
    expect(filteredOptions.length).toBeGreaterThan(0)
    expect(filteredOptions.length).toBeLessThan(options.length)
    const axeResults = await axe(popover)
    expect(axeResults.violations).toEqual([])

    await user.keyboard('{Enter}')

    expect(within(popover).queryByRole('listbox')).not.toBeInTheDocument()
    expect(localStorage.getItem(KEYS.tz)).toBe('Asia/Tashkent')
  })

  it('applies ui-touch-target to all interactive controls inside AccountMenu', async () => {
    const user = userEvent.setup()
    const { Provider } = createI18n({}, { storageKey: KEYS.lang, defaultLanguage: 'ru' })

    render(
      <Provider>
        <TimezoneProvider storageKey={KEYS.tz}>
          <AccountMenu
            placement="sidebar"
            user={{ name: 'Алексей Иванов', role: 'Admin' }}
            themeOptions={{ paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme }}
            actions={[{ id: 'tokens', label: 'Токены доступа', onSelect: () => {} }]}
            about={() => {}}
            onLogout={() => {}}
          />
        </TimezoneProvider>
      </Provider>,
    )

    await user.click(screen.getByRole('button', { name: /Алексей Иванов/ }))
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    await user.click(within(popover).getByRole('button', { name: 'Выйти' }))

    for (const radio of within(popover).getAllByRole('radio')) {
      expect(radio).toHaveClass('ui-touch-target')
    }
    for (const button of within(popover).getAllByRole('button')) {
      expect(button).toHaveClass('ui-touch-target')
    }
    await user.click(within(popover).getByRole('button', { name: /Часовой пояс/ }))
    expect(within(popover).getByRole('button', { name: 'Назад' })).toHaveClass('ui-touch-target')
    expect(within(popover).getByRole('combobox', { name: 'Поиск часового пояса' })).toHaveClass('ui-touch-target')
    for (const option of within(popover).getAllByRole('option').slice(0, 5)) {
      expect(option).toHaveClass('ui-touch-target')
    }
  })

  it('defers actions[].onSelect and callback about() to onCloseAutoFocus without yanking focus from opened dialogs', async () => {
    function CallbackDialogHarness() {
      const [keysOpen, setKeysOpen] = useState(false)
      const [aboutOpen, setAboutOpen] = useState(false)
      return (
        <>
          <AccountMenu
            placement="topbar"
            user={{ name: 'Jane Doe' }}
            actions={[{ id: 'keys', label: 'API-ключи', onSelect: () => setKeysOpen(true) }]}
            about={() => setAboutOpen(true)}
          />
          <Dialog open={keysOpen} onClose={() => setKeysOpen(false)} title="API-ключи">
            <button type="button">Создать ключ</button>
          </Dialog>
          <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} title="О сервисе">
            <button type="button">Подробнее</button>
          </Dialog>
        </>
      )
    }

    const user = userEvent.setup()
    render(<CallbackDialogHarness />)

    const trigger = screen.getByRole('button', { name: 'Jane Doe, Профиль и настройки' })
    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    await user.click(within(popover).getByRole('button', { name: 'API-ключи' }))

    const keysDialog = await screen.findByRole('dialog', { name: 'API-ключи' })
    expect(keysDialog).toBeInTheDocument()
    await waitFor(() => expect(within(keysDialog).getByRole('button', { name: 'Создать ключ' })).toHaveFocus())
    expect(trigger).not.toHaveFocus()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'API-ключи' })).not.toBeInTheDocument())

    await user.click(trigger)
    const popover2 = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    await user.click(within(popover2).getByRole('button', { name: 'О системе' }))

    const aboutDialog = await screen.findByRole('dialog', { name: 'О сервисе' })
    expect(aboutDialog).toBeInTheDocument()
    await waitFor(() => expect(within(aboutDialog).getByRole('button', { name: 'Подробнее' })).toHaveFocus())
    expect(trigger).not.toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('respects onBeforeLogout returning false and closes via Escape restoring focus', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()
    const onBeforeLogout = vi.fn(() => false)

    render(
      <AccountMenu
        placement="topbar"
        user={{ name: 'Jane Doe' }}
        onLogout={onLogout}
        onBeforeLogout={onBeforeLogout}
      />,
    )

    const trigger = screen.getByRole('button', { name: 'Jane Doe, Профиль и настройки' })
    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
    await user.click(within(popover).getByRole('button', { name: 'Выйти' }))
    expect(onBeforeLogout).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Да, выйти' })).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})

it('refreshes recents on open and removes the active custom theme without closing or restoring it on remount', async () => {
  const user = userEvent.setup()
  const themeOptions = {
    paletteStorageKey: KEYS.palette, themeStorageKey: KEYS.theme, recentCustomThemesStorageKey: KEYS.recent,
  }
  const menu = <AccountMenu user={{ name: 'Alex' }} themeOptions={themeOptions} />
  const openEditor = async () => {
    await user.click(screen.getByRole('button', { name: 'Alex, Профиль и настройки' }))
    await user.click(screen.getByRole('button', { name: 'Своя тема' }))
    return within(await screen.findByRole('dialog', { name: 'Своя тема' }))
  }
  const { unmount } = render(menu)
  localStorage.setItem(KEYS.recent, 'pui1:#3b82f6:0,pui1:#e08a4b:1')
  await user.click(screen.getByRole('button', { name: 'Alex, Профиль и настройки' }))
  const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
  const palette = within(within(popover).getByRole('group', { name: 'Выбрать цветовую систему' }))
  const swatch = palette.getByRole('button', { name: '#E08A4B с тонированием' })
  expect(swatch).toHaveAttribute('aria-pressed', 'false')
  await user.hover(swatch)
  await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('#E08A4B с тонированием'))
  await user.click(swatch)
  expect(swatch).toHaveAttribute('aria-pressed', 'true')
  expect(palette.getByRole('button', { name: 'Своя тема' })).toHaveAttribute('aria-pressed', 'true')
  expect(popover).toBeVisible()
  expect(localStorage.getItem(KEYS.custom)).toBe('pui1:#e08a4b:1')
  expect(localStorage.getItem(KEYS.recent)).toBe('pui1:#e08a4b:1,pui1:#3b82f6:0')

  await user.click(palette.getByRole('button', { name: 'Своя тема' }))
  const second = within(await screen.findByRole('dialog', { name: 'Своя тема' }))
  expect(second.getByRole('button', { name: '#E08A4B с тонированием' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(second.getByRole('button', { name: 'Убрать #E08A4B с тонированием из недавних' }))
  expect(second.getByRole('button', { name: '#3B82F6' })).toBeVisible()
  expect(second.queryByRole('button', { name: '#E08A4B с тонированием' })).not.toBeInTheDocument()
  expect(localStorage.getItem(KEYS.custom)).toBe('pui1:#e08a4b:1')

  unmount()
  render(menu)
  const reopened = await openEditor()
  expect(reopened.getByRole('textbox', { name: 'Цвет акцента в HEX' })).toHaveValue('#E08A4B')
  expect(reopened.queryByRole('button', { name: '#E08A4B с тонированием' })).not.toBeInTheDocument()
})

it.each([1, 3, 4])('chooses a language control for %i configured languages', async count => {
  const user = userEvent.setup()
  const supported = (['ru', 'en', 'uz', 'de'] as const).slice(0, count)
  const { Provider } = createI18n({}, {
    storageKey: KEYS.lang, languages: supported, languageNames: { uz: 'Oʻzbekcha' }, fallbackLanguage: 'en',
    uiMessages: { accountLanguage: { uz: 'Til' } },
  })
  render(<Provider><AccountMenu user={{ name: 'Alex Morgan' }} defaultOpen onLogout={() => {}} /></Provider>)

  if (count === 1) {
    expect(screen.queryByText('Язык')).not.toBeInTheDocument()
    return
  }

  if (count === 3) {
    const group = screen.getByRole('radiogroup', { name: 'Язык интерфейса' })
    expect(within(group).getAllByRole('radio').map(item => item.textContent)).toEqual(['RU', 'EN', 'UZ'])
    await user.click(within(group).getByRole('radio', { name: 'UZ, Oʻzbekcha' }))
  } else {
    screen.getByRole('combobox', { name: 'Язык интерфейса' }).focus()
    await user.keyboard('{Enter}')
    const options = within(screen.getByRole('listbox'))
    expect(options.getAllByRole('option')).toHaveLength(4)
    expect(options.getByRole('option', { name: 'DE' })).toBeInTheDocument()
    await user.keyboard('{End}{ArrowUp}{Enter}')
  }

  expect(document.documentElement.lang).toBe('uz')
  expect(localStorage.getItem(KEYS.lang)).toBe('uz')
  expect(screen.getByText('Til')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Chiqish' })).toBeVisible()
})

it('uses the explicit language list before the provider list', () => {
  const { Provider } = createI18n({}, { storageKey: KEYS.lang, languages: ['ru', 'en', 'uz', 'de'] })
  render(<Provider><AccountMenu user={{ name: 'Alex Morgan' }} defaultOpen languages={['ru', 'en']} /></Provider>)
  const group = screen.getByRole('radiogroup', { name: 'Язык интерфейса' })
  expect(within(group).getAllByRole('radio').map(item => item.textContent)).toEqual(['RU', 'EN'])
})

it('keeps the name accessible with the compact timezone layout', () => {
  const name = 'LongOperatorNameWithoutSpaces'
  const { container } = render(<AccountTrigger user={{ name }} timezoneBadge="UTC+5:30" />)
  expect(screen.getByRole('button', { name: /LongOperatorNameWithoutSpaces.*UTC\+5:30/ })).toHaveClass('max-[360px]:flex-col')
  expect(screen.getByText(name)).toHaveClass('hidden', 'sm:inline')
  expect(container.querySelector('svg')).toHaveClass('max-[360px]:hidden')
})

it('signs out immediately when confirmation is disabled', async () => {
  const user = userEvent.setup()
  const onLogout = vi.fn(() => new Promise<void>(() => {}))
  const onBeforeLogout = vi.fn().mockReturnValueOnce(false)
  render(<AccountMenu user={{ name: 'Operator' }} confirmLogout={false} onLogout={onLogout} onBeforeLogout={onBeforeLogout} />)
  await user.click(screen.getByRole('button', { name: /Operator/ }))
  const logout = await screen.findByRole('button', { name: 'Выйти' })
  await user.click(logout)
  expect(onLogout).not.toHaveBeenCalled()
  await user.click(logout)
  expect(onLogout).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Да, выйти' })).not.toBeInTheDocument()
  await waitFor(() => expect(logout).not.toBeInTheDocument())
})
