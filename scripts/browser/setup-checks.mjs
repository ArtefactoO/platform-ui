import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

const heights = { 320: 720, 390: 844, 768: 1024, 1440: 900 }

const labels = {
  ru: {
    title: 'Настройте интерфейс', light: 'Светлая', dark: 'Темная', high: 'Высокий', motion: 'Анимации',
    custom: 'Своя тема', back: 'Назад', hex: 'Цвет акцента в HEX', apply: 'Применить тему',
    zone: /Часовой пояс/, search: 'Поиск часового пояса', continue: 'Продолжить',
    other: /^EN/,
  },
  en: {
    title: 'Set up your interface', light: 'Light', dark: 'Dark', high: 'High', motion: 'Animations',
    custom: 'Custom theme', back: 'Back', hex: 'Accent color in HEX', apply: 'Apply theme',
    zone: /Time zone/, search: 'Search time zone', continue: 'Continue',
    other: /^RU/,
  },
}

async function assertLayout(page, scope) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  const sizes = await scope.evaluate(dialog => {
    const body = dialog.querySelector('[data-slot="dialog-body"]')
    return {
      horizontal: document.documentElement.scrollWidth - innerWidth,
      vertical: body.scrollHeight - body.clientHeight,
      clipped: Array.from(dialog.querySelectorAll('.truncate'))
        .filter(node => node.scrollWidth - node.clientWidth > 1)
        .map(node => node.textContent),
    }
  })
  assert(sizes.horizontal <= 0, JSON.stringify(sizes))
  assert(sizes.vertical <= 1, JSON.stringify(sizes))
  assert.deepEqual(sizes.clipped, [])
}

export async function checkSetup({ browser, newPage, audit, assertClean, version, mode, width, language }) {
  const context = await browser.newContext({ reducedMotion: 'no-preference' })
  try {
    const result = await newPage(context, { width, mode, setup: language })
    const { page } = result
    await page.setViewportSize({ width, height: heights[width] })
    const output = process.env.PLATFORM_BROWSER_EVIDENCE
    const text = labels[language]
    const root = page.locator('html')
    const dialog = page.getByRole('dialog')
    await expect(root).toHaveAttribute('data-react', new RegExp(`^${version}\\.`))
    await expect(dialog).toHaveAccessibleName(text.title)
    await expect(root).toHaveAttribute('lang', language)
    await expect(root).toHaveAttribute('data-theme', mode)
    await audit(page)
    await assertLayout(page, dialog)

    const otherMode = mode === 'light' ? 'dark' : 'light'
    await dialog.getByRole('radio', { name: text[otherMode] }).click()
    await expect(root).toHaveAttribute('data-ui-theme-transition', '')
    await expect(root).toHaveAttribute('data-theme', otherMode)
    await page.keyboard.press('Tab')
    await dialog.getByRole('radio', { name: text[mode] }).click()
    await expect(root).toHaveAttribute('data-theme', mode)

    const motion = dialog.getByRole('switch', { name: text.motion })
    await motion.click()
    await expect(root).toHaveAttribute('data-motion', 'reduced')
    await expect(root).not.toHaveAttribute('data-ui-theme-transition')
    await dialog.getByRole('button', { name: 'Emerald' }).click()
    await expect(root).toHaveAttribute('data-palette', 'emerald')
    await dialog.getByRole('radio', { name: text.high }).click()
    await expect(root).toHaveAttribute('data-contrast', 'high')
    await expect(root).not.toHaveAttribute('data-ui-theme-transition')

    const trigger = dialog.getByRole('button', { name: text.custom, exact: true })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const back = dialog.getByRole('button', { name: text.back })
    await expect(back).toBeFocused()
    await expect(dialog).toHaveCount(1)
    await page.keyboard.press('Shift+Tab')
    await expect(dialog.getByRole('button', { name: text.apply })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(back).toBeFocused()
    await audit(page)
    if (output && version === '19' && width === 390) {
      await page.screenshot({ path: join(output, `setup-custom-${mode}-${language}.png`) })
    }
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    await back.click()
    await expect(trigger).toBeFocused()

    await motion.click()
    await expect(root).toHaveAttribute('data-motion', 'full')
    await trigger.click()
    const hex = dialog.getByRole('textbox', { name: text.hex })
    await hex.fill('#3266AA')
    await hex.press('Enter')
    await expect(root).toHaveAttribute('data-ui-theme-transition', '')
    await expect(root).toHaveAttribute('data-palette', 'custom')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(dialog.getByRole('button', { name: '#3266AA' })).toHaveAttribute('aria-pressed', 'true')

    const zone = dialog.getByRole('button', { name: text.zone })
    await zone.click()
    const search = dialog.getByRole('combobox', { name: text.search })
    await expect(search).toBeFocused()
    await audit(page)
    if (output && version === '19' && width === 390) {
      await page.screenshot({ path: join(output, `setup-timezone-${mode}-${language}.png`) })
    }
    await page.keyboard.press('Escape')
    await expect(zone).toBeFocused()
    await page.keyboard.press('Enter')
    await back.click()
    await expect(zone).toBeFocused()
    await page.keyboard.press('Enter')
    await search.fill('Tashkent')
    await expect(dialog.getByRole('option', { name: /Asia\/Tashkent/ })).toBeVisible()
    await search.press('Enter')
    await expect(zone).toBeFocused()
    await expect(zone).toHaveAccessibleName(/Asia\/Tashkent/)

    for (const viewport of width === 390 ? [320, 390, 768] : [width]) {
      await page.setViewportSize({ width: viewport, height: heights[viewport] })
      await assertLayout(page, dialog)
      if (output && version === '19') {
        await page.screenshot({ path: join(output, `setup-${mode}-${language}-${viewport}.png`) })
      }
    }
    await page.setViewportSize({ width, height: heights[width] })

    const nextLanguage = language === 'ru' ? 'en' : 'ru'
    const translated = labels[nextLanguage]
    await dialog.getByRole('radio', { name: text.other }).click()
    await expect(root).toHaveAttribute('lang', nextLanguage)
    await expect(dialog).toHaveAccessibleName(translated.title)
    await audit(page)
    await dialog.getByRole('button', { name: translated.continue }).click()
    await expect(dialog).toHaveCount(0)

    await page.getByRole('button', { name: /Operator/ }).click()
    const menu = page.locator('[data-slot="account-menu-content"]')
    await expect(menu.getByRole('radio', { name: translated[mode] })).toBeChecked()
    await expect(menu.getByRole('radio', { name: translated.high })).toBeChecked()
    await expect(menu.getByRole('button', { name: '#3266AA' })).toHaveAttribute('aria-pressed', 'true')
    await expect(menu.getByRole('switch', { name: translated.motion })).toBeChecked()
    await expect(menu.getByRole('button', { name: translated.zone })).toHaveAccessibleName(/Asia\/Tashkent/)
    await audit(page)
    await menu.getByRole('button', { name: 'Emerald' }).click()
    await expect(root).toHaveAttribute('data-palette', 'emerald')
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await assertClean(result)
    console.log(`React ${version} ${mode} ${language} ${width} setup and AccountMenu: PASS (axe, CSP, console, keyboard)`)
  } finally { await context.close() }
}
