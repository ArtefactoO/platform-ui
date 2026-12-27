import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const storybook = process.env.STORYBOOK_URL ?? 'http://127.0.0.1:6006'
const story = '/iframe.html?id=feedback-toast--overflow-details&viewMode=story&globals=mode:dark'
const viewport = { width: 390, height: 844 }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH })

async function tabTo(page, control) {
  for (let index = 0; index < 12; index += 1) {
    if (await control.evaluate(node => node === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  await expect(control).toBeFocused()
}

async function assertHittable(control) {
  await expect(control).toBeInViewport({ ratio: 1 })
  await expect.poll(() => control.evaluate(node => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return node.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  })).toBe(true)
}

async function swipe(page, scroller, distance) {
  const session = await page.context().newCDPSession(page)
  try {
    const { x, y, width, height } = await scroller.boundingBox()
    await session.send('Input.synthesizeScrollGesture', {
      x: Math.round(x + width / 2),
      y: Math.round(y + height / 2),
      yDistance: distance,
      speed: 5000,
      preventFling: true,
      gestureSourceType: 'touch',
    })
  } finally {
    await session.detach()
  }
}

async function checkOverflow(position, touch) {
  const page = await browser.newPage({ viewport, hasTouch: touch, reducedMotion: 'reduce' })
  try {
    await page.goto(storybook + story)
    const activate = async control => {
      if (touch) await control.tap()
      else {
        await tabTo(page, control)
        await page.keyboard.press('Enter')
      }
    }

    if (position === 'bottom-right') await activate(page.getByRole('button', { name: 'Над плашкой' }))
    const trigger = page.getByRole('button', { name: 'Показать уведомления' })
    await activate(trigger)
    const stack = page.getByRole('region', { name: 'Уведомления' })
    await expect(stack).toHaveAttribute('data-position', position)
    const operation = stack.getByRole('status').filter({ hasText: 'Обновление подключений' })
    const neighbor = stack.getByRole('status').filter({ hasText: 'Черновик' })
    await activate(operation.getByRole('button', { name: 'Показать ошибки' }))
    const scroller = operation.getByRole('group', { name: 'Детали уведомления' })
    const first = scroller.getByText('Запись 1. Проверьте права на изменение.', { exact: true })
    const last = scroller.getByText('Запись 100. Проверьте права на изменение.', { exact: true })
    const collapse = operation.getByRole('button', { name: 'Свернуть' })
    const close = operation.getByRole('button', { name: 'Закрыть уведомление' })

    await expect(scroller.getByRole('listitem')).toHaveCount(100)
    await expect(first).toBeInViewport({ ratio: 1 })
    await expect(last).not.toBeInViewport()
    await expect(neighbor).toBeInViewport({ ratio: 1 })
    await assertHittable(collapse)
    await assertHittable(close)
    const title = await operation.getByText('Обновление подключений', { exact: true }).boundingBox()
    assert.ok(Math.abs((await close.boundingBox()).y - title.y) <= 5, 'Close button is aligned with the title')

    const action = await collapse.boundingBox()
    if (touch) assert.ok(action.width >= 44 && action.height >= 44, 'Touch target is at least 44×44')
    assert.ok((await collapse.locator(':scope > span').boundingBox()).height < 32, 'Button surface remains compact')

    if (position === 'bottom-right') {
      const save = await page.getByRole('button', { name: 'Сохранить', exact: true }).boundingBox()
      const card = await operation.boundingBox()
      assert.ok(card.y + card.height < save.y, 'Stack is above SaveBar')
    }

    if (touch) {
      await swipe(page, scroller, -4000)
    } else {
      await page.keyboard.press('Tab')
      await expect(scroller).toBeFocused()
      await page.keyboard.press('End')
    }
    await expect(last).toBeInViewport({ ratio: 1 })
    await expect(first).not.toBeInViewport()
    await assertHittable(collapse)
    await assertHittable(close)
    if (position === 'bottom-right' && touch && process.env.TOAST_SCREENSHOTS_DIR) {
      await page.screenshot({ path: join(process.env.TOAST_SCREENSHOTS_DIR, 'bulk-overflow-dark-mobile.png') })
    }

    if (touch) await swipe(page, scroller, 4000)
    else await page.keyboard.press('Home')
    await expect(first).toBeInViewport({ ratio: 1 })
    await activate(collapse)
    await expect(scroller).toHaveCount(0)
    await activate(close)
    await expect(operation).toHaveCount(0)
    await expect(neighbor).toBeInViewport({ ratio: 1 })
    assert.equal(await page.evaluate(() => window.scrollY), 0)
    console.log(`PASS ${position}, ${touch ? 'touch' : 'keyboard'}, 100 errors and a neighboring toast`)
  } finally {
    await page.close()
  }
}

try {
  for (const position of ['top-right', 'bottom-right']) {
    await checkOverflow(position, false)
    await checkOverflow(position, true)
  }
} finally {
  await browser.close()
}
