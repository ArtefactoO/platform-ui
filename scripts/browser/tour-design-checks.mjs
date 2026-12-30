import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

export async function checkTourDesign({ browser, newPage, audit, assertClean, version, mode, width, palette }) {
  const reduced = width === 390
  const context = await browser.newContext({ reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: reduced })
  try {
    const run = await newPage(context, { width, mode, tourDesign: palette, nonce: true })
    const { page } = run
    const setup = page.getByRole('dialog', { name: 'Настройте интерфейс' })
    const tour = page.locator('[data-slot=onboarding-tour]')
    const scrim = page.locator('[data-slot=onboarding-tour-scrim]')
    const setupScrim = page.locator('[data-slot=dialog-overlay]')
    const ring = page.locator('[data-slot=onboarding-tour-ring]')
    const cutout = page.locator('mask [data-tour-inset]')
    const halo = page.locator('[data-slot=onboarding-tour-halo]')
    const arrow = page.locator('[data-slot=onboarding-tour-arrow]')
    const target = page.locator('[data-tour=find] input')
    const color = mode === 'dark' ? 'rgba(8, 10, 14, 0.64)' : 'rgba(15, 20, 28, 0.5)'
    await expect(page.locator('html')).toHaveAttribute('data-palette', palette)
    if (palette === 'graphite' && width === 1440) {
      await setup.getByRole('radio', { name: 'Высокий' }).click()
      await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
    }
    await expect(setupScrim).toHaveCSS('background-color', color)
    await expect(setupScrim).toHaveCSS('backdrop-filter', 'none')
    await expect(setupScrim).toHaveCSS('opacity', '1')
    await audit(page)

    await page.evaluate(() => {
      window.tourScrimFrames = []
      const measure = () => {
        const scrims = [...document.querySelectorAll('.ui-onboarding-scrim, [data-slot=onboarding-tour-scrim]')]
        window.tourScrimFrames.push(scrims.filter(scrim => {
          const style = getComputedStyle(scrim)
          return style.visibility === 'visible' && Number(style.opacity) > 0
        }).length)
        if (!document.querySelector('[data-tour-positioned]')) requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
    })
    await setup.getByRole('button', { name: 'Продолжить' }).click()
    await expect(tour.getByText('Шаг 1 из 3')).toBeVisible()
    await expect(scrim).toHaveCSS('fill', color)
    assert((await page.evaluate(() => window.tourScrimFrames)).every(count => count === 1), 'Scrims must not overlap or leave a gap')
    await expect(arrow).toBeVisible()
    await expect(tour).toHaveAttribute('data-placement', 'bottom')
    await expect(tour).not.toHaveAttribute('data-tour-moving', '')
    assert.match(await scrim.getAttribute('mask'), /url\(#.+-mask\)/)
    assert.match(await ring.getAttribute('filter'), /url\(#.+-glow\)/)
    await expect(ring).toHaveAttribute('stroke-width', '2')
    await expect(cutout).toHaveAttribute('rx', /^(?:[89]|1[0-4])(?:\.\d+)?$/)
    if (reduced) await expect(halo).toHaveCSS('opacity', '0.24')
    else await expect(halo).toHaveCSS('animation-name', 'ui-tour-halo')

    const alignment = await target.evaluate(element => {
      const field = element.getBoundingClientRect()
      const cutout = document.querySelector('mask [data-tour-inset]')
      const card = document.querySelector('[data-slot=onboarding-tour]').getBoundingClientRect()
      const arrow = document.querySelector('[data-slot=onboarding-tour-arrow]').getBoundingClientRect()
      const x = Number(cutout.getAttribute('x'))
      const y = Number(cutout.getAttribute('y'))
      const height = Number(cutout.getAttribute('height'))
      const pointerX = arrow.x + arrow.width / 2
      return {
        gap: card.y - (y + height),
        clamped: Math.abs(x - Math.max(0, field.x - 7)) < 1 && Math.abs(y - Math.max(0, field.y - 7)) < 1,
        pointsAtField: Math.abs(pointerX - (field.x + field.width / 2)) < 2,
      }
    })
    assert.deepEqual(alignment, { gap: 16, clamped: true, pointsAtField: true })
    await audit(page)

    await page.evaluate(() => {
      window.tourTransitionProperties = []
      document.addEventListener('transitionrun', event => {
        if (event.target.matches('[data-slot=onboarding-tour], [data-slot=onboarding-tour-ring]')) {
          window.tourTransitionProperties.push(event.propertyName)
        }
      })
    })
    await tour.getByRole('button', { name: 'Далее' }).click()
    await expect(tour.getByText('Шаг 2 из 3')).toBeVisible()
    if (!reduced) {
      await expect.poll(() => page.evaluate(() => window.tourTransitionProperties.includes('x') &&
        window.tourTransitionProperties.includes('left'))).toBe(true)
    } else await expect(tour).toHaveCSS('transition-duration', '0s')
    const back = tour.getByRole('button', { name: 'Назад' })
    const next = tour.getByRole('button', { name: 'Далее' })
    await expect(back).toHaveClass(/border-control/)
    await expect(next).toHaveClass(/bg-accent/)
    if (reduced) {
      assert((await back.boundingBox()).height >= 44)
      assert((await next.boundingBox()).height >= 44)
    }
    await expect(tour.locator('[data-slot=onboarding-tour-progress] > span')).toHaveCount(3)
    await audit(page)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)

    const screenshot = {
      'dark-copper-1440': 'onboarding-dark-copper-1440.png',
      'dark-graphite-390': 'onboarding-dark-graphite-390.png',
      'light-copper-1440': 'onboarding-light-copper-1440.png',
    }[`${mode}-${palette}-${width}`]
    const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
    if (version === '19' && evidence && screenshot) {
      await page.mouse.move(width - 1, 899)
      await page.screenshot({ path: join(evidence, screenshot) })
    }

    await back.click()
    await expect(tour.getByText('Шаг 1 из 3')).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(tour.getByText('Шаг 2 из 3')).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(tour.getByText('Шаг 3 из 3')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tour).toHaveCount(0)
    await assertClean(run)
    console.log(`Tour design: React ${version}, ${mode}, ${palette}, ${width}px, CSP and axe-core OK`)
  } finally {
    await context.close()
  }
}

export async function checkTourHandoff({ browser, newPage, audit, assertClean, version, mode, width }) {
  const reduced = width === 390
  for (const scenario of ['page', 'unavailable', 'cancel', reduced ? 'drawer' : 'dialog']) {
    const context = await browser.newContext({ reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: reduced })
    try {
      const run = await newPage(context, { width, mode, tourDesign: 'copper', tourHandoff: scenario, nonce: true })
      const { page } = run
      const setup = page.getByRole('dialog', { name: 'Настройте интерфейс' })
      const proceed = setup.getByRole('button', { name: 'Продолжить' })
      await expect(page.locator('[data-slot=dialog-overlay]')).toHaveCSS('opacity', '1')
      const box = await proceed.boundingBox()
      assert(box)
      const point = [box.x + box.width / 2, box.y + box.height / 2]
      await page.locator('[data-handoff-probe=pointer]').evaluate((element, [x, y]) => {
        Object.assign(element.style, {
          position: 'fixed', left: `${x - 30}px`, top: `${y - 30}px`, width: '60px', height: '60px', zIndex: '1',
        })
      }, point)
      const activateAtPoint = () => reduced ? page.touchscreen.tap(...point) : page.mouse.click(...point)
      const scrim = page.locator('[data-slot=onboarding-tour-scrim]')
      const preparing = page.locator('[data-slot=onboarding-tour-preparing]')
      const count = page.locator('[data-handoff-count]')
      if (scenario === 'cancel') await proceed.press('Enter')
      else if (reduced) await proceed.tap()
      else await proceed.click()
      await expect(count).toHaveAttribute('data-preparing', 'true')
      await expect(setup).toHaveCount(0)
      await expect(scrim).toBeVisible()
      await expect(preparing).toBeFocused()
      await expect(preparing).toHaveAttribute('aria-busy', 'true')
      await expect(page.getByRole('button', { name: 'Действие клавиатурой' })).toHaveCount(0)
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.ui-onboarding-scrim, [data-slot=onboarding-tour-scrim]')]
        .filter(scrim => getComputedStyle(scrim).visibility === 'visible' && Number(getComputedStyle(scrim).opacity) > 0).length), 1)
      await activateAtPoint()
      for (let n = 0; n < 3; n++) await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await expect(count).toHaveText('0')
      await expect(preparing).toBeFocused()
      await audit(page)

      if (scenario === 'cancel') {
        await page.keyboard.press('Escape')
        await expect(scrim).toHaveCount(0)
      }
      await page.evaluate(() => window.dispatchEvent(new Event('tour-handoff-release')))
      if (scenario !== 'cancel' && scenario !== 'unavailable') {
        const tour = page.getByRole('dialog', { name: 'Найдите нужную задачу' })
        await expect(tour.getByRole('heading')).toBeFocused()
        await expect(tour).not.toHaveAttribute('data-tour-moving', '')
        await expect(tour).toHaveAttribute('data-tour-positioned', '')
        if (scenario !== 'page') {
          assert.equal(await tour.evaluate(element => element.closest('[data-slot=drawer-content], [data-slot=dialog-content]') !== null), true)
        }
        await audit(page)
        await page.keyboard.press('Escape')
        if (scenario !== 'page') {
          await expect(scrim).toHaveCount(0)
          await page.keyboard.press('Escape')
          await expect(page.locator('[data-handoff-target]')).toHaveCount(0)
        }
      }

      await expect(scrim).toHaveCount(0)
      await expect(preparing).toHaveCount(0)
      await expect(page.locator('[data-handoff-probe=pointer]')).toHaveCSS('pointer-events', 'auto')
      await activateAtPoint()
      await expect(count).toHaveText('1')
      await page.getByRole('button', { name: 'Действие клавиатурой' }).press('Enter')
      await expect(count).toHaveText('2')
      await assertClean(run)
      console.log(`Tour handoff: React ${version}, ${reduced ? 'reduced' : 'full'}, ${scenario} OK`)
    } finally {
      await context.close()
    }
  }
}
