import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { build } from 'vite'
import { checkDialogSaveBar, checkFinal } from './browser/final-checks.mjs'
import { checkReview } from './browser/review-checks.mjs'
import { checkRegressions } from './browser/regression-checks.mjs'
import { checkSetup } from './browser/setup-checks.mjs'
import { checkTargets } from './browser/target-checks.mjs'
import { checkSaveBarClearance } from './browser/clearance-checks.mjs'
import { checkChartResize, checkCharts } from './browser/charts-checks.mjs'
import { checkPatch } from './browser/patch-checks.mjs'
import { checkTourDesign, checkTourHandoff } from './browser/tour-design-checks.mjs'
import { checkRelease } from './browser/release-checks.mjs'
import { customPalettes, defaultPalette } from './browser/release-palette.mjs'

const support = process.env.PLATFORM_BROWSER_TMP
const runtime18 = process.env.PLATFORM_REACT18_MODULES
assert(support && runtime18, 'Set PLATFORM_BROWSER_TMP and PLATFORM_REACT18_MODULES')
await mkdir(support, { recursive: true })
const output = await mkdtemp(resolve(support, 'chromium-'))
const require = createRequire(import.meta.resolve('vitest-axe'))
const axe = await readFile(require.resolve('axe-core/axe.min.js'))
const themeInit = await readFile(new URL('../packages/core/dist/theme-init.js', import.meta.url))
const clearanceOnly = process.env.PLATFORM_BROWSER_CLEARANCE_ONLY === '1'
const root = fileURLToPath(new URL(clearanceOnly ? './browser/clearance/' : './browser/', import.meta.url))
const plugins = clearanceOnly ? [(await import('@tailwindcss/vite')).default()] : []
const mark = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect x="4" y="4" width="56" height="56" rx="8" fill="gray"/></svg>'
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'"
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const styleNonce = 'platform-browser'
let directory
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://platform.test')
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  try {
    let body = path === '/theme-init.js' ? themeInit : await readFile(join(directory, path))
    if (path === '/index.html' && url.searchParams.has('release')) {
      body = body.toString().replace('<head>', `<head><script src="/theme-init.js" data-cookie-domain="platform.test" data-default-palette="${defaultPalette}" data-custom-palettes='${JSON.stringify(customPalettes)}'></script>`)
    }
    const policy = url.searchParams.has('nonce') ? csp.replace("style-src 'self'", `style-src 'self' 'nonce-${styleNonce}'`) : csp
    res.writeHead(200, { 'Content-Security-Policy': policy, 'Content-Type': types[extname(path)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser

async function audit(page) {
  const result = await page.evaluate(async () => {
    const pending = new Set(document.getAnimations().filter(({ effect }) =>
      effect?.getTiming().iterations !== Infinity &&
      effect?.target?.checkVisibility({ visibilityProperty: true, opacityProperty: true, contentVisibilityAuto: true }),
    ))
    const finished = Promise.all([...pending].map(animation => {
      const settle = () => pending.delete(animation)
      return animation.finished.then(settle, settle)
    }))
    let timer
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const remaining = [...pending].map(animation => {
          const target = animation.effect.target
          const selector = target.localName + (target.id ? `#${target.id}` : '') + [...target.classList].map(name => `.${name}`).join('')
          const keyframeProperties = animation.effect.getKeyframes().flatMap(frame =>
            Object.keys(frame).filter(key => !['offset', 'computedOffset', 'easing', 'composite'].includes(key)),
          )
          return `${selector} (${animation.transitionProperty ?? [...new Set(keyframeProperties)].join(', ')})`
        })
        reject(new Error(`Timed out after 5000ms waiting for animations before axe: ${remaining.join('; ')}`))
      }, 5000)
    })
    try {
      await Promise.race([finished, deadline])
    } finally {
      clearTimeout(timer)
    }
    const { violations } = await globalThis.axe.run()
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))
  })
  assert.deepEqual(result, [])
}

