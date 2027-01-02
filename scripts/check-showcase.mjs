import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { checkOperationsFocus } from './check-operations-focus.mjs'

const { POKE_CHROME, SHOWCASE_AXE, SHOWCASE_OUTPUT, PORT = '4199' } = process.env
assert(POKE_CHROME && SHOWCASE_AXE && SHOWCASE_OUTPUT, 'Set POKE_CHROME, SHOWCASE_AXE and SHOWCASE_OUTPUT')
await mkdir(SHOWCASE_OUTPUT, { recursive: true })
const browser = await chromium.launch({ executablePath: POKE_CHROME, args: ['--no-sandbox'] })
const timeout = { timeout: 5000 }

async function audit(page) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: SHOWCASE_AXE })
  const violations = await page.evaluate(async () => (await window.axe.run({
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
  })).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })))
  assert.deepEqual(violations, [])
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal page overflow')
}

async function navigatedPage(mode, width, query = '', reducedMotion = 'reduce') {
  const page = await browser.newPage({ viewport: { width, height: width === 360 ? 800 : 900 }, colorScheme: mode, hasTouch: true, reducedMotion })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  const exitFixture = query.startsWith('&exit-check')
  if (exitFixture || reducedMotion === 'no-preference') {
    await page.addInitScript(() => {
      const footer = '[data-slot="modal-footer"], [data-slot="drawer-footer"]'
      window.exitProbe = { events: [], footerAdded: false }
      new MutationObserver(records => {
        window.exitProbe.footerAdded ||= records.some(record => [...record.addedNodes].some(node =>
          node instanceof Element && (node.matches(footer) || node.querySelector(footer)),
        ))
      }).observe(document, { childList: true, subtree: true })
      for (const type of ['keydown', 'pointerdown', 'click']) {
        window.addEventListener(type, event => {
          if (type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
          const path = event.composedPath()
          window.exitProbe.events.push({
            type,
            inExit: path.some(node => node instanceof Element && node.hasAttribute('data-exiting')),
            onBackground: path.some(node => node instanceof Element &&
              node.matches('[data-exit-background], [data-slot="app-shell-main"], label') &&
              !node.closest('[role="dialog"]')),
          })
        }, true)
      }
    })
  }
  await page.goto('http://127.0.0.1:' + PORT + '/?theme=' + mode + query)
  await page.getByRole('heading', { name: exitFixture ? 'Проверка выхода окон' : 'Задания', exact: true }).waitFor(timeout)
  await page.evaluate(() => document.fonts.ready)
  return { page, errors }
}

const exitWindows = [
  ['modal', 'Редактор', 'Открыть редактор'],
  ['drawer', 'Панель', 'Открыть панель'],
]

async function waitForEntry(surface) {
  await surface.evaluate(element => Promise.all(
    element.parentElement.parentElement.getAnimations({ subtree: true }).map(animation => animation.finished),
  ))
}

async function attemptDuringExit(page, activation, center) {
  await page.evaluate(() => { window.exitProbe.events.length = 0 })
  await page.keyboard.down('Escape')
  if (activation === 'click') await page.mouse.click(center.x, center.y)
  else await page.keyboard.press(activation)
  await page.keyboard.up('Escape')
  const events = await page.evaluate(() => window.exitProbe.events)
  for (const type of activation === 'click' ? ['pointerdown', 'click'] : ['keydown']) {
    assert(events.some(event => event.type === type && event.inExit && !event.onBackground),
      'Expected ' + type + ' to hit the exiting layer: ' + JSON.stringify(events))
  }
}

async function verifyClosed(page, kind, openerNode) {
  await page.locator('[data-slot="' + kind + '-dialog"]').waitFor({ state: 'detached', ...timeout })
  await page.waitForFunction(node => document.activeElement === node, openerNode, timeout)
}

async function checkExit(width, reducedMotion, guard) {
  for (const [kind, name, openerName] of exitWindows) {
    for (const activation of reducedMotion === 'no-preference' ? ['Enter', 'Space', 'click'] : ['Escape']) {
      const { page, errors } = await navigatedPage('dark', width, '&exit-check=' + guard, reducedMotion)
      const opener = page.getByRole('button', { name: openerName })
      const openerNode = await opener.elementHandle()
      await opener.click()
      const surface = page.getByRole('dialog', { name, exact: true })
      const action = surface.getByRole('button', { name: 'Добавить нижнюю панель' })
      await action.focus()
      await action.click({ trial: true })
      await waitForEntry(surface)
      if (reducedMotion === 'no-preference') {
        const box = await action.boundingBox()
        assert(box)
        const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        await page.locator('[data-exit-background]').evaluate((button, { x, y }) => {
          button.style.left = x + 'px'
          button.style.top = y + 'px'
        }, center)
        await attemptDuringExit(page, activation, center)
      } else {
        await page.keyboard.press('Escape')
      }
      await verifyClosed(page, kind, openerNode)
      assert.equal(await page.locator('[data-exit-count]').textContent(), '0')
      assert.equal(await page.locator('[data-background-count]').textContent(), '0')
      assert.equal(await page.evaluate(() => window.exitProbe.footerAdded), false)
      assert.deepEqual(errors, [])
      await page.close()
      console.log(['Exit', guard, width, reducedMotion, kind, activation, 'internal=0 background=0 focus restored'].join(' '))
    }
  }
}

async function checkReopen(width, reducedMotion, guard) {
  const { page, errors } = await navigatedPage('dark', width, '&exit-check=' + guard, reducedMotion)
  for (const [kind, name, openerName] of [...exitWindows, exitWindows[0]]) {
    const opener = page.getByRole('button', { name: openerName })
    const openerNode = await opener.elementHandle()
    await opener.click()
    const surface = page.getByRole('dialog', { name, exact: true })
    const input = surface.getByRole('textbox', { name: 'Поле окна' })
    await input.pressSequentially('x1z')
    assert.equal(await input.inputValue(), 'x1z')
    await surface.getByRole('button', { name: 'Добавить нижнюю панель' }).click()
    await surface.getByText('Нижняя панель', { exact: true }).waitFor(timeout)
    await page.keyboard.press('Escape')
    await verifyClosed(page, kind, openerNode)
  }
  assert.equal(await page.locator('[data-exit-count]').textContent(), '3')
  const input = page.getByRole('textbox', { name: 'Поле страницы' })
  await input.pressSequentially('abc1')
  assert.equal(await input.inputValue(), 'abc1')
  await page.locator('[data-exit-background]').click()
  assert.equal(await page.locator('[data-background-count]').textContent(), '1')
  assert.deepEqual(errors, [])
  await page.close()
  console.log(['Reopen', guard, width, reducedMotion, 'modal/drawer/modal and background input'].join(' '))
}

async function checkWorkspaceExit(width) {
  const { page, errors } = await navigatedPage('dark', width, '', 'no-preference')
  const opener = page.getByRole('button', { name: 'Открыть редактор' })
  const openerNode = await opener.elementHandle()
  await opener.click()
  const surface = page.getByRole('dialog', { name: 'Редактор очереди' })
  const action = surface.getByRole('button', { name: 'Показать нижнюю панель' })
  await action.focus()
  await action.click({ trial: true })
  await waitForEntry(surface)
  const box = await action.boundingBox()
  assert(box)
  await attemptDuringExit(page, 'click', { x: box.x + box.width / 2, y: box.y + box.height / 2 })
  await verifyClosed(page, 'modal', openerNode)
  assert.equal(await page.evaluate(() => window.exitProbe.footerAdded), false)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Workspace exit ' + width + ' click absorbed, focus restored')
}

async function checkControlGeometry(page) {
  const measurements = await page.evaluate(() => {
    const selectors = {
      Input: '#settings input[name="job"], #settings [data-slot="text-field"] input',
      Select: '#settings .select__trigger',
      ComboBox: '#settings input[role="combobox"]',
      DatePicker: '#settings .date-input-group',
      Button: '#jobs .button--sm',
      ToggleButton: '#settings .toggle-button--sm',
    }
    const heights = Object.fromEntries(Object.entries(selectors).map(([name, selector]) => [
      name, document.querySelector(selector).getBoundingClientRect().height,
    ]))
    const trigger = document.querySelector(selectors.Select)
    const range = document.createRange()
    range.selectNodeContents(trigger.querySelector('.select__value'))
    const centerY = rect => rect.top + rect.height / 2
    const selectOffset = centerY(range.getBoundingClientRect()) - centerY(trigger.getBoundingClientRect())
    const dateGroup = document.querySelector(selectors.DatePicker).getBoundingClientRect()
    const dateInput = document.querySelector('.date-input-group__input').getBoundingClientRect()
    return {
      heights, selectOffset, dateInputHeight: dateInput.height,
      dateInputFits: dateInput.top >= dateGroup.top && dateInput.bottom <= dateGroup.bottom,
      coarsePointer: matchMedia('(pointer: coarse)').matches,
      sidebarDisplay: getComputedStyle(document.querySelector('[data-slot="app-shell-sidebar"]')).display,
      tabsWidth: document.querySelector('#settings [data-slot="tabs-list-container"]').getBoundingClientRect().width,
      settingsWidth: document.querySelector('#settings').getBoundingClientRect().width,
    }
  })
  assert(measurements.coarsePointer, 'Expected a coarse pointer')
  for (const [name, height] of Object.entries(measurements.heights)) {
    assert.equal(height, 32, name + ': expected 32px, got ' + height)
  }
  assert.equal(measurements.sidebarDisplay, page.viewportSize().width === 1440 ? 'flex' : 'none')
  assert(measurements.tabsWidth < measurements.settingsWidth, 'Tabs background fills the settings section')
  assert(Math.abs(measurements.selectOffset) <= 1.5, 'Select text offset: ' + measurements.selectOffset)
  assert(measurements.dateInputFits, 'Date input exceeds its group')
  console.log('Geometry ' + JSON.stringify({ ...page.viewportSize(), ...measurements }))
}

async function checkFonts(page) {
  const fonts = await page.evaluate(async () => {
    const pre = document.createElement('pre')
    pre.textContent = 'Monospace'
    document.body.append(pre)
    try {
      await document.fonts.ready
      return {
        body: getComputedStyle(document.body).fontFamily,
        code: getComputedStyle(document.querySelector('code')).fontFamily,
        pre: getComputedStyle(pre).fontFamily,
        errors: Array.from(document.fonts).filter(font => font.status === 'error').map(font => font.family),
      }
    } finally {
      pre.remove()
    }
  })
  assert.match(fonts.body, /IBM Plex Sans/)
  assert.match(fonts.code, /IBM Plex Mono/)
  assert.match(fonts.pre, /IBM Plex Mono/)
  assert.deepEqual(fonts.errors, [])
  console.log('Fonts ' + JSON.stringify(fonts))
}

async function saveBarDialog(page) {
  await page.getByRole('button', { name: 'Открыть редактор' }).tap()
  const modal = page.getByRole('dialog', { name: 'Редактор очереди' })
  await modal.waitFor(timeout)
  await modal.getByRole('button', { name: 'Что изменится' }).tap()
  const bar = modal.locator('[data-slot="save-bar"]')
  const measure = () => bar.evaluate(element => parseFloat(element.style.getPropertyValue('--ui-save-bar-fixed-height')))
  const initial = await measure()
  assert(initial > 0)
  const footer = modal.locator('[data-slot="modal-footer"]')
  const toggle = modal.getByRole('button', { name: 'Показать нижнюю панель' })
  await toggle.tap()
  await page.waitForFunction(value => {
    const modal = document.querySelector('[data-slot="modal-dialog"]')
    const footer = modal?.querySelector('[data-slot="modal-footer"]')
    const bar = modal?.querySelector('[data-slot="save-bar"]')
    return footer && parseFloat(bar.style.getPropertyValue('--ui-save-bar-fixed-height')) >= value + footer.offsetHeight
  }, initial, timeout)
  assert((await footer.boundingBox()).height > 0)
  await toggle.tap()
  await page.waitForFunction(value => {
    const bar = document.querySelector('[data-slot="modal-dialog"] [data-slot="save-bar"]')
    return parseFloat(bar.style.getPropertyValue('--ui-save-bar-fixed-height')) === value
  }, initial, timeout)
  await audit(page)
  await page.keyboard.press('Escape')
  await modal.getByRole('region', { name: 'Что изменится' }).waitFor({ state: 'hidden', ...timeout })
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden', ...timeout })
}

async function bottomToast(page, width) {
  await page.getByRole('button', { name: 'Изменить черновик' }).tap()
  await page.getByRole('button', { name: 'Запустить проверку' }).tap()
  const bar = page.locator('[data-slot="save-bar"]')
  const toast = page.locator('[data-slot="toast-viewport"]').getByRole('status', { name: '' }).filter({ hasText: 'Проверка запущена' })
  await toast.waitFor(timeout)
  assert((await toast.boundingBox()).y + (await toast.boundingBox()).height < (await bar.boundingBox()).y)
  const last = page.locator('[data-poke="last-control"]')
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight))
  await last.tap({ timeout: 1400 })
  await page.getByText('Выбрано: Очередь обновлена').waitFor(timeout)
  await toast.waitFor({ state: 'hidden', ...timeout })
  await page.getByRole('button', { name: /Уведомления/ }).filter({ visible: true }).tap()
  await page.getByRole('button', { name: 'Ход проверки' }).tap()
  await page.getByText('Выбрано: Проверка очереди').waitFor(timeout)
  await page.keyboard.press('Escape')
  await bar.getByRole('button', { name: 'Сбросить' }).tap()
  console.log('Toast и SaveBar, ширина ' + width)
}

