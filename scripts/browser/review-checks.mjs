import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

async function checkTable(page, audit) {
  const table = page.getByRole('region', { name: 'Grouped hosts' })
  const opened = page.getByLabel('Opened hosts')
  await table.getByRole('button', { name: /Fleet/ }).click()
  const a = table.getByRole('row', { name: /^AAA/ })
  const c = table.getByRole('row', { name: /^CCC/ })
  await expect(c).toHaveAttribute('tabindex', '-1')
  await table.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('j')
  await expect(a).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(opened).toHaveText('a')

  await table.focus()
  await page.keyboard.press('Tab')
  const sort = table.getByRole('button', { name: 'Host', exact: true })
  await expect(sort).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(table.getByRole('columnheader', { name: 'Host' })).toHaveAttribute('aria-sort', 'ascending')
  await expect(opened).toHaveText('a')

  await c.focus()
  await page.keyboard.press('Enter')
  await expect(opened).toHaveText('a c')
  await table.focus()
  await page.keyboard.press('k')
  await expect(a).toHaveAttribute('aria-selected', 'true')
  await c.focus()
  await page.keyboard.press('Space')
  await expect(opened).toHaveText('a c c')

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: value => { window.testClipboard = value; return Promise.resolve() } },
    })
  })
  const checkbox = c.getByRole('checkbox', { name: 'Select CCC' })
  const label = c.getByText('Select CCC', { exact: true })
  await label.click()
  await expect(checkbox).toBeChecked()
  await checkbox.click()
  await expect(checkbox).not.toBeChecked()
  await c.getByRole('button', { name: 'Copy CCC' }).click()
  await expect.poll(() => page.evaluate(() => window.testClipboard)).toBe('CCC')
  await c.getByRole('button', { name: 'Inspect CCC' }).click()
  await expect(opened).toHaveText('a c c')
  await c.getByRole('cell', { name: 'CCC', exact: true }).click()
  await expect(opened).toHaveText('a c c c')
  await page.mouse.move(0, 0)
  for (const name of ['Sticky hosts', 'Virtual hosts']) {
    const region = page.getByRole('region', { name })
    const state = await region.evaluate(async element => {
      element.scrollIntoView({ block: 'center' })
      const head = element.querySelector('thead')
      const top = head.getBoundingClientRect().top
      element.scrollTop = 320
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const [sortable, plain] = head.querySelectorAll('th')
      const measured = [sortable, plain, sortable.querySelector('button')].map(node => {
        const { textTransform, fontSize, fontWeight, letterSpacing, color } = getComputedStyle(node)
        return [textTransform, fontSize, fontWeight, letterSpacing, color]
      })
      const canvas = document.createElement('canvas').getContext('2d')
      const alpha = [head, ...head.querySelectorAll('th')].map(node => {
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = getComputedStyle(node).backgroundColor
        canvas.fillRect(0, 0, 1, 1)
        return canvas.getImageData(0, 0, 1, 1).data[3]
      })
      const box = sortable.getBoundingClientRect()
      const y = box.top + box.height / 2
      const x = box.left + box.width / 2
      const underlay = Array.from(element.querySelectorAll('tbody tr')).some(row => {
        const bounds = row.getBoundingClientRect()
        return bounds.top <= y && y < bounds.bottom
      })
      return {
        measured, alpha, underlay, fixed: head.getBoundingClientRect().top === top,
        hit: sortable.contains(document.elementFromPoint(x, y)), scrollTop: element.scrollTop,
      }
    })
    assert(state.scrollTop > 0 && state.fixed && state.hit && state.underlay, JSON.stringify(state))
    assert(state.alpha.every(value => value === 255))
    assert.equal(new Set(state.measured.map(value => JSON.stringify(value))).size, 1, JSON.stringify(state.measured))
    assert.deepEqual(state.measured[0].slice(0, 4), ['none', '12px', '500', 'normal'])
  }
  await audit(page)
}

