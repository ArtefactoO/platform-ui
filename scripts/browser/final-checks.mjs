import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

async function verifyWarning(page, mode, width) {
  const warning = page.getByRole('button', { name: 'Restart service', exact: true })
  const values = await warning.evaluate(async (button, { mode, width }) => {
    const results = []
    const root = document.documentElement
    const canvas = document.createElement('canvas').getContext('2d')
    const pixel = (color, base) => {
      canvas.clearRect(0, 0, 1, 1)
      if (base) {
        canvas.fillStyle = base
        canvas.fillRect(0, 0, 1, 1)
      }
      canvas.fillStyle = color
      canvas.fillRect(0, 0, 1, 1)
      return Array.from(canvas.getImageData(0, 0, 1, 1).data).slice(0, 3)
    }
    const luma = rgb => rgb.map(value => value / 255)
      .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
      .reduce((sum, component, index) => sum + component * [.2126, .7152, .0722][index], 0)
    for (const palette of width === 390 ? ['signal', 'cobalt', 'orange', 'emerald', 'violet'] : ['signal']) {
      for (const contrast of ['soft', 'balanced', 'high']) {
        Object.assign(root.dataset, { theme: mode, palette, contrast })
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        await Promise.allSettled(button.getAnimations().map(animation => animation.finished))
        const style = getComputedStyle(button)
        const bg = luma(pixel(style.backgroundColor, getComputedStyle(root).getPropertyValue('--bg')))
        const fg = luma(pixel(style.color))
        results.push([palette, contrast, (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05)])
      }
    }
    delete root.dataset.palette
    delete root.dataset.contrast
    return results
  }, { mode, width })
  assert(values.every(([, , contrast]) => contrast >= 4.5), JSON.stringify(values))
  console.log(`Warning contrast ${mode} ${width}: ${JSON.stringify(values)}`)
}

async function verifyEditor(page, audit, screenshot) {
  const modal = page.getByRole('dialog', { name: 'Edit operations' })
  await page.getByRole('button', { name: 'Open editor' }).click()
  const help = modal.getByRole('button', { name: 'About pending changes' })
  await help.click()
  const popover = modal.getByRole('dialog', { name: 'About pending changes' })
  await expect(popover.getByRole('link', { name: 'Read details' })).toBeVisible()
  await audit(page)
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  await help.click()
  await modal.getByRole('button', { name: 'A second control' }).click()
  await expect(popover).toHaveCount(0)
  await expect(help).toBeFocused()

  const bar = modal.getByRole('complementary')
  async function outside() {
    await page.mouse.click(2, 2)
    await expect(bar).toHaveAttribute('data-nudging', '')
    await expect(modal).toBeVisible()
  }
  async function animatedNudge() {
    await outside()
    const result = await bar.evaluate(element => {
      const animations = element.getAnimations()
      const halo = animations.find(animation => animation.animationName === 'ui-savebar-highlight')
      const shift = animations.find(animation => animation.animationName === 'ui-savebar-nudge')
      if (!halo || !shift) return null
      const times = [halo.effect.getTiming().duration, shift.effect.getTiming().duration]
      halo.pause()
      shift.pause()
      halo.currentTime = 0
      shift.currentTime = times[1] * .18
      const style = getComputedStyle(element)
      const negative = new DOMMatrix(style.transform).m41
      const shadow = style.boxShadow
      const outline = style.outlineStyle
      shift.currentTime = times[1] * .39
      const positive = new DOMMatrix(getComputedStyle(element).transform).m41
      return { times, negative, positive, shadow, outline }
    })
    assert.deepEqual(result?.times, [520, 360])
    assert(Math.abs(result.negative + 4) < .1 && Math.abs(result.positive - 3.5) < .1, JSON.stringify(result))
    assert(!result.shadow.includes('inset') && result.shadow.includes('24px') && result.outline === 'none')
    await expect(bar).not.toHaveAttribute('data-nudging', '')
  }

  await outside()
  const reduced = await bar.evaluate(element => {
    const style = getComputedStyle(element)
    return { animation: style.animationName, shadow: style.boxShadow, outline: style.outlineStyle }
  })
  assert.equal(reduced.animation, 'none')
  assert(!reduced.shadow.includes('inset') && reduced.shadow.includes('24px') && reduced.outline === 'none')
  if (screenshot) await page.screenshot({ path: screenshot })
  await expect(bar).not.toHaveAttribute('data-nudging', '')

  await page.locator('html').evaluate(node => { node.dataset.motion = 'full' })
  await animatedNudge()
  await page.locator('html').evaluate(node => { delete node.dataset.motion })
  await bar.getByRole('button', { name: 'Save' }).click()
  await expect(modal).toHaveCount(0)

  await page.getByRole('button', { name: 'Open danger editor' }).click()
  const danger = await bar.evaluate(element => {
    const style = getComputedStyle(element)
    return { shadow: style.boxShadow, border: style.borderTopColor, backdropFilter: style.backdropFilter }
  })
  assert(!danger.shadow.includes('inset') && danger.backdropFilter === 'none')
  await expect(bar).toHaveAttribute('data-tone', 'danger')
  await audit(page)
  await bar.getByRole('button', { name: 'Save' }).click()
  await expect(modal).toHaveCount(0)
}