async function nativeControls(page) {
  const section = page.locator('#settings')
  await section.getByRole('textbox', { name: 'Имя задания' }).fill('Пробный запуск')
  await section.locator('[data-slot="select-trigger"]').tap()
  await page.getByRole('option', { name: 'Рабочее' }).tap()
  assert.match(await section.locator('[data-slot="select-trigger"]').innerText(), /Рабочее/)
  const queue = section.getByRole('combobox', { name: 'Очередь' })
  await queue.fill('Экспорт')
  await queue.press('ArrowDown')
  await queue.press('Enter')
  assert.equal(await queue.inputValue(), 'Экспорт')
  await section.locator('[data-slot="date-picker-trigger"]').tap()
  const calendar = page.locator('[data-slot="calendar-grid"]').first()
  await calendar.waitFor(timeout)
  await audit(page)
  await page.keyboard.press('Escape')
  await calendar.waitFor({ state: 'hidden', ...timeout })
  const toggle = section.getByRole('button', { name: 'Повторять запуск' })
  await toggle.tap()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  await section.getByRole('tab', { name: 'Переключатели' }).tap()
  for (const [role, name, slot] of [
    ['switch', 'Автозапуск', 'switch-control'],
    ['checkbox', 'Проверять очередь', 'checkbox-control'],
  ]) {
    const control = section.getByRole(role, { name })
    const checked = await control.isChecked()
    await section.locator(`[data-slot="${slot}"]`).tap()
    assert.notEqual(await control.isChecked(), checked)
    await section.getByText(name, { exact: true }).tap()
    assert.equal(await control.isChecked(), checked)
  }
  const drawerTrigger = section.getByRole('button', { name: 'Открыть панель' })
  await drawerTrigger.tap()
  const drawer = page.getByRole('dialog', { name: 'Очередь заданий' })
  await drawer.waitFor(timeout)
  await waitForEntry(drawer)
  const rightGap = await drawer.evaluate(element => Math.abs(element.getBoundingClientRect().right - innerWidth))
  assert(rightGap <= 1, 'Drawer.Dialog right edge differs from the viewport by ' + rightGap + 'px')
  console.log('Drawer ' + page.viewportSize().width + ': right gap ' + rightGap + 'px')
  await audit(page)
  await page.keyboard.press('Escape')
  await drawer.waitFor({ state: 'hidden', ...timeout })
  await page.waitForFunction(node => document.activeElement === node, await drawerTrigger.elementHandle(), timeout)
  await section.getByRole('tab', { name: 'Поля' }).tap()
  await section.getByRole('button', { name: 'Тестовый ключ' }).tap()
  const secret = page.getByRole('dialog', { name: 'Тестовый ключ' })
  await secret.waitFor(timeout)
  await audit(page)
  assert.equal(await secret.getByText('example-token', { exact: true }).count(), 0)
  await secret.getByRole('button', { name: 'Показать значение' }).tap()
  await secret.getByText('example-token', { exact: true }).waitFor(timeout)
  await page.keyboard.press('Escape')
  await secret.waitFor({ state: 'hidden', ...timeout })
  assert.equal(await page.getByText('example-token', { exact: true }).count(), 0)
}