async function newPage(context, { width, mode, tour = false, feature = false, host = 'one', user, missing = false, review, final, setup, controlsLanguage, regression, targets, charts, chartResize, tourDesign, tourHandoff, release = false, nonce = false } = {}) {
  const page = await context.newPage()
  await page.setViewportSize({ width, height: 900 })
  const errors = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(nonceValue => {
    if (nonceValue) window.__webpack_nonce__ = nonceValue
    window.policyViolations = []
    window.tourScroll = []
    const scrollIntoView = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (options) {
      if (this.hasAttribute('data-tour')) window.tourScroll.push(options?.behavior)
      return scrollIntoView.call(this, options)
    }
    document.addEventListener('securitypolicyviolation', event => window.policyViolations.push(event.violatedDirective))
  }, nonce ? styleNonce : null)
  const params = new URLSearchParams(mode ? { mode } : {})
  if (tour) params.set('tour', '')
  if (feature) params.set('feature', '')
  if (user) params.set('user', user)
  if (missing) params.set('missing', '')
  if (review) params.set('review', review)
  if (final) params.set('final', final)
  if (setup) params.set('setup', setup)
  if (controlsLanguage) params.set('controlsLanguage', controlsLanguage)
  if (regression) params.set('regression', regression)
  if (targets) params.set('targets', targets)
  if (charts) params.set('charts', charts)
  if (chartResize) params.set('chartResize', chartResize)
  if (tourDesign) params.set('tourDesign', tourDesign)
  if (tourHandoff) params.set('tourHandoff', tourHandoff)
  if (release) params.set('release', '')
  if (nonce) params.set('nonce', '')
  await page.goto(`http://${host}.platform.test:${server.address().port}/?${params}`)
  await expect(page.locator('html')).toHaveAttribute('data-react', /^1[89]\./)
  await expect(page.locator('main')).toBeAttached()
  await page.evaluate(() => document.fonts.ready)
  return { page, errors }
}

async function assertClean({ page, errors }) {
  assert.deepEqual(await page.evaluate(() => window.policyViolations), [])
  assert.deepEqual(errors, [])
}

async function borderColors(page, mode, contrast, palette) {
  return page.evaluate(async ({ mode, contrast, palette }) => {
    const root = document.documentElement
    root.dataset.motion = 'reduced'
    Object.assign(root.dataset, { theme: mode, contrast, palette })
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.allSettled(document.getAnimations().map(animation => animation.finished))
    const control = [
      '[data-check="input"]', '.check-search input', '[data-check="textarea"]', '.check-select',
      '[data-check="button"]', '[data-check="icon"]', '#check-tags', '.check-date input', '.check-date button',
      '[data-check="checkbox"] > span',
    ].map(selector => document.querySelector(selector))
    control[6] = control[6].closest('.border-control')
    const colors = control.map(element => getComputedStyle(element).borderTopColor)
    const style = getComputedStyle(root)
    const ctx = document.createElement('canvas').getContext('2d')
    const lightness = color => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3).map(v => v / 255)
        .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
    }
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    const line = style.getPropertyValue('--line')
    const minOnSurfaces = border => Math.min(...['--bg', '--panel', '--panel2'].map(token => ratio(lightness(style.getPropertyValue(token)), lightness(border))))
    return {
      colors,
      line: minOnSurfaces(line),
      min: minOnSurfaces(colors[0]),
      hover: minOnSurfaces(style.getPropertyValue('--control-border-hover')),
      muted: ratio(lightness(style.getPropertyValue('--panel')), lightness(style.getPropertyValue('--muted'))),
    }
  }, { mode, contrast, palette })
}

async function selectionAppearance(group, hasIndicator) {
  return group.evaluate((element, hasIndicator) => {
    const active = element.querySelector('[aria-checked="true"]')
    const inactive = element.querySelector('[aria-checked="false"]')
    const indicator = hasIndicator ? active.querySelector('[aria-hidden="true"]') : active
    const style = getComputedStyle(indicator)
    return {
      track: getComputedStyle(element).backgroundColor,
      fill: style.backgroundColor,
      border: style.borderTopColor,
      ink: getComputedStyle(active).color,
      weight: getComputedStyle(active).fontWeight,
      inactiveInk: getComputedStyle(inactive).color,
    }
  }, hasIndicator)
}

async function assertNoOverflow(page) {
  const result = await page.evaluate(() => {
    const region = document.querySelector('[aria-label="Task table"]')
    const live = region.querySelector('[role="status"]')
    region.scrollLeft = region.scrollWidth
    return [document.documentElement.scrollWidth - innerWidth, region.scrollLeft, live.offsetParent === live.parentElement]
  })
  assert.equal(result[0], 0)
  assert(result[1] > 0)
  assert.equal(result[2], true)
}

