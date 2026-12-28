import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium, expect } from '@playwright/test'

const storybook = process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006'
const story = '/iframe.html?id=operations-queue-controls--overlay-portals&viewMode=story'
const require = createRequire(import.meta.resolve('vitest-axe'))
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH })

async function measure(locator) {
  await expect(locator).toBeVisible()
  await locator.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)))
  const ratio = await locator.evaluate(element => new Promise(resolve => {
    const observer = new IntersectionObserver(([entry]) => {
      observer.disconnect()
      resolve(entry.intersectionRatio)
    }, { threshold: 1 })
    observer.observe(element)
  }))
  assert.equal(ratio, 1)
  return locator.boundingBox()
}

async function audit(page) {
  const failures = await page.evaluate(async () => {
    const { violations } = await globalThis.axe.run({ runOnly: { type: 'rule', values: ['region', 'target-size'] } })
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))
  })
  assert.deepEqual(failures, [])
}

try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch })
    await page.goto(storybook + story)
    const main = page.getByRole('main', { name: 'Overlay examples' })
    await main.evaluate(element => { element.style.transform = 'translateZ(0)' })
    await page.evaluate(axe)

    const hint = page.getByRole('button', { name: 'Timestamp' })
    await hint.focus()
    const anchor = await hint.boundingBox()
    const tooltip = await measure(page.getByRole('tooltip'))
    assert(Math.abs(anchor.y - tooltip.y - tooltip.height - 8) <= 0.1)
    assert(Math.abs(anchor.x + anchor.width / 2 - tooltip.x - tooltip.width / 2) <= 0.1)
    await audit(page)
    await page.keyboard.press('Escape')

    const trigger = page.getByRole('button', { name: 'Open options' })
    await trigger.click()
    const triggerBox = await trigger.boundingBox()
    const menu = await measure(page.getByRole('menu'))
    assert(Math.abs(menu.y - triggerBox.y - triggerBox.height - 6) <= 0.1)
    assert(Math.abs(menu.x - triggerBox.x) <= 0.1)

    const item = page.getByRole('menuitem', { name: 'Alternate' })
    const { x, y, width, height } = await measure(item)
    const point = [x + width / 2, y + height / 2]
    assert(await item.evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), point))
    await audit(page)
    if (touch) await page.touchscreen.tap(...point)
    else await page.mouse.click(...point)
    await expect(page.getByRole('status')).toHaveText('Alternate selected')
    console.log(`PASS ${viewport.width}×${viewport.height}: late transform, geometry, hit test, region and target-size`)
    await page.close()
  }
} finally {
  await browser.close()
}