async function paletteMatrix(page) {
  const visual = await page.evaluate(() => {
    const root = document.documentElement
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d')
    const sample = name => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = getComputedStyle(root).getPropertyValue(name).trim()
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const luma = rgb => rgb.map(value => {
      const x = value / 255
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
    const ratio = (a, b) => {
      const values = [luma(sample(a)), luma(sample(b))].sort((x, y) => y - x)
      return (values[0] + 0.05) / (values[1] + 0.05)
    }
    const output = []
    for (const palette of ['signal', 'cobalt', 'orange', 'emerald', 'violet']) {
      for (const contrast of ['soft', 'balanced', 'high']) {
        Object.assign(root.dataset, { palette, contrast })
        output.push({
          palette, contrast,
          text: ratio('--foreground', '--background'),
          field: ratio('--field-placeholder', '--field-background'),
          accent: ratio('--accent-foreground', '--accent'),
          border: ratio('--field-border', '--field-background'),
          focus: ratio('--focus', '--background'),
        })
      }
    }
    return output
  })
  for (const sample of visual) {
    for (const key of ['text', 'field', 'accent']) assert(sample[key] >= 4.5, JSON.stringify(sample))
    if (sample.contrast === 'high') for (const key of ['border', 'focus']) assert(sample[key] >= 3, JSON.stringify(sample))
  }
  console.log(JSON.stringify(visual))
}

async function checkAccountMenu(page, reduced) {
  const trigger = page.locator('[data-slot="account-trigger"]')
  await trigger.click()
  const menu = page.locator('[data-slot="account-menu-content"]')
  await menu.waitFor(timeout)
  assert.match(await menu.innerText(), /Демо-оператор/)
  await menu.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)))
  await audit(page)
  const palette = menu.getByRole('group', { name: 'Выбрать цветовую систему' })
  const swatches = palette.locator('button > span[style]')
  assert.equal(await swatches.count(), 5)
  assert(await swatches.evaluateAll(nodes => nodes.every(node =>
    getComputedStyle(node).backgroundColor !== 'rgba(0, 0, 0, 0)' &&
    parseFloat(getComputedStyle(node).borderRadius) > 0,
  )))
  const contrast = menu.getByRole('radiogroup', { name: 'Контраст' })
  assert.equal(await contrast.getByRole('radio').count(), 3)
  for (const code of ['RU', 'EN', 'UZ']) {
    await menu.getByRole('radio', { name: new RegExp('^' + code + ',') }).waitFor(timeout)
  }
  await menu.getByRole('button', { name: /Часовой пояс/ }).waitFor(timeout)
  const normalRootName = await page.evaluate(() => getComputedStyle(document.documentElement).viewTransitionName)

  if (!reduced) {
    for (const [control, attribute, value] of [
      [menu.getByRole('radio', { name: 'Темная', exact: true }), 'theme', 'dark'],
      [palette.getByRole('button', { name: /Cobalt/i }), 'palette', 'cobalt'],
      [contrast.getByRole('radio', { name: 'Высокий' }), 'contrast', 'high'],
    ]) {
      await control.click()
      await page.waitForFunction(({ attribute, value }) => {
        const root = document.documentElement
        const canvas = document.querySelector('.ui-theme-creep-canvas')
        const animation = document.getAnimations().find(ani => ani.effect?.pseudoElement === '::view-transition-new(root)')
        return root.dataset[attribute] === value && getComputedStyle(root).viewTransitionName === 'root' &&
          canvas && animation?.playState === 'running' && animation.currentTime > 0
      }, { attribute, value }, timeout)
      await page.locator('.ui-theme-creep-canvas').waitFor({ state: 'detached', ...timeout })
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).viewTransitionName), normalRootName)
      assert.equal(await page.locator('html').getAttribute('data-ui-theme-transition'), null)
    }
  }

  const motion = menu.getByRole('switch', { name: 'Анимации' })
  const thumb = motion.locator('[data-slot="switch-thumb"]')
  const activateMotion = async (target, animated) => {
    const result = await motion.evaluate(async control => {
      const thumb = control.querySelector('[data-slot="switch-thumb"]')
      const translate = getComputedStyle(thumb).translate
      control.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return {
        setting: document.documentElement.dataset.motion,
        checked: control.getAttribute('aria-checked'),
        hasTransition: thumb.getAnimations().some(animation => /^(transform|translate)$/.test(animation.transitionProperty)),
        translateChanged: translate !== getComputedStyle(thumb).translate,
      }
    })
    assert.equal(result.setting, target)
    assert.equal(result.checked, String(target === 'full'))
    assert.equal(result.hasTransition, animated)
    if (!animated) assert(result.translateChanged)
    if (animated) await thumb.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)))
  }

  const russian = menu.getByRole('radio', { name: /^RU,/ })
  assert.equal(await russian.getAttribute('aria-checked'), 'true')
  if (reduced) {
    assert.equal(await thumb.evaluate(element => getComputedStyle(element).transitionDuration), '0s')
    await activateMotion('full', true)
    await activateMotion('reduced', false)
  } else {
    await activateMotion('reduced', true)
    await activateMotion('full', true)
  }
  await page.screenshot({ path: join(SHOWCASE_OUTPUT, reduced ? 'account-360.png' : 'account-1440.png') })
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'hidden', ...timeout })
}