async function checkControls(version, mode, width, language) {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  try {
    const result = await newPage(context, { width, mode, controlsLanguage: language })
    const { page } = result
    await expect(page.locator('html')).toHaveAttribute('data-react', new RegExp(`^${version}\\.`))
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    const account = page.getByRole('button', { name: /Operator/ })
    const menu = page.locator('[data-slot="account-menu-content"]')
    const languageGroup = menu.getByRole('radiogroup', { name: language === 'ru' ? 'Язык' : 'Language' })
    const segments = page.getByRole('radiogroup', { name: 'Task status' })
    const ratios = []
    for (const palette of ['signal', 'cobalt', 'orange', 'emerald', 'violet']) {
      for (const contrast of ['soft', 'balanced', 'high']) {
        const measured = await borderColors(page, mode, contrast, palette)
        assert.equal(new Set(measured.colors).size, 1, JSON.stringify({ palette, contrast, measured }))
        if (contrast === 'high') assert(measured.min >= 3, JSON.stringify({ palette, contrast, measured }))
        else assert.equal(measured.min, measured.line, JSON.stringify({ palette, contrast, measured }))
        assert(measured.hover > measured.min, JSON.stringify({ palette, contrast, measured }))
        if (mode === 'dark' && (palette !== 'orange' || contrast === 'high')) assert(measured.muted >= 7)
        ratios.push([palette, contrast, measured.colors[0], measured.min.toFixed(3), measured.hover.toFixed(3), measured.muted.toFixed(3)])
        await audit(page)
        await account.click()
        await expect(languageGroup).toBeVisible()
        const actual = await selectionAppearance(segments, true)
        const reference = await selectionAppearance(languageGroup, false)
        assert.deepEqual(actual, reference, JSON.stringify({ palette, contrast, actual, reference }))
        const surface = await menu.evaluate(element => ({
          border: getComputedStyle(element).borderTopColor,
          shadow: getComputedStyle(element).boxShadow,
        }))
        assert.equal(surface.border, actual.border)
        assert.notEqual(surface.shadow, 'none')
        await audit(page)
        if (process.env.PLATFORM_BROWSER_EVIDENCE && version === '19' && palette === 'orange' && contrast === 'balanced') {
          await page.screenshot({ path: join(process.env.PLATFORM_BROWSER_EVIDENCE, `controls-${mode}-${language}-${width}.png`) })
        }
        await page.keyboard.press('Escape')
        await expect(menu).toHaveCount(0)
      }
    }
    console.log(`React ${version} ${mode} ${language} ${width} borders ${JSON.stringify(ratios)}`)
    const selectedSegment = segments.getByRole('radio', { checked: true })
    await expect(selectedSegment).toHaveCSS('min-height', width === 390 ? '44px' : '28px')
    if (width === 1440) await expect(segments).toHaveCSS('height', '34px')
    await selectedSegment.press('ArrowRight')
    const nextSegment = segments.getByRole('radio', { name: language === 'ru' ? 'Занято' : 'Busy' })
    await expect(nextSegment).toBeChecked()
    await expect(nextSegment).toBeFocused()
    await expect(nextSegment).toHaveCSS('outline-style', 'solid')

    const tabList = page.getByRole('tablist', { name: 'Task views' })
    const tabs = tabList.getByRole('tab')
    for (const tab of await tabs.all()) {
      await tab.click()
      await expect(tab).toHaveAttribute('aria-selected', 'true')
      await tab.evaluate(element => {
        const tabRect = element.getBoundingClientRect()
        const indicator = element.querySelector('[aria-hidden="true"]').getBoundingClientRect()
        const list = element.closest('[role="tablist"]').getBoundingClientRect()
        if (indicator.bottom !== list.bottom || indicator.left !== tabRect.left || indicator.right !== tabRect.right) {
          throw new Error(`Misaligned tab indicator: ${JSON.stringify({ indicator, tabRect, list })}`)
        }
      })
    }
    await audit(page)
    await assertClean(result)
    if (language === 'ru') return

    const checkbox = page.getByRole('checkbox', { name: 'Enable' })
    await checkbox.check()
    await checkbox.blur()
    assert.equal(await checkbox.locator('span').first().evaluate(element => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--accent)'
      element.append(probe)
      const same = getComputedStyle(element).borderTopColor === getComputedStyle(probe).color
      probe.remove()
      return same
    }), true)
    if (width === 390) {
      await assertNoOverflow(page)
      await page.setViewportSize({ width: 320, height: 900 })
      await assertNoOverflow(page)
      await page.setViewportSize({ width, height: 900 })
    }
    const meter = page.getByRole('group', { name: 'Task distribution' })
    const strip = meter.getByRole('button', { name: 'Ready', exact: true })
    const legend = meter.getByRole('button', { name: 'Ready 8' })
    await strip.click()
    await expect(legend).toHaveAttribute('aria-pressed', 'true')
    await legend.click()
    await expect(strip).toHaveAttribute('aria-pressed', 'false')
    await strip.press('Enter')
    await expect(legend).toHaveAttribute('aria-pressed', 'true')
    await legend.press('Space')
    await expect(strip).toHaveAttribute('aria-pressed', 'false')
    await page.getByRole('region', { name: 'Task table' }).focus()
    const first = page.getByRole('row', { name: /First task/ })
    const second = page.getByRole('row', { name: /Second task/ })
    const third = page.getByRole('row', { name: /Third task/ })
    await page.keyboard.press('ArrowDown')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('j')
    await expect(second).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('k')
    await expect(first).toHaveAttribute('aria-selected', 'true')
    const region = page.getByRole('region', { name: 'Task table' })
    for (const [key, code, row] of [['о', 'KeyJ', second], ['о', 'KeyJ', third], ['л', 'KeyK', second]]) {
      await region.dispatchEvent('keydown', { key, code, bubbles: true })
      await expect(row).toHaveAttribute('aria-selected', 'true')
    }
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Opened row')).toHaveText('two')
    for (const control of [page.getByRole('textbox', { name: 'Task name' }), page.getByRole('tab').first()]) {
      await control.focus()
      await control.dispatchEvent('keydown', { key: 'о', code: 'KeyJ', bubbles: true })
      await expect(second).toHaveAttribute('aria-selected', 'true')
    }
    await region.focus()
    await audit(page)
    await page.keyboard.press('Escape')
    await expect(second).toHaveAttribute('aria-selected', 'false')
    const icon = page.locator('[data-pui-themed-favicon]')
    await expect(icon).toHaveAttribute('href', /^data:image\/png/)
    const base = await icon.getAttribute('href')
    await page.getByRole('button', { name: 'Set count 7' }).click()
    await expect(page).toHaveTitle('(7) Operations')
    await expect(icon).not.toHaveAttribute('href', base)
    const badged = await icon.getAttribute('href')
    await page.evaluate(mode => { document.documentElement.dataset.theme = mode === 'dark' ? 'light' : 'dark' }, mode)
    await expect(icon).not.toHaveAttribute('href', badged)
    await page.getByRole('button', { name: 'Set count 120' }).click()
    await expect(page).toHaveTitle('(99+) Operations')
    await page.getByRole('button', { name: 'Set count 0' }).click()
    await expect(page).toHaveTitle('Operations')
    await audit(page)
    await assertClean(result)
  } finally { await context.close() }
}

