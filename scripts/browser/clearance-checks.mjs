import { join } from 'node:path'
import { expect } from '@playwright/test'

const barSlot = '[data-slot="save-bar"]'
const diffSlot = '[data-slot="save-bar-diff"]'
const heightVar = '--ui-save-bar-height'
const clearanceVar = '--ui-save-bar-clearance'

async function clickLastInput(page, surface, overlay, minGap, focusOutset = 0) {
  const input = page.getByRole('textbox', { name: 'Last input' })
  await expect.poll(() => input.evaluate((field, { surface, overlay, minGap, focusOutset }) => {
    const body = surface === 'shell' ? document.documentElement : field.closest(`[data-slot="${surface}-body"]`)
    body.scrollTop = body.scrollHeight
    const rect = field.getBoundingClientRect()
    const bodyRect = body.getBoundingClientRect()
    const overlayRect = document.querySelector(overlay).getBoundingClientRect()
    const x = (rect.left + rect.right) / 2
    const y = (rect.top + rect.bottom) / 2
    return {
      end: Math.abs(body.scrollHeight - body.clientHeight - body.scrollTop) <= 1,
      top: rect.top - focusOutset >= Math.max(0, bodyRect.top),
      bottom: rect.bottom + focusOutset <= Math.min(innerHeight, bodyRect.bottom),
      gap: Math.round(overlayRect.top - rect.bottom) >= minGap,
      hit: document.elementFromPoint(x, y) === field,
    }
  }, { surface, overlay, minGap, focusOutset })).toEqual({ end: true, top: true, bottom: true, gap: true, hit: true })
  const clicks = page.getByLabel('Last input clicks')
  const count = Number(await clicks.textContent())
  const box = await input.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(clicks).toHaveText(String(count + 1))
  await expect(input).toBeFocused()
  if (focusOutset) await expect(input.locator(':scope:focus-visible')).toHaveCount(1)
}

export async function checkSaveBarClearance({ browser, newPage, assertClean, version, mode, width }) {
  const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
  for (const scenario of ['shell', 'drawer', 'dialog', 'tall', 'both']) {
    const context = await browser.newContext({ reducedMotion: scenario === 'both' ? 'no-preference' : 'reduce' })
    try {
      const run = await newPage(context, { width, mode, final: scenario, nonce: true })
      const { page } = run
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 })
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
      if (scenario !== 'shell') await page.getByRole('button', { name: 'Open form' }).click()
      const bars = page.locator(barSlot)
      const html = page.locator('html')
      const shell = page.locator('[data-slot="app-shell"]')
      const property = (target, variable) => target.evaluate((element, key) => element.style.getPropertyValue(key), variable)
      const rootHeight = () => property(html, heightVar)
      if (scenario === 'both') {
        await expect(bars).toHaveCount(2)
        await expect.poll(rootHeight).toMatch(/^[1-9]\d*px$/)
        await expect.poll(() => property(shell, clearanceVar)).toContain('calc(')
        await page.getByRole('button', { name: 'Close both bars' }).click()
        await expect(bars).toHaveCount(0)
        await expect(page.getByRole('dialog')).toBeVisible()
        expect(await rootHeight()).toBe('')
        expect(await property(html, clearanceVar)).toBe('')
        expect(await property(shell, clearanceVar)).toBe('')
      } else if (scenario === 'tall') {
        const body = page.locator('[data-slot="dialog-body"]')
        const diff = page.locator(diffSlot)
        const toggle = bars.locator('button[aria-expanded]')
        const bodyGeometry = () => body.evaluate(element => {
          const style = getComputedStyle(element)
          return [style.paddingBlockEnd, style.scrollPaddingBlockEnd, element.clientHeight, element.getBoundingClientRect().bottom]
        })
        for (const height of [260, 276]) {
          if (height === 276) await page.getByRole('button', { name: 'Resize save bar' }).click()
          await expect(bars).toHaveCSS('height', `${height}px`)
          await expect.poll(rootHeight).toBe(`${height}px`)
          await expect(body).toHaveCSS('padding-bottom', '16px')
          await clickLastInput(page, 'dialog', barSlot, 16, 4)
          const collapsed = await bodyGeometry()
          await toggle.click()
          await expect(toggle).toHaveAttribute('aria-expanded', 'true')
          await diff.getByRole('button', { name: 'Resize comparison' }).click()
          await clickLastInput(page, 'dialog', diffSlot, 16, 4)
          const comparison = await diff.evaluate(element => ({
            height: element.clientHeight,
            scrollHeight: element.scrollHeight,
          }))
          if (width === 360) {
            expect(comparison.scrollHeight).toBeGreaterThan(comparison.height)
            await diff.evaluate(element => { element.scrollTop = element.scrollHeight })
            expect(await diff.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
            await diff.evaluate(element => { element.scrollTop = 0 })
          } else {
            await expect(diff).toHaveCSS('max-height', '384px')
            expect(comparison.scrollHeight).toBe(comparison.height)
          }
          if (evidence) await page.screenshot({ path: join(evidence, `tall-diff-${height}-${version}-${mode}-${width}.png`) })
          await toggle.click()
          await expect(toggle).toHaveAttribute('aria-expanded', 'false')
          await expect.poll(rootHeight).toBe(`${height}px`)
          await expect.poll(bodyGeometry).toEqual(collapsed)
          await clickLastInput(page, 'dialog', barSlot, 16, 4)
          console.log(`Tall Dialog: React ${version}, ${mode}, ${width}px, bar ${height}px, diff ${comparison.height}/${comparison.scrollHeight}px`)
        }
      } else {
        const toggle = bars.locator('button[aria-expanded]')
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')
        const collapsedHeight = await rootHeight()
        const collapsedOffset = await property(shell, clearanceVar)
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-expanded', 'true')
        if (width === 1440) await expect(page.locator(diffSlot)).toHaveCSS('max-height', '384px')
        await expect.poll(async () => parseFloat(await rootHeight())).toBeGreaterThan(parseFloat(collapsedHeight))
        await clickLastInput(page, scenario, diffSlot, 16)
        const expandedHeight = await rootHeight()
        await page.getByRole('button', { name: 'Resize comparison' }).click()
        await expect.poll(async () => parseFloat(await rootHeight())).toBeGreaterThan(parseFloat(expandedHeight))
        await clickLastInput(page, scenario, diffSlot, 16)
        if (evidence) await page.screenshot({ path: join(evidence, `diff-${scenario}-${version}-${mode}-${width}.png`) })
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')
        await expect.poll(rootHeight).toBe(collapsedHeight)
        expect(await property(shell, clearanceVar)).toBe(collapsedOffset)
        await clickLastInput(page, scenario, barSlot, 16)
        await bars.getByRole('button', { name: 'Save settings' }).click()
        await expect(bars).toHaveCount(0)
        expect(await rootHeight()).toBe('')
        expect(await property(shell, clearanceVar)).toBe('')
      }
      await assertClean(run)
      console.log(`React ${version} ${mode} ${width}×${width === 360 ? 800 : 900} SaveBar ${scenario}: PASS`)
    } finally {
      await context.close()
    }
  }
}