async function checkOperations(page, reduced) {
  const panel = page.getByRole('region', { name: 'Выполнение' })
  const launch = page.getByRole('button', { name: 'Запустить задачу' })
  const active = panel.locator('[data-slot="active-operation-content"]')
  const fill = panel.locator('[data-slot="stage-progress-fill"]')
  await launch.click()
  const animated = await active.evaluate(row => ({
    row: row.getAnimations().some(animation => animation.effect.getTiming().duration === 210),
    fill: row.querySelector('[data-slot="stage-progress-fill"]').getAnimations()
      .some(animation => animation.effect.getTiming().duration === 210),
  }))
  assert.deepEqual(animated, { row: !reduced, fill: !reduced })
  assert.equal(await panel.getByRole('progressbar', { name: 'Подготовка' }).getAttribute('aria-valuenow'), '18')
  assert.equal(await fill.evaluate(element => getComputedStyle(element).transitionProperty),
    reduced ? 'none' : 'width, background-color')
  const next = panel.getByRole('button', { name: 'Следующая фаза' })
  await next.click()
  assert.equal(await panel.getByRole('progressbar', { name: 'Проверка' }).getAttribute('aria-valuenow'), '45')
  await next.click()
  const manual = panel.getByRole('progressbar', { name: 'Ручной разбор' })
  assert.equal(await manual.getAttribute('aria-valuenow'), '76')
  await audit(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: join(SHOWCASE_OUTPUT, reduced ? 'operations-360.png' : 'operations-1440.png') })
  const finish = panel.getByRole('button', { name: 'Завершить задачу' })
  await finish.focus()
  await page.keyboard.press('Enter')
  const row = page.getByRole('row', { name: 'Экспорт журнала Готово' })
  await row.waitFor(timeout)
  assert(await row.evaluate(element => document.activeElement === element))

  const switcher = page.locator('[data-slot="app-switcher-trigger"]')
  await switcher.click()
  const apps = page.getByRole('dialog', { name: 'Приложения' })
  assert.equal(await apps.getByRole('link').count(), 3)
  await apps.getByRole('link', { name: 'Редактор настроек' }).click()
  await apps.waitFor({ state: 'hidden', ...timeout })
  assert.match(await switcher.getAttribute('aria-label'), /Редактор настроек/)
  const transition = page.locator('[data-slot="page-transition"]')
  if (!reduced) {
    const jobs = page.getByRole('navigation', { name: 'Разделы витрины' }).getByRole('link', { name: 'Задания' })
    await jobs.focus()
    const opacity = await jobs.evaluate(async link => {
      link.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return getComputedStyle(document.querySelector('[data-slot="page-transition"]')).opacity
    })
    assert(Number(opacity) < 1)
    assert(await page.locator('#jobs').evaluate(section => document.activeElement === section))
  } else {
    assert.equal(await transition.evaluate(element => getComputedStyle(element).opacity), '1')
  }
}

