import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { DEFAULT_SETUP_KEY, isFirstRunSetupDone } from '@sintezza/platform-ui-core'
import { createI18n } from './i18n'
import { FirstRunSetupDialog } from './onboarding-setup-dialog'
import * as theme from './theme'

afterEach(() => {
  localStorage.clear()
  for (const cookie of document.cookie.split(';')) {
    document.cookie = `${cookie.split('=')[0].trim()}=; Max-Age=0; Path=/`
  }
  for (const attribute of Array.from(document.documentElement.attributes)) {
    document.documentElement.removeAttribute(attribute.name)
  }
  vi.restoreAllMocks()
})

it('shares appearance controls and passes the activation origin to theme transitions', async () => {
  const user = userEvent.setup()
  const transition = vi.spyOn(theme, 'runThemeTransition')
  render(<FirstRunSetupDialog open />)
  const root = document.documentElement

  const dark = screen.getByRole('radio', { name: 'Темная' })
  await user.click(dark)
  expect(root).toHaveAttribute('data-theme', 'dark')
  expect(transition).toHaveBeenLastCalledWith(expect.any(Function), expect.any(MouseEvent))

  const emerald = screen.getByRole('button', { name: 'Emerald' })
  await user.click(emerald)
  expect(emerald).toHaveAttribute('aria-pressed', 'true')
  expect(root).toHaveAttribute('data-palette', 'emerald')

  const high = screen.getByRole('radio', { name: 'Высокий' })
  await user.click(high)
  expect(high).toBeChecked()
  expect(root).toHaveAttribute('data-contrast', 'high')
  expect(transition).toHaveBeenCalledTimes(3)

  const motion = screen.getByRole('switch', { name: 'Анимации' })
  await user.click(motion)
  expect(motion).not.toBeChecked()
  expect(root).toHaveAttribute('data-motion', 'reduced')
  await user.keyboard(' ')
  expect(motion).toBeChecked()
  expect(root).toHaveAttribute('data-motion', 'full')
})

it('selects a supplied time zone and returns focus on selection, Back and Escape', async () => {
  const user = userEvent.setup()
  render(<FirstRunSetupDialog open timeZones={['US/Eastern']} />)
  const trigger = () => screen.getByRole('button', { name: /Часовой пояс/ })
  await user.click(trigger())
  const search = screen.getByRole('combobox', { name: 'Поиск часового пояса' })
  await waitFor(() => expect(search).toHaveFocus())
  expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(2)
  await user.type(search, 'US/Eastern')
  await user.keyboard('{Enter}')
  expect(trigger()).toHaveAccessibleName(/US\/Eastern/)
  expect(localStorage.getItem('app-timezone')).toBe('US/Eastern')
  await waitFor(() => expect(trigger()).toHaveFocus())

  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('button', { name: 'Назад' }))
  await waitFor(() => expect(trigger()).toHaveFocus())
  await user.keyboard('{Enter}')
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
  await user.keyboard('{Escape}')
  await waitFor(() => expect(trigger()).toHaveFocus())
  expect(screen.getByRole('dialog')).toBeVisible()
})

it('edits a custom theme within the dialog and restores focus when leaving', async () => {
  const user = userEvent.setup()
  render(<FirstRunSetupDialog open language="en" />)
  const trigger = () => screen.getByRole('button', { name: 'Custom theme' })
  await user.click(trigger())
  const back = screen.getByRole('button', { name: 'Back' })
  expect(back).toHaveFocus()
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  await user.keyboard('{Escape}')
  await waitFor(() => expect(trigger()).toHaveFocus())

  await user.keyboard('{Enter}')
  const hex = screen.getByRole('textbox', { name: 'Accent color in HEX' })
  await user.clear(hex)
  await user.type(hex, '#3266AA')
  await user.click(screen.getByRole('button', { name: 'Apply theme' }))
  await waitFor(() => expect(trigger()).toHaveFocus())
  expect(trigger()).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '#3266AA' })).toHaveAttribute('aria-pressed', 'true')
})

it('persists fallback language with a callback and skips using the configured completion key', async () => {
  const user = userEvent.setup()
  const onLanguageChange = vi.fn()
  const onSkip = vi.fn()
  const setupKey = 'setup-test'
  render(<FirstRunSetupDialog setupKey={setupKey} onLanguageChange={onLanguageChange}
    title="Preferences" description={<span>Choose your defaults.</span>} onSkip={onSkip} />)

  const dialog = screen.getByRole('dialog', { name: 'Preferences' })
  expect(dialog).toHaveAccessibleDescription('Choose your defaults.')
  await user.click(within(dialog).getByRole('radio', { name: /^EN/ }))
  expect(onLanguageChange).toHaveBeenCalledWith('en')
  expect(localStorage.getItem('app-language')).toBe('en')
  await user.click(screen.getByRole('button', { name: 'Skip' }))
  expect(onSkip).toHaveBeenCalledOnce()
  expect(isFirstRunSetupDone({ setupKey })).toBe(true)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('uses the language menu for four languages and lets a supplied callback control the provider', async () => {
  const user = userEvent.setup()
  const languages = ['ru', 'en', 'de', 'fr']
  const { Provider } = createI18n({}, { languages, defaultLanguage: 'ru', storageKey: 'setup-provider-lang' })
  const onLanguageChange = vi.fn()
  const onComplete = vi.fn()
  render(<Provider><FirstRunSetupDialog open languages={languages} onLanguageChange={onLanguageChange} onComplete={onComplete} /></Provider>)
  await user.click(screen.getByRole('button', { name: 'Язык интерфейса: Русский' }))
  await user.click(await screen.findByRole('menuitemradio', { name: 'English' }))
  expect(onLanguageChange).toHaveBeenCalledWith('en')
  await user.click(screen.getByRole('button', { name: 'Продолжить' }))
  expect(onComplete).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog', { name: 'Настройте интерфейс' })).toBeVisible()
})

it('identifies the visible setup and retains the internal dialog slot', async () => {
  const { rerender } = render(<FirstRunSetupDialog open />)
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveAttribute('data-slot', 'dialog-content')
  expect(dialog.closest('[data-slot="onboarding-dialog"]')).toBeVisible()
  expect(DEFAULT_SETUP_KEY).toBe('platform-ui:setup-done')
  rerender(<FirstRunSetupDialog open={false} />)
  await waitFor(() => expect(document.querySelector('[data-slot="onboarding-dialog"]')).toBeNull())
})
