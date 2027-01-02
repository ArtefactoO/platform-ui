import assert from 'node:assert/strict'
import { join } from 'node:path'

async function verifyFocus(control) {
  const result = await control.evaluate(element => {
    const { top, bottom, left, right } = element.getBoundingClientRect()
    const clips = []
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (!/^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)) continue
      const bounds = parent.getBoundingClientRect()
      const start = bounds.top + parent.clientTop
      const inlineStart = bounds.left + parent.clientLeft
      const header = element.closest('table')?.tHead
      const stickyEdge = header && parent.contains(header) ? header.getBoundingClientRect().bottom : start
      clips.push({
        top: Math.max(start, stickyEdge),
        bottom: start + parent.clientHeight,
        left: inlineStart,
        right: inlineStart + parent.clientWidth,
      })
    }
    return { focused: element === document.activeElement, top, bottom, left, right, clips }
  })
  assert(result.focused, JSON.stringify(result))
  assert(result.clips.length > 0, JSON.stringify(result))
  for (const clip of result.clips) {
    assert(result.top >= clip.top && result.bottom <= clip.bottom &&
      result.left >= clip.left && result.right <= clip.right, JSON.stringify(result))
  }
}

async function placeInQueue(button) {
  await button.evaluate(element => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
    element.focus({ preventScroll: true })
  })
}

async function checkTallPanel(page, origin, reducedMotion, screenshots) {
  await page.goto(origin + '/?operations-focus-check=tall')
  const scope = page.locator('[data-operation-scope]')
  const panel = page.getByRole('region', { name: 'Выполнение' })
  const heading = panel.locator('[data-slot="active-operations-heading"]')
  const operations = panel.locator('[data-operation-id]')
  const missing = page.locator('[data-missing-focus]')
  const returned = page.locator('[data-returned-operation]')
  await panel.waitFor()
  assert.equal(await operations.count(), 20)
  assert(await panel.evaluate(element => {
    const scope = element.closest('[data-operation-scope]')
    return scope.clientHeight === 240 && element.offsetHeight > scope.clientHeight &&
      getComputedStyle(element.querySelector('ul').parentElement).overflowY === 'visible'
  }))
  await scope.evaluate(element => { element.style.scrollBehavior = 'auto' })
  await page.getByRole('button', { name: 'Фоновое обновление' }).focus()
  for (let index = 0; index < 13; index++) await page.keyboard.press('Tab')
  await verifyFocus(page.getByRole('button', { name: 'Вернуть id12', exact: true }))

  await scope.evaluate(element => { element.style.scrollBehavior = 'smooth' })
  await page.keyboard.press('Delete')
  await verifyFocus(heading)
  assert.match(await heading.innerText(), /Выполнение/)
  assert.equal(await operations.count(), 19)
  assert.equal(await missing.textContent(), 'id12')
  await page.keyboard.press('Enter')
  assert.equal(await returned.textContent(), '0')
  await verifyFocus(heading)
  assert(await heading.evaluate(element => {
    const style = getComputedStyle(element)
    return element.matches(':focus-visible') && style.outlineStyle === 'solid' &&
      style.outlineWidth === '2px' && style.outlineOffset === '-2px'
  }))

  const options = { animations: 'disabled' }
  const prefix = 'tall-panel-' + reducedMotion
  const focused = await scope.screenshot({ ...options, path: join(screenshots, prefix + '-focused.png') })
  await heading.evaluate(element => element.blur())
  const blurred = await scope.screenshot({ ...options, path: join(screenshots, prefix + '-blurred.png') })
  assert(!focused.equals(blurred), 'The focus indicator must change the rendered pixels')

  await heading.focus()
  await page.keyboard.press('Tab')
  await verifyFocus(page.getByRole('button', { name: 'Вернуть id0', exact: true }))
  assert.equal(await missing.textContent(), 'id12')
  console.log('Видимый фокус заголовка высокой панели: ' + reducedMotion)
}

export async function checkOperationsFocus(browser, origin, screenshots) {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ viewport: { width: 720, height: 800 }, reducedMotion })
    page.setDefaultTimeout(5000)
    try {
      await page.goto(origin + '/?operations-focus-check')
      const scope = page.locator('[data-operation-scope]')
      const queued = page.getByRole('button', { name: 'Запустить q12', exact: true })
      const active = page.getByRole('button', { name: 'Вернуть q12', exact: true })
      const heading = page.getByRole('region', { name: 'Выполнение' }).locator('[data-slot="active-operations-heading"]')
      await queued.waitFor()
      assert.equal(await scope.locator('tbody tr[data-operation-id]').count(), 35)

      await placeInQueue(queued)
      await verifyFocus(queued)
      await page.keyboard.press('Enter')
      await verifyFocus(active)
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('[data-returned-operation]').textContent(), '1')
      await verifyFocus(queued)
      await page.keyboard.press('Enter')
      await verifyFocus(active)

      // Restore the queue button when it would otherwise sit under the sticky heading.
      await scope.evaluate(element => {
        const row = element.querySelector('[data-operation-id="q13"]')
        const top = element.getBoundingClientRect().top
        element.scrollBy({ top: row.getBoundingClientRect().top - top - 12, behavior: 'instant' })
      })
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('[data-returned-operation]').textContent(), '2')
      await verifyFocus(queued)

      await page.keyboard.press('Enter')
      await verifyFocus(active)
      await page.keyboard.press('Delete')
      await verifyFocus(heading)
      assert.equal(await page.locator('[data-missing-focus]').textContent(), 'q12')
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('[data-returned-operation]').textContent(), '2')
      assert.equal(await page.locator('[data-missing-focus]').textContent(), 'q12')

      const background = page.getByRole('button', { name: 'Фоновое обновление' })
      await background.focus()
      const anchor = page.locator('[data-operation-id="q16"]')
      await anchor.evaluate(row => row.scrollIntoView({ block: 'center', behavior: 'instant' }))
      // Isolate library anchor restoration from the browser's own scroll anchoring.
      await scope.evaluate(element => {
        element.style.overflowAnchor = 'none'
        element.style.scrollBehavior = 'auto'
      })
      const position = () => anchor.evaluate(row => ({
        top: row.getBoundingClientRect().top,
        scroll: row.closest('[data-operation-scope]').scrollTop,
      }))
      const initial = await position()
      await page.keyboard.press('Enter')
      const updated = await position()
      assert.equal(updated.top, initial.top)
      assert.equal(updated.scroll, initial.scroll - 60)
      assert(await background.evaluate(element => element === document.activeElement))
      await page.keyboard.press('Enter')
      assert.deepEqual(await position(), initial)

      console.log('Фокус прокрученной очереди, заголовок и якорь: ' + reducedMotion)
      await checkTallPanel(page, origin, reducedMotion, screenshots)
    } finally {
      await page.close()
    }
  }
}