try {
  await checkOperationsFocus(browser, 'http://127.0.0.1:' + PORT, SHOWCASE_OUTPUT)
  for (const [width, reduced] of [[1440, false], [360, true]]) {
    const { page, errors } = await navigatedPage('light', width, width === 360 ? '&nav' : '', reduced ? 'reduce' : 'no-preference')
    await checkAccountMenu(page, reduced)
    await checkOperations(page, reduced)
    assert.deepEqual(errors, [])
    await page.close()
    console.log('Аккаунт, тема, операции и навигация, ширина ' + width)
  }
  for (const width of [360, 1440]) {
    for (const guard of ['provider', 'standalone']) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        await checkExit(width, reducedMotion, guard)
        await checkReopen(width, reducedMotion, guard)
      }
    }
    await checkWorkspaceExit(width)
  }
  for (const mode of ['light', 'dark']) {
    for (const width of [1440, 360]) {
      const { page, errors } = await navigatedPage(mode, width, width === 360 ? '&nav' : '')
      await checkFonts(page)
      await checkControlGeometry(page)
      await audit(page)
      await page.screenshot({ path: join(SHOWCASE_OUTPUT, mode + '-' + width + '.png'), fullPage: true })
      const other = width === 1440 ? 360 : 1440
      await page.setViewportSize({ width: other, height: 900 })
      await audit(page)
      await bottomToast(page, other)
      await saveBarDialog(page)
      await nativeControls(page)
      await page.getByRole('button', { name: 'Первичная настройка' }).tap()
      await page.locator('[data-slot="onboarding-dialog"] [role="dialog"]').waitFor(timeout)
      await audit(page)
      await page.screenshot({ path: join(SHOWCASE_OUTPUT, mode + '-' + other + '-setup.png') })
      await page.getByRole('button', { name: 'Пропустить' }).tap()
      await page.locator('[data-slot="onboarding-dialog"]').waitFor({ state: 'hidden', ...timeout })
      if (width === 1440) await paletteMatrix(page)
      assert.deepEqual(errors, [])
      await page.close()
      console.log(mode + ': ' + width + ' → ' + other + ', touch')
    }
    for (const [width, query] of [[360, '&nav'], [360, '&nav&center'], [360, '&center'], [1440, '&center']]) {
      const { page, errors } = await navigatedPage(mode, width, query)
      await bottomToast(page, width)
      assert.deepEqual(errors, [])
      await page.close()
    }
  }
} finally {
  await browser.close()
}