async function checkRowFocus(page, audit) {
  for (const [navigationKey, actionKey] of [['ArrowDown', 'Enter'], ['j', 'Space']]) {
    await page.reload()
    const table = page.getByRole('region', { name: 'Grouped hosts' })
    const opened = page.getByLabel('Opened hosts')
    await table.getByRole('button', { name: /Fleet/ }).click()
    const a = table.getByRole('row', { name: /^AAA/ })
    const c = table.getByRole('row', { name: /^CCC/ })
    await c.getByRole('cell', { name: 'CCC', exact: true }).click()
    await expect(c).toBeFocused()
    await expect(opened).toHaveText('c')
    await page.keyboard.press(navigationKey)
    await expect(a).toBeFocused()
    await expect(a).toHaveAttribute('aria-selected', 'true')
    await expect(c).toHaveAttribute('aria-selected', 'false')
    await page.keyboard.press(actionKey)
    await expect(opened).toHaveText('c a')
  }

  const table = page.getByRole('region', { name: 'Grouped hosts' })
  const checkbox = table.getByRole('checkbox', { name: 'Select CCC' })
  await checkbox.focus()
  await page.keyboard.press('k')
  await expect(checkbox).toBeFocused()
  await table.focus()
  await page.keyboard.press('j')
  await expect(table).toBeFocused()
  await expect(table.getByRole('row', { name: /^AAA/ })).toHaveAttribute('aria-selected', 'true')
  await audit(page)
}

async function checkPopover(page, audit) {
  const event = page.getByLabel('List event')
  await page.keyboard.press('j')
  await expect(event).toHaveText('two')
  const trigger = page.getByRole('button', { name: 'Open options' })
  await trigger.click()
  const panel = page.getByRole('dialog', { name: 'Review options' })
  await expect(panel.getByText('Popover text')).toBeVisible()
  const button = panel.getByRole('button', { name: 'Inside action' })
  await expect(button).toBeFocused()
  for (const key of ['j', 'k', 'ArrowUp', 'ArrowDown', 'Enter']) await page.keyboard.press(key)
  for (const [key, code] of [['о', 'KeyJ'], ['л', 'KeyK']]) {
    await button.dispatchEvent('keydown', { key, code, bubbles: true })
  }
  await expect(event).toHaveText('two')
  await audit(page)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(event).toHaveText('two')
  await page.keyboard.press('j')
  await expect(event).toHaveText('three')
  await trigger.blur()
  await page.keyboard.press('Enter')
  await expect(event).toHaveText('open three')
  await page.keyboard.press('Escape')
  await expect(event).toHaveText('clear')
}

async function checkModal(page, audit) {
  const start = page.getByRole('button', { name: 'Start review tour' })
  const first = page.getByRole('dialog', { name: 'Page step' })
  const second = page.getByRole('dialog', { name: 'Dialog step' })
  const dialog = page.locator('[data-slot="dialog-content"]')
  async function enterDialogStep() {
    await expect(first.getByRole('heading')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(second.getByRole('heading')).toBeFocused()
    assert(await second.evaluate(node => node.closest('[data-slot="dialog-content"]') !== null &&
      !node.closest('[aria-hidden="true"]') && getComputedStyle(node).pointerEvents !== 'none'))
  }
  await start.click()
  await enterDialogStep()
  await audit(page)
  await page.keyboard.press('Tab')
  await expect(second.getByRole('button', { name: 'Назад' })).toBeFocused()
  await second.getByRole('button', { name: 'Назад' }).click()
  await expect(first).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await enterDialogStep()
  await page.keyboard.press('Escape')
  await expect(second).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Detail action' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Закрыть' }).click()
  for (const event of ['review-target-hide', 'review-modal-close']) {
    await start.click()
    await enterDialogStep()
    await page.evaluate(event => window.dispatchEvent(new Event(event)), event)
    await expect(second).toHaveCount(0)
    if (event === 'review-target-hide') await dialog.getByRole('button', { name: 'Закрыть' }).click()
    await expect(dialog).toHaveCount(0)
  }
  await expect(start).toBeFocused()
  await audit(page)
}

