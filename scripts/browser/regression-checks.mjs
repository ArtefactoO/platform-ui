import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

export async function checkRegressions({ browser, newPage, audit, assertClean, version, mode, width }) {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  try {
    async function open(regression, language = 'ru', nonce = false) {
      const result = await newPage(context, { width, mode, regression, nonce, controlsLanguage: language })
      await expect(result.page.locator('html')).toHaveAttribute('data-react', new RegExp(`^${version}\\.`))
      await expect(result.page.locator('html')).toHaveAttribute('lang', language)
      await expect(result.page.locator('html')).toHaveAttribute('data-theme', mode)
      return result
    }

    for (const scenario of ['welcome', 'dismiss', 'empty', 'version', 'disabled', 'context']) {
      const result = await open(scenario)
      const { page } = result
      const dialog = page.getByRole('dialog')
      const restart = page.getByRole('button', { name: 'Restart', exact: true })
      const start = page.getByRole('button', { name: 'Start context' })
      const dismissed = () => page.evaluate(scenario => JSON.parse(
        localStorage.getItem(`platform-ui:onboarding:${scenario}:anonymous`) ?? '{}',
      ).dismissedAll, scenario)

      if (scenario === 'welcome' || scenario === 'dismiss') {
        await expect(dialog).toHaveAccessibleName('Welcome')
        await audit(page)
        if (scenario === 'welcome') await dialog.getByRole('button', { name: 'Готово' }).click()
        else {
          await dialog.getByRole('button', { name: 'Отключить подсказки' }).click()
          assert.equal(await dismissed(), true)
        }
        await expect(dialog).toHaveCount(0)
        await restart.click()
        await expect(dialog).toHaveAccessibleName('Welcome')
        assert.notEqual(await dismissed(), true)
      } else if (scenario === 'context') {
        await expect(dialog).toHaveAccessibleName('Details')
        await dialog.getByRole('button', { name: 'Готово' }).click()
        await expect(dialog).toHaveCount(0)
        await expect(restart).toHaveCount(0)
        await start.click()
        await expect(dialog).toHaveAccessibleName('Details')
      } else {
        await expect(restart).toHaveCount(0)
        await expect(start).toHaveCount(0)
        await expect(dialog).toHaveCount(0)
      }
      await audit(page)
      await assertClean(result)
      await page.close()
    }

    for (const nonce of [false, true]) {
      for (const language of ['ru', 'en']) {
        for (const keyboard of [false, true]) {
          const result = await open('languages', language, nonce)
          const { page } = result
          const trigger = page.getByRole('button', { name: language === 'ru' ? 'Язык интерфейса: Русский' : 'Language: English' })
          await expect(trigger).toHaveCSS('height', '44px')
          await audit(page)
          const menu = page.getByRole('menu')
          if (keyboard) {
            await trigger.press('Enter')
            await expect(menu.getByRole('menuitemradio').first()).toBeFocused()
            await page.keyboard.press('Escape')
            await expect(menu).toHaveCount(0)
            await expect(trigger).toBeFocused()
            await page.keyboard.press('ArrowDown')
            await expect(menu.getByRole('menuitemradio').first()).toBeFocused()
            await page.keyboard.press('ArrowDown')
            await expect(menu.getByRole('menuitemradio').nth(1)).toBeFocused()
          } else await trigger.click()
          await expect(menu.getByRole('menuitemradio', { checked: true })).toHaveText(language === 'ru' ? 'Русский' : 'English')
          await audit(page)
          const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
          if (evidence && !nonce && keyboard) {
            await page.screenshot({ path: join(evidence, `language-${version}-${mode}-${language}.png`) })
          }
          const german = menu.getByRole('menuitemradio', { name: 'DE' })
          if (keyboard) {
            await page.keyboard.press('End')
            await expect(german).toBeFocused()
            await page.keyboard.press('Enter')
          } else await german.click()
          await expect(menu).toHaveCount(0)
          await expect(page.getByRole('button', { name: /: DE$/ })).toHaveText('DE')
          await expect(page.getByRole('button', { name: /: DE$/ })).toBeFocused()
          await audit(page)
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
          await assertClean(result)
          await page.close()
        }
      }
    }

    const result = await open('copy', 'en', true)
    const { page } = result
    const trigger = page.getByRole('button', { name: 'Open details' })
    await trigger.press('Enter')
    const drawer = page.getByRole('dialog', { name: 'Copy details' })
    await expect(drawer.getByRole('button', { name: 'Continue' })).toBeFocused()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await audit(page)
    await page.keyboard.press('Shift+Tab')
    await expect(drawer.locator('span[tabindex="0"]').filter({ has: page.getByRole('button', { name: 'Copy identifier' }) })).toBeFocused()
    await expect(page.getByRole('tooltip')).toHaveText('Copy identifier')
    await audit(page)
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await assertClean(result)
    console.log(`React ${version} ${mode} ${width} onboarding (6), language (8) and disabled copy focus (1): PASS (axe, CSP, console)`)
  } finally { await context.close() }
}
