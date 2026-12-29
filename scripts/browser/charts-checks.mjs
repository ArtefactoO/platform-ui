import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function checkCharts({ browser, newPage, audit, assertClean, version, mode, width, language, nonce }) {
  const context = await browser.newContext()
  try {
    const run = await newPage(context, { width, mode, charts: language, nonce })
    const { page } = run
    const russian = language === 'ru'
    const hourly = page.getByRole('figure', { name: 'Hourly activity', exact: true })
    const daily = page.getByRole('figure', { name: 'Daily activity', exact: true })
    const curves = hourly.locator('.recharts-area-curve')
    await expect(curves).toHaveCount(2)
    await expect(daily.locator('.recharts-surface').first()).toHaveAttribute('height', '180')
    await expect(page.locator('[aria-hidden="true"] .recharts-area-curve')).toHaveCount(1)
    const trend = page.getByRole('img', { name: 'Trend' })
    const markers = trend.locator('circle')
    await expect(markers).toHaveCount(2)
    await expect(markers.first()).toBeVisible()
    await expect(markers.last()).toBeVisible()
    await expect(trend.locator('.recharts-area-curve')).toHaveAttribute('d', /^M[^LM]*ZM[^LM]*Z$/)
    await expect.poll(async () => (await curves.first().getAttribute('d'))?.match(/M/g)?.length).toBe(2)
    await expect(curves.last()).toHaveAttribute('stroke-dasharray', /^4 4/)
    await expect(hourly.locator('.recharts-bar-rectangle svg, .recharts-bar-rectangle path').last()).toHaveAttribute('stroke-dasharray', '4 4')

    const point = hourly.locator('.recharts-area-dots circle').last()
    await expect(point).toBeAttached()
    const { x, y, width: dotWidth, height: dotHeight } = await point.boundingBox()
    await page.mouse.move(x + dotWidth / 2, y + dotHeight / 2)
    const tooltip = hourly.locator('.ui-chart-tooltip')
    await expect(tooltip).toBeVisible()
    await expect(tooltip).toContainText('Collection notes')
    await expect(tooltip).toContainText(russian ? 'Идет сбор' : 'In progress')
    await expect(tooltip).toContainText(russian ? 'Нажмите, чтобы открыть детали' : 'Click to open details')
    const bounds = await tooltip.boundingBox()
    assert(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y >= 0 && bounds.y + bounds.height <= 900)
    await page.mouse.click(x + dotWidth / 2, y + dotHeight / 2)
    await expect(page.locator('[data-chart-selection]')).toHaveText('2026-11-01T14:00:00.000Z bucket')
    await hourly.getByText(russian ? 'Показать значения таблицей' : 'Show data table', { exact: true }).click()
    const table = hourly.getByRole('table')
    await expect(table.locator('th[scope="row"] time').first()).toHaveAttribute('datetime', '2026-11-01T09:00:00.000Z')
    await expect(table.locator('th[scope="col"]')).toHaveCount(4)
    await audit(page)
    await table.getByRole('button', { name: /^Completed.*11$/ }).press('Enter')
    await expect(page.locator('[data-chart-selection]')).toHaveText('2026-11-01T14:00:00.000Z jobs.total')

    await page.getByRole('button', { name: 'Switch timezone' }).click()
    await expect(page.getByText('UTC+5:30', { exact: true })).toBeVisible()
    await expect(table.locator('time').first()).toContainText('14:30')
    await hourly.locator('summary').click()
    const firstStop = hourly.locator('stop').first()
    const style = () => firstStop.evaluate(element => ({
      color: getComputedStyle(element).stopColor,
      opacity: getComputedStyle(element).stopOpacity,
    }))
    const before = await style()
    assert.equal(before.opacity, mode === 'light' ? '0.18' : '0.24')
    await page.getByRole('button', { name: 'Switch palette' }).click()
    assert.notEqual((await style()).color, before.color)
    await page.getByRole('button', { name: 'Switch theme' }).click()
    assert.equal((await style()).opacity, mode === 'light' ? '0.24' : '0.18')
    await page.getByRole('button', { name: 'Reduce motion' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
    await page.getByRole('button', { name: 'Recent hours' }).click()
    await expect(hourly.locator('.recharts-area-curve[stroke-dasharray="4 4"]')).toHaveCount(1)

    await audit(page)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
    if (width === 390 && language === 'en') {
      await page.emulateMedia({ forcedColors: 'active' })
      await expect.poll(() => page.locator('html').evaluate(root =>
        getComputedStyle(root).getPropertyValue('--ui-chart-1').trim(),
      )).toBe('Highlight')
      await expect.poll(() => page.locator('html').evaluate(root =>
        getComputedStyle(root).getPropertyValue('--ui-chart-axis').trim(),
      )).toBe('CanvasText')
    }
    await assertClean(run)
    console.log(`React ${version} ${mode} ${width} ${language} CSP ${nonce ? 'nonce' : 'self'} charts: PASS`)
  } finally {
    await context.close()
  }
}