async function checkMeter(page, audit) {
  const clear = page.getByRole('button', { name: 'Сбросить выбор' })
  for (const key of ['Space', 'Enter', null]) {
    await page.getByRole('button', { name: key === 'Space' ? 'Zero selected value' : 'Zero all values' }).click()
    await expect(clear).toHaveAttribute('aria-pressed', 'true')
    if (key) await clear.press(key)
    else await clear.click()
    await expect(clear).toHaveCount(0)
  }
  await audit(page)
}

async function checkSetup(page, audit) {
  await page.getByRole('button', { name: /Часовой пояс/ }).click()
  await page.getByRole('combobox', { name: 'Поиск часового пояса' }).fill('Asia/Tashkent')
  await page.getByRole('option', { name: /Asia\/Tashkent/ }).click()
  await page.getByRole('radio', { name: /^EN/ }).click()
  const zone = page.getByRole('button', { name: /Asia\/Tashkent.*Time zone/ })
  await expect(zone).toBeVisible()
  await expect(page.getByLabel('Reported language')).toHaveText('en')
  await page.reload()
  await expect(page.getByRole('radio', { name: /^EN/ })).toBeChecked()
  await expect(zone).toBeVisible()
  await audit(page)
}

async function checkReasonEdit(page, audit) {
  const reason = page.getByRole('textbox', { name: 'Причина изменения' })
  const hide = page.getByRole('button', { name: '− Скрыть причину', exact: true })
  const show = page.getByRole('button', { name: '+ Причина', exact: true })
  await expect(reason).toHaveValue('Saved')
  await expect(hide).toHaveAttribute('aria-expanded', 'true')
  await reason.click()
  await page.keyboard.press('End')
  for (let index = 0; index < 5; index++) await page.keyboard.press('Backspace')
  await expect(reason).toBeFocused()
  await expect(reason).toHaveValue('')
  await page.keyboard.type('new')
  await expect(reason).toHaveValue('new')
  await expect(reason).toBeFocused()
  await audit(page)

  await hide.click()
  await expect(reason).toHaveCount(0)
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await show.press('Enter')
  await expect(reason).toHaveValue('new')
  await expect(reason).toBeFocused()

  await page.getByRole('button', { name: 'Start with an empty reason' }).click()
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expect(reason).toHaveCount(0)
  await page.getByRole('button', { name: 'Require a reason' }).click()
  await expect(reason).toHaveAttribute('aria-required', 'true')
  await expect(reason).toBeVisible()
  await expect(hide).toHaveCount(0)
  await expect(show).toHaveCount(0)
  await audit(page)
}

async function checkFirstFeed(page, audit) {
  const counts = page.getByLabel('History totals')
  for (const toggle of [false, true]) {
    for (const [action, expected] of [['Show and clear', '0:0'], ['Show and mark read', '1:0']]) {
      await page.reload()
      if (toggle) {
        await page.getByRole('button', { name: 'Disable history' }).click()
        await page.getByRole('button', { name: 'Enable history' }).click()
      }
      await expect(counts).toHaveText('0:0')
      await page.getByRole('button', { name: action }).click()
      await expect(counts).toHaveText(expected)
    }
  }
  await audit(page)
}

export async function checkReview({ browser, newPage, audit, assertClean, version, mode, width }) {
  for (const [review, check] of Object.entries({
    table: checkTable, rowFocus: checkRowFocus, popover: checkPopover, modal: checkModal, meter: checkMeter, setup: checkSetup,
    reasonEdit: checkReasonEdit, firstFeed: checkFirstFeed,
  })) {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    try {
      const result = await newPage(context, { width, mode, review: review === 'rowFocus' ? 'table' : review })
      await check(result.page, audit)
      await assertClean(result)
      const round = review === 'rowFocus' ? 'R2' : review === 'reasonEdit' || review === 'firstFeed' ? 'R3' : 'R1'
      console.log(`React ${version} ${mode} ${width} ${round} ${review}: PASS`)
    } finally { await context.close() }
  }
}