async function checkTour(version, mode, width, screenshot = true) {
  if (mode === 'light' && width === 390) {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    try {
      const result = await newPage(context, { width, mode, tour: true })
      await result.page.getByRole('button', { name: 'Пропустить' }).click()
      await expect(result.page.getByRole('dialog')).toHaveCount(0)
      await result.page.reload()
      await expect(result.page.getByRole('main')).toBeVisible()
      await expect(result.page.getByRole('dialog')).toHaveCount(0)
      assert((await context.cookies()).some(cookie => decodeURIComponent(cookie.name) === 'platform-ui:setup-done'))
      await assertClean(result)
    } finally { await context.close() }
  }
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  try {
    const result = await newPage(context, { width, mode, tour: true })
    const { page } = result
    const setup = page.getByRole('dialog', { name: 'Настройте интерфейс' })
    await expect(setup).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(setup).toBeVisible()
    await setup.getByRole('radio', { name: /^EN/ }).click()
    const english = page.getByRole('dialog', { name: 'Set up your interface' })
    await expect(english).toBeVisible()
    await english.getByRole('radio', { name: /^RU/ }).click()
    await expect(setup).toBeVisible()
    await setup.getByRole('radio', { name: /^EN/ }).click()
    await english.getByRole('button', { name: 'Emerald' }).click()
    await english.getByRole('button', { name: /Time zone/ }).click()
    await english.getByRole('combobox', { name: 'Search time zone' }).fill('Asia/Tashkent')
    await english.getByRole('option', { name: /Asia\/Tashkent/ }).click()
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'emerald')
    await english.getByRole('radio', { name: mode === 'light' ? 'Dark' : 'Light' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode === 'light' ? 'dark' : 'light')
    await english.getByRole('radio', { name: mode === 'light' ? 'Light' : 'Dark' }).click()
    await audit(page)
    await english.getByRole('button', { name: 'Continue' }).click()
    const tour = page.locator('[data-slot="onboarding-tour"]')
    await expect(tour.getByText('Step 1 of 2')).toBeVisible()
    assert.equal(await page.evaluate(() => window.tourScroll.at(-1)), 'auto')
    assert((await context.cookies()).some(cookie => decodeURIComponent(cookie.name) === 'platform-ui:setup-done' && cookie.domain === '.platform.test'))
    await audit(page)
    const output = process.env.PLATFORM_BROWSER_EVIDENCE
    if (screenshot && output && version === '19') await page.screenshot({ path: join(output, `tour-${mode}-${width}.png`) })
    await page.locator('html').evaluate(element => { element.dataset.motion = 'full' })
    await page.keyboard.press('ArrowRight')
    await expect(tour.getByText('Step 2 of 2')).toBeVisible()
    assert.equal(await page.evaluate(() => window.tourScroll.at(-1)), 'smooth')
    await page.locator('html').evaluate(element => { delete element.dataset.motion })
    for (const viewport of [...new Set([width, 320, width === 390 ? 1440 : 390])]) {
      await page.setViewportSize({ width: viewport, height: 900 })
      await expect.poll(async () => {
        const box = await tour.boundingBox()
        const maskWidth = await page.locator('[data-slot="onboarding-tour-scrim"]').evaluate(element => {
          return [element.getBBox().width, document.documentElement.clientWidth]
        })
        return maskWidth[0] === maskWidth[1] && !!box &&
          box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport && box.y + box.height <= 900
      }).toBe(true)
    }
    await page.keyboard.press('ArrowLeft')
    await expect(tour.getByText('Step 1 of 2')).toBeVisible()
    await tour.getByRole('button', { name: 'Next' }).click()
    await tour.getByRole('button', { name: 'Done' }).click()
    await expect(tour).toHaveCount(0)
    await assertClean(result)

    const later = await newPage(context, { width, tour: true, feature: true })
    const hint = later.page.getByRole('dialog', { name: 'Review task history' })
    await expect(hint.getByText('New', { exact: true })).toBeVisible()
    await expect(hint.getByText(/^Step/)).toHaveCount(0)
    await audit(later.page)
    await hint.getByRole('button', { name: 'Got it' }).click()
    const account = later.page.getByRole('button', { name: /Operator/ })
    await account.click()
    await later.page.getByRole('button', { name: 'Interface tour' }).click()
    await expect(later.page.getByText('Step 1 of 2')).toBeVisible()
    await later.page.keyboard.press('Escape')
    await expect(account).toBeFocused()
    await assertClean(later)

    const sibling = await newPage(context, { width, host: 'two', tour: true, user: 'another' })
    await expect(sibling.page.getByText('Step 1 of 2')).toBeVisible()
    await expect(sibling.page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(sibling.page.locator('html')).toHaveAttribute('data-palette', 'emerald')
    await sibling.page.keyboard.press('Escape')
    await expect(sibling.page.getByLabel('Time zone preference')).toHaveText('Asia/Tashkent')
    await assertClean(sibling)
    if (width === 390) {
      const missing = await newPage(context, { width, tour: true, user: 'no-target', missing: true })
      await missing.page.getByRole('button', { name: /Operator/ }).click()
      await missing.page.getByRole('button', { name: 'Interface tour' }).click()
      await expect(missing.page.getByRole('button', { name: /Operator/ })).toHaveAttribute('aria-expanded', 'false')
      await missing.page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await expect(missing.page.locator('[data-slot="onboarding-tour"]')).toHaveCount(0)
      await assertClean(missing)
    }
    console.log(`React ${version} ${mode} ${width} onboarding, spotlight and shared preferences: PASS`)
  } finally { await context.close() }
}

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
    args: ['--host-resolver-rules=MAP *.platform.test 127.0.0.1', '--no-proxy-server'],
  })
  console.log(`Chromium ${browser.version()}`)
  for (const version of ['18', '19']) {
    directory = join(output, version)
    await build({
      root, configFile: false, logLevel: 'error', plugins,
      resolve: version === '18' ? {
        alias: {
          react: resolve(runtime18, 'react'),
          'react-dom': resolve(runtime18, 'react-dom'),
          ...(process.env.PLATFORM_BROWSER_CHARTS_ONLY ? { 'react-is': resolve(runtime18, 'react-is') } : {}),
        },
      } : {},
      build: { outDir: directory, emptyOutDir: true, assetsInlineLimit: 0 },
    })
    await writeFile(join(directory, 'axe.js'), axe)
    await writeFile(join(directory, 'mark.svg'), mark)
    for (const mode of ['light', 'dark']) {
      if (clearanceOnly) {
        for (const width of [360, 1440]) {
          await checkSaveBarClearance({ browser, newPage, assertClean, version, mode, width })
        }
        continue
      }
      if (process.env.PLATFORM_BROWSER_TOUR_ONLY) {
        for (const width of [390, 1440]) {
          for (const palette of ['copper', 'graphite']) {
            await checkTourDesign({ browser, newPage, audit, assertClean, version, mode, width, palette })
          }
          await checkTour(version, mode, width, false)
          if (mode === 'dark') await checkTourHandoff({ browser, newPage, audit, assertClean, version, mode, width })
        }
        continue
      }
      if (process.env.PLATFORM_BROWSER_RELEASE_ONLY) {
        for (const width of [360, 1280]) {
          await checkRelease({ browser, newPage, audit, assertClean, version, mode, width })
        }
        for (const width of [390, 1280]) {
          await checkDialogSaveBar({ browser, newPage, audit, assertClean, version, mode, width })
        }
        continue
      }
      if (process.env.PLATFORM_BROWSER_CHARTS_ONLY) {
        await checkChartResize({ browser, newPage, assertClean, version, mode })
        if (process.env.PLATFORM_BROWSER_CHARTS_ONLY === 'resize') continue
        for (const width of [320, 390, 1440]) {
          for (const language of ['ru', 'en']) {
            for (const nonce of [false, true]) {
              await checkCharts({ browser, newPage, audit, assertClean, version, mode, width, language, nonce })
            }
          }
        }
        continue
      }
      if (process.env.PLATFORM_BROWSER_TARGETS_ONLY) {
        for (const width of [320, 390, 768, 1440]) {
          for (const language of ['ru', 'en']) {
            await checkTargets({ browser, newPage, audit, assertClean, version, mode, width, language })
          }
        }
        continue
      }
      for (const width of [390, 1440]) {
        if (process.env.PLATFORM_BROWSER_PATCH_ONLY ||
          (!process.env.PLATFORM_BROWSER_SETUP_ONLY && !process.env.PLATFORM_BROWSER_FINAL_ONLY && !process.env.PLATFORM_BROWSER_REVIEW_ONLY && !process.env.PLATFORM_BROWSER_REGRESSION_ONLY)) {
          for (const language of ['ru', 'en']) {
            await checkPatch({ browser, newPage, audit, assertClean, version, mode, width, language })
          }
        }
        if (process.env.PLATFORM_BROWSER_PATCH_ONLY) continue
        if (width === 390 && (process.env.PLATFORM_BROWSER_REGRESSION_ONLY ||
          (!process.env.PLATFORM_BROWSER_SETUP_ONLY && !process.env.PLATFORM_BROWSER_FINAL_ONLY && !process.env.PLATFORM_BROWSER_REVIEW_ONLY))) {
          await checkRegressions({ browser, newPage, audit, assertClean, version, mode, width })
        }
        if (process.env.PLATFORM_BROWSER_REGRESSION_ONLY) continue
        if (process.env.PLATFORM_BROWSER_SETUP_ONLY || (!process.env.PLATFORM_BROWSER_FINAL_ONLY && !process.env.PLATFORM_BROWSER_REVIEW_ONLY)) {
          for (const language of ['ru', 'en']) {
            await checkSetup({ browser, newPage, audit, assertClean, version, mode, width, language })
          }
        }
        if (process.env.PLATFORM_BROWSER_SETUP_ONLY) continue
        if (!process.env.PLATFORM_BROWSER_FINAL_ONLY) {
          if (!process.env.PLATFORM_BROWSER_REVIEW_ONLY) {
            for (const language of ['ru', 'en']) {
              await checkControls(version, mode, width, language)
            }
            await checkTour(version, mode, width)
          }
          await checkReview({ browser, newPage, audit, assertClean, version, mode, width })
        }
        if (!process.env.PLATFORM_BROWSER_REVIEW_ONLY) {
          await checkFinal({ browser, newPage, audit, assertClean, version, mode, width })
        }
      }
    }
  }
} finally {
  await browser?.close()
  server.close()
  await rm(output, { recursive: true, force: true })
}
