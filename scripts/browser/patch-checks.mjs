import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

export async function checkPatch({ browser, newPage, audit, assertClean, version, mode, width, language }) {
  const context = await browser.newContext({ reducedMotion: 'no-preference' })
  try {
    const result = await newPage(context, { width, mode, regression: 'patch', controlsLanguage: language, nonce: true })
    const { page } = result
    const ru = language === 'ru'
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-react', new RegExp(`^${version}\\.`))
    await expect(html).toHaveAttribute('lang', language)
    await expect(html).toHaveAttribute('data-theme', mode)
    const target = page.locator('[data-patch-target]')
    const ring = page.locator('[data-slot="onboarding-tour-ring"]')
    const tour = page.locator('[data-slot="onboarding-tour"]')
    const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
    const deviations = []
    for (const [type, name] of [['drawer', ru ? 'Открыть панель' : 'Open drawer'], ['dialog', ru ? 'Открыть диалог' : 'Open dialog']]) {
      await page.evaluate(() => {
        const isSlide = event => event.propertyName === 'transform' && event.target.matches('.patch-slide')
        window.patchSlide = {}
        document.addEventListener('transitionrun', event => {
          if (isSlide(event)) window.patchSlide.start = event.target.querySelector('[data-patch-target]').getBoundingClientRect().left
        }, { signal: (window.patchMotion = new AbortController()).signal })
        document.addEventListener('transitionend', event => {
          if (isSlide(event)) {
            window.patchSlide.end = event.target.querySelector('[data-patch-target]').getBoundingClientRect().left
            window.patchMotion.abort()
          }
        }, { signal: window.patchMotion.signal })
      })
      const trigger = page.getByRole('button', { name, exact: true })
      await trigger.click()
      await expect(tour).toBeVisible()
      assert.equal(await page.evaluate(() => window.patchSlide.end), undefined, 'Tour must open during the slide')
      await page.waitForFunction(() => window.patchSlide.end !== undefined)
      const slide = await page.evaluate(() => window.patchSlide)
      assert(slide.start - slide.end > 10, JSON.stringify(slide))
      const deviation = await ring.evaluate(async outline => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const { left, top, right, bottom } = document.querySelector('[data-patch-target]').getBoundingClientRect()
        const actual = outline.getBoundingClientRect()
        const expected = [Math.max(0, left - 7), Math.max(0, top - 7),
          Math.min(document.documentElement.clientWidth, right + 7), Math.min(document.documentElement.clientHeight, bottom + 7)]
        return Math.max(...[actual.left, actual.top, actual.right, actual.bottom].map((edge, index) => Math.abs(edge - expected[index])))
      })
      assert(deviation < 1, `${type}: ${deviation} px`)
      deviations.push(deviation)
      await audit(page)
      if (evidence && type === 'drawer') await page.screenshot({ path: join(evidence, `drawer-${version}-${mode}-${language}-${width}.png`) })
      await page.keyboard.press('Escape')
      await expect(tour).toHaveCount(0)
      await expect(target).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(target).toHaveCount(0)
      await expect(trigger).toBeFocused()
    }

    const start = page.getByRole('button', { name: ru ? 'Запустить задачу' : 'Start task' })
    const finish = page.getByRole('button', { name: ru ? 'Завершить задачу' : 'Finish task' })
    const bellName = ru ? 'Уведомления' : 'Notifications'
    const unread = n => ru ? `${bellName}: непрочитанных ${n}` : `${bellName}: ${n} unread`
    const bell = page.getByRole('button', { name: /^Уведомления|^Notifications/ })
    const toast = page.getByRole('status').filter({ hasText: ru ? 'Задача выполняется' : 'Task running' })
    const close = toast.getByRole('button', { name: ru ? 'Закрыть уведомление' : 'Dismiss notification' })
    const feed = page.getByRole('dialog', { name: bellName })
    const details = feed.getByRole('button', { name: ru ? 'Подробности задачи' : 'Task details' })
    const clear = feed.getByRole('button', { name: ru ? 'Очистить уведомления' : 'Clear notifications' })
    const heading = feed.getByRole('heading', { name: bellName })
    const dismissFromApp = () => page.locator('[data-patch-finish]').evaluate(button => button.click())
    const focusDetails = async (hasNeighbor) => {
      await bell.focus()
      await page.keyboard.press('Enter')
      if (hasNeighbor) {
        await expect(clear).toBeFocused()
        await page.keyboard.press('Tab')
      }
      await expect(details).toBeFocused()
    }
    const closeFeed = async () => {
      await page.keyboard.press('Escape')
      await expect(feed).toHaveCount(0)
      await expect(bell).toBeFocused()
    }
    await start.press('Enter')
    await expect(bell).toHaveAccessibleName(unread(2))
    await close.click()
    await expect(toast).toHaveCount(0)
    await expect(bell).toHaveAccessibleName(unread(2))
    await bell.click()
    await expect(details).toBeVisible()
    await clear.click()
    await expect(details).toBeVisible()
    await expect(feed.getByRole('listitem')).toHaveCount(1)
    await audit(page)
    if (evidence) await page.screenshot({ path: join(evidence, `bell-${version}-${mode}-${language}-${width}.png`) })
    await closeFeed()
    await focusDetails(false)
    await dismissFromApp()
    await expect(details).toHaveCount(0)
    await expect(heading).toBeFocused()
    await expect(feed).toContainText(ru ? 'Уведомлений пока нет' : 'No notifications yet')
    await audit(page)
    await closeFeed()

    await start.press('Enter')
    await close.click()
    await expect(bell).toHaveAccessibleName(unread(2))
    await finish.press('Enter')
    await expect(bell).toHaveAccessibleName(unread(1))

    await start.press('Enter')
    await close.click()
    await focusDetails(true)
    await dismissFromApp()
    await expect(details).toHaveCount(0)
    await expect(feed.getByRole('listitem')).toHaveCount(1)
    await expect(heading).toBeFocused()
    assert(await heading.evaluate(element => element.matches(':focus-visible')))
    await page.keyboard.press('Tab')
    await expect(clear).toBeFocused()
    await audit(page)
    await closeFeed()

    await start.press('Enter')
    await close.click()
    await focusDetails(true)
    await page.getByRole('button', { name: ru ? 'Открыть диалог' : 'Open dialog', exact: true })
      .evaluate(button => button.click())
    await expect(tour).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tour).toHaveCount(0)
    await target.focus()
    await expect(target).toBeFocused()
    await dismissFromApp()
    await audit(page)
    await expect(target).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(target).toHaveCount(0)
    await bell.click()
    await expect(details).toHaveCount(0)
    await expect(feed.getByRole('listitem')).toHaveCount(1)
    await closeFeed()
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    await assertClean(result)
    console.log(`React ${version} ${mode} ${language} ${width}: Drawer ${deviations[0]} px, Dialog ${deviations[1]} px, NotificationBell PASS`)
  } finally { await context.close() }
}