async function verifyTypedConfirmation(page, audit, screenshot) {
  await page.getByRole('button', { name: 'Open archive editor' }).click()
  const modal = page.getByRole('dialog', { name: 'Edit operations' })
  const bar = modal.getByRole('complementary', { name: 'Unsaved changes' })
  const input = bar.getByRole('textbox', { name: 'Type archive-17 to confirm' })
  const copy = bar.getByRole('button', { name: 'Copy confirmation text' })
  const toggle = bar.getByRole('button', { name: '+ Add reason', exact: true })
  const reason = bar.getByRole('textbox', { name: 'Reason for the change' })
  const save = bar.getByRole('button', { name: 'Save' })
  const match = bar.locator('[data-slot="save-bar-confirm-match"]')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(reason).toHaveCount(0)
  const panel = modal.locator('[data-slot=dialog-panel]')
  const body = modal.locator('[data-slot=dialog-body]')
  const initialHeight = await panel.evaluate(element => element.offsetHeight)
  await expect(save).toBeDisabled()
  await expect(input).toHaveAttribute('placeholder', '  archive-17  ')
  await copy.focus()
  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
  await expect(input).toHaveAttribute('autocomplete', 'off')
  await expect(input).toHaveAttribute('spellcheck', 'false')
  await expect(input).toHaveAttribute('data-1p-ignore', '')

  await input.fill('Archive-17')
  await expect(save).toBeDisabled()
  await expect(match).toHaveCount(0)
  await input.fill(' archive-17 ')
  await expect(save).toBeEnabled()
  await expect(match).toBeVisible()
  await expect(match).toHaveAttribute('aria-hidden', 'true')
  await expect(input).toHaveCSS('border-top-color', await input.evaluate(node => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--ok)'
    node.parentElement.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }))
  await input.press('Enter')
  await expect(modal).toBeVisible()

  await toggle.press('Enter')
  await expect(reason).toBeFocused()
  await expect(bar.getByRole('button', { name: '− Hide reason', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await reason.fill('Scheduled maintenance')
  await expect(body).toHaveCSS('padding-bottom', '16px')
  await expect.poll(async () => {
    const [frame, floatingBar] = await Promise.all([panel.boundingBox(), bar.boundingBox()])
    return floatingBar.y - (frame.y + frame.height)
  }).toBeGreaterThanOrEqual(11)
  assert.equal(await panel.evaluate(element => element.offsetHeight), initialHeight)
  await audit(page)
  if (screenshot) await page.screenshot({ path: screenshot })
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(bar.getByRole('button', { name: '− Hide reason', exact: true })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(reason).toHaveCount(0)
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(reason).toHaveValue('Scheduled maintenance')
  await save.click()
  await expect(modal).toHaveCount(0)
}

async function verifyFeedFocus(page, audit) {
  const send = page.getByRole('button', { name: 'Send notification' })
  const unread = page.getByRole('button', { name: 'Notifications: 1 unread' })
  const bell = page.getByRole('button', { name: 'Notifications', exact: true })
  const panel = page.getByRole('dialog', { name: 'Notifications' })
  const heading = panel.getByRole('heading', { name: 'Notifications' })
  const clear = panel.getByRole('button', { name: 'Clear notifications' })
  for (const key of ['Enter', 'Space']) {
    await send.click()
    await unread.press('Enter')
    await expect(clear).toBeFocused()
    await page.keyboard.press(key)
    await expect(heading).toBeFocused()
    await expect(heading).toHaveCSS('outline-width', '2px')
    await expect(panel.getByText('No notifications yet')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(heading).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bell).toBeFocused()

    await send.click()
    await unread.press('Enter')
    await expect(clear).toBeFocused()
    await page.keyboard.press('Tab')
    const undo = panel.getByRole('button', { name: 'Undo change' })
    await expect(undo).toBeFocused()
    await page.keyboard.press(key)
    await expect(undo).toHaveCount(0)
    await expect(heading).toBeFocused()
    await expect(heading).toHaveCSS('outline-width', '2px')
    await expect(page.getByLabel('Last action')).toHaveText('undo')
    await page.keyboard.press('Tab')
    await expect(clear).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bell).toBeFocused()
  }

  await page.getByRole('button', { name: 'Send dialog action' }).click()
  await unread.press('Enter')
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('button', { name: 'Review operation' })).toBeFocused()
  await page.keyboard.press('Enter')
  const details = page.getByRole('dialog', { name: 'Review operation' }).getByRole('button', { name: 'Review details' })
  await expect(details).toBeFocused()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(details).toBeFocused()
  await audit(page)
  await page.keyboard.press('Escape')
  await expect(details).toHaveCount(0)
}

export async function checkDialogSaveBar({ browser, newPage, audit, assertClean, version, mode, width }) {
  const context = await browser.newContext({ colorScheme: mode, reducedMotion: 'reduce' })
  try {
    const run = await newPage(context, { final: 'bottom-center', mode, width, nonce: true })
    const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
    const screenshot = evidence && join(evidence, `dialog-save-bar-${version}-${mode}-${width}.png`)
    await verifyTypedConfirmation(run.page, audit, screenshot)
    await assertClean(run)
    console.log(`Dialog and SaveBar: React ${version}, ${mode}, ${width}px, clearance and trimmed confirmation OK`)
  } finally {
    await context.close()
  }
}

export async function checkFinal({ browser, newPage, audit, assertClean, version, mode, width }) {
  const context = await browser.newContext({ reducedMotion: 'reduce', hasTouch: width < 500 })
  try {
    const result = await newPage(context, { width, mode, final: mode === 'dark' ? 'bottom-center' : 'bottom-right' })
    const { page } = result
    await expect(page.locator('html')).toHaveAttribute('data-react', new RegExp(`^${version}\\.`))
    const busy = page.getByRole('button', { name: 'Restart in progress' })
    await expect(busy).toBeDisabled()
    await expect(busy).toHaveAttribute('aria-busy', 'true')
    await expect(busy.locator('svg[aria-hidden="true"]')).toHaveCount(1)
    await verifyWarning(page, mode, width)
    await expect(page.getByText('12 / 15')).toBeVisible()
    await expect(page.getByText('GB')).toBeVisible()
    await expect(page.getByLabel('No current data')).toBeVisible()
    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' })
    await expect(breadcrumbs.locator('[aria-current="page"]')).toHaveText('Daily review')
    await breadcrumbs.getByRole('link', { name: 'Workspaces' }).click()
    await expect(page.getByLabel('Last action')).toHaveText('breadcrumb')
    const nav = page.locator('[data-slot="mobile-bottom-nav"]')
    if (width < 1024) {
      await expect(nav.getByRole('link', { name: 'Overview 4' })).toHaveAttribute('aria-description', '4 pending changes')
      await nav.getByRole('link', { name: 'Settings' }).click()
      await expect(nav.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')
      await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(0)
    } else {
      await expect(nav).toBeHidden()
      const group = page.getByRole('group', { name: 'Workspace' })
      await expect(group.getByRole('link', { name: 'Overview 4' })).toHaveAttribute('aria-description', '4 pending changes')
    }

    const beforeUnload = () => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
    assert.equal(await beforeUnload(), true)
    await page.getByRole('button', { name: 'Toggle leave warning' }).click()
    assert.equal(await beforeUnload(), false)

    await page.getByRole('button', { name: 'Send notification' }).click()
    const toast = page.locator('[data-slot="toast-viewport"]').getByRole('status').filter({ hasText: 'Changes saved' })
    const save = page.getByRole('complementary', { name: 'Unsaved changes' })
    if (width < 1024) {
      const navBox = await nav.boundingBox()
      const saveBox = await save.boundingBox()
      const toastBox = await toast.boundingBox()
      assert(navBox.y >= saveBox.y + saveBox.height - .5)
      assert(saveBox.y >= toastBox.y + toastBox.height - .5)
      assert(+await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) === 0)
    }
    const unread = page.getByRole('button', { name: 'Notifications: 1 unread' })
    await unread.click()
    const feed = page.getByRole('dialog', { name: 'Notifications' })
    await expect(feed.getByText('Changes saved')).toBeVisible()
    await audit(page)
    await feed.getByRole('button', { name: 'Undo change' }).click()
    await expect(page.getByLabel('Last action')).toHaveText('undo')
    await expect(feed.getByRole('button', { name: 'Undo change' })).toHaveCount(0)
    await feed.getByRole('button', { name: 'Clear notifications' }).click()
    await expect(feed.getByText('No notifications yet')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeFocused()

    const evidence = process.env.PLATFORM_BROWSER_EVIDENCE
    await verifyEditor(page, audit, evidence && version === '19' && width === 390
      ? join(evidence, `savebar-halo-${mode}-390.png`) : undefined)
    await verifyTypedConfirmation(page, audit, evidence && version === '19' && width === 390
      ? join(evidence, `savebar-confirm-${mode}-390.png`) : undefined)
    assert.equal(await beforeUnload(), true)
    if (width < 1024) {
      await page.getByRole('button', { name: 'Toggle bottom navigation' }).click()
      await expect(nav).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible()
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-bottom-nav-height')), '')
    }
    await verifyFeedFocus(page, audit)
    await audit(page)
    await assertClean(result)
    console.log(`React ${version} ${mode} ${width} proposals and SaveBar: PASS`)
    console.log(`React ${version} ${mode} ${width} R2 bellFocus: PASS`)
    console.log(`React ${version} ${mode} ${width} typed SaveBar: PASS`)
  } finally { await context.close() }
}
