import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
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
  custom: 'acc-test-palette:custom',
  lang: 'acc-test-lang',
  tz: 'acc-test-tz',
}

it.each(['topbar', 'sidebar'] as const)('uses the same idle and interactive styles in the %s trigger', (placement) => {
  const { rerender } = render(<AccountTrigger user={{ name: 'Alex Morgan' }} placement={placement} />)
  const trigger = screen.getByRole('button')
  expect(trigger).toHaveAttribute('data-placement', placement)
  expect(trigger).toHaveAttribute('data-state', 'closed')
  expect(trigger).not.toHaveClass('border-line-strong')
  expect(trigger).toHaveClass(
    'border-transparent', 'bg-transparent', 'hover:border-line', 'hover:bg-hover',
    'data-[state=open]:border-line-strong', 'data-[state=open]:bg-selected',
  )
  rerender(<AccountTrigger user={{ name: 'Alex Morgan' }} placement={placement} open />)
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
  it('controls theme, palette, contrast, language via useUILanguageControl, timezone with local tooltip, about dialog, and 2-click logout', { timeout: 15_000 }, async () => {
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

    const trigger = screen.getByRole('button', { name: 'Алексей Иванов, Admin, Профиль и настройки' })
    expect(trigger).toHaveTextContent('Алексей Иванов')
    expect(trigger).toHaveTextContent('Admin')
    expect(trigger.querySelector('[data-slot="account-timezone-badge"]')).toBeNull()

    await user.click(trigger)
    const popover = await screen.findByRole('dialog', { name: 'Профиль и настройки' })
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

    // Open timezone list via disclosure button (not role="combobox"), verify Escape closes only timezone list
    const tzButton = within(popover).getByRole('button', { name: /Локальное время.*Часовой пояс/ })
    expect(tzButton).not.toHaveAttribute('role', 'combobox')
    expect(tzButton).toHaveAttribute('aria-expanded', 'false')
    await user.click(tzButton)
    expect(tzButton).toHaveAttribute('aria-expanded', 'true')
    const panelId = tzButton.getAttribute('aria-controls')
    expect(panelId).toBeTruthy()
    expect(document.getElementById(panelId!)).toHaveAttribute('data-slot', 'account-timezone-picker')

    const combobox = within(popover).getByRole('combobox', { name: 'Поиск часового пояса' })
    expect(combobox).toHaveAttribute('aria-expanded', 'true')
    expect(combobox).toHaveAttribute('aria-autocomplete', 'list')
    expect(combobox.closest('[data-slot="account-timezone-search-row"]')).toHaveClass(
      'focus-within:outline-2',
      'focus-within:-outline-offset-2',
      'focus-within:outline-focus',
    )
    expect(within(popover).getByRole('listbox', { name: 'Часовой пояс' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(within(popover).queryByRole('listbox', { name: 'Часовой пояс' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Профиль и настройки' })).toBeInTheDocument()

    // Reopen timezone list, verify valid ARIA listbox (zero buttons inside) and inline browserTz + hover tooltip
    await user.click(tzButton)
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
    expect(trigger).toHaveAccessibleName('Алексей Иванов, Admin, UTC+5, Профиль и настройки')
    expect(localStorage.getItem(KEYS.tz)).toBe('Asia/Tashkent')

    // Switch language -> EN via createI18n's automatic useUILanguageControl
    await user.click(within(popover).getByRole('radio', { name: 'EN' }))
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
    await user.click(screen.getByRole('button', { name: 'Алексей Иванов, Admin, UTC+5, Account and settings' }))
    const reopened = await screen.findByRole('dialog', { name: 'Account and settings' })
    await user.click(within(reopened).getByRole('button', { name: 'Custom…' }))
    const customDialog = await screen.findByRole('dialog', { name: 'Custom theme' })
    expect(within(customDialog).getByRole('button', { name: 'Apply theme' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Custom theme' })).not.toBeInTheDocument())

    // Reopen and perform 2-click logout
    await user.click(screen.getByRole('button', { name: 'Алексей Иванов, Admin, UTC+5, Account and settings' }))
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
    expect(select).toHaveTextContent('EN')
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
    await user.click(within(popover).getByRole('button', { name: /Часовой пояс/ }))
    await user.click(within(popover).getByRole('button', { name: 'Выйти' }))

    for (const radio of within(popover).getAllByRole('radio')) {
      expect(radio).toHaveClass('ui-touch-target')
    }
    for (const button of within(popover).getAllByRole('button')) {
      expect(button).toHaveClass('ui-touch-target')
    }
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
    expect(screen.queryByRole('button', { name: 'Подтвердить выход' })).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})
