import { readFileSync } from 'node:fs'
import { DEFAULT_CONTRAST, DEFAULT_PALETTE, generateTheme, palettes, parseTheme, serializeTheme, themeContrasts, themeTokens, themeTokensByContrast } from '@sintezza/platform-ui-core'
import { describe, expect, it } from 'vitest'
import { MOTION_DURATION } from './motion'

const tokensCss = readFileSync('packages/core/dist/tokens.css', 'utf8')
const baseCss = readFileSync('packages/ui/src/styles.css', 'utf8')
const tailwindThemeCss = readFileSync('packages/ui/src/tailwind-theme.css', 'utf8')

const modes = ['dark', 'light'] as const
const themeCases = palettes.flatMap(({ id }) =>
  modes.flatMap(mode => themeContrasts.map(level => {
    const palette = id === DEFAULT_PALETTE ? '' : `[data-palette='${id}']`
    const theme = mode === 'dark' ? '' : "[data-theme='light']"
    const contrast = level === DEFAULT_CONTRAST ? '' : `[data-contrast='${level}']`
    return { id, mode, level, selector: `:root${palette}${theme}${contrast}` }
  })),
)
const THEME_SELECTORS = themeCases.map(({ selector }) => selector)

const REQUIRED_TOKENS = [
  'bg', 'panel', 'panel2', 'hover', 'selected', 'line', 'line-strong',
  'text', 'muted', 'faint', 'accent', 'accent-text', 'accent-hover', 'accent-ink', 'focus',
  'ok', 'warn', 'danger', 'danger-text', 'info', 'unmg', 'shadow-color', 'topline',
] as const

const CONTENT_SURFACES = ['bg', 'panel', 'panel2', 'hover', 'selected'] as const
const SEMANTIC_TEXT = { ok: 'ok', warn: 'warn', info: 'info', danger: 'danger-text', unmg: 'unmg', accent: 'accent-text' } as const
const semanticColors = Object.keys(SEMANTIC_TEXT) as (keyof typeof SEMANTIC_TEXT)[]

type Rgb = readonly [number, number, number]

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function declarations(selector: string): Map<string, string> {
  const blocks = [...tokensCss.matchAll(new RegExp(`^${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`, 'gm'))]
  if (blocks.length === 0) {
    throw new Error(
      `CSS selector not found: ${selector}; source starts with ${JSON.stringify(tokensCss.slice(0, 120))}`,
    )
  }
  return new Map(
    blocks.flatMap(([, block]) =>
      [...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()] as const),
    ),
  )
}

function rgb(hex: string): Rgb {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ]
}

function luminance(hex: string): number {
  const linear = rgb(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4
  })
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

function contrast(foreground: string, background: string): number {
  const values = [luminance(foreground), luminance(background)].sort(
    (left, right) => right - left,
  )
  return (values[0] + 0.05) / (values[1] + 0.05)
}

function mix(foreground: string, background: string, opacity: number) {
  const ink = rgb(foreground)
  return '#' + rgb(background).map((channel, index) =>
    Math.round(channel * (1 - opacity) + ink[index] * opacity).toString(16).padStart(2, '0'),
  ).join('')
}

describe('palette surface contract', () => {
  it('derives control borders from the active surface tokens', () => {
    const defaults = declarations(':root')
    const high = declarations(":root[data-contrast='high']")
    expect(defaults.get('control-border')).toBe('var(--line)')
    expect(defaults.get('control-border-hover')).toContain('var(--line-strong)')
    expect(high.get('control-border')).toBe('color-mix(in srgb, var(--line-strong), var(--muted) 10%)')
    expect(high.get('control-border-hover')).toBe('color-mix(in srgb, var(--line-strong), var(--muted) 22%)')
    expect(declarations(":root[data-theme='light']").has('control-border')).toBe(false)
  })

  it('preserves all Orange tokens from 0.17.3', () => {
    const baseline = JSON.parse(readFileSync('packages/ui/test/fixtures/orange-0.17.3.json', 'utf8'))
    const orange = Object.fromEntries(themeContrasts.map(level => [level, themeTokensByContrast[level].orange]))
    expect(orange).toMatchObject(baseline)
  })

  it.each(themeCases)('$selector has strong primary text and panel boundaries', ({ id, mode, level }) => {
    const tokens = themeTokensByContrast[level][id][mode]
    for (const surface of ['bg', 'panel', 'panel2'] as const) {
      expect(contrast(tokens.text, tokens[surface]), surface).toBeGreaterThanOrEqual(7)
    }
    if (id !== 'orange') {
      expect(contrast(tokens['line-strong'], tokens.panel2)).toBeGreaterThanOrEqual(3)
    }
    // Orange keeps its historical Dark Soft and Balanced muted values.
    if (mode === 'dark' && (id !== 'orange' || level === 'high')) {
      expect(contrast(tokens.muted, tokens.panel)).toBeGreaterThanOrEqual(7)
    }
  })

  it.each(themeContrasts)('%s keeps the dark surface tints muted and distinguishable', level => {
    const paletteTokens = themeTokensByContrast[level]
    const tinted = ['cobalt', 'emerald', 'violet'] as const
    for (const role of ['bg', 'panel', 'panel2'] as const) {
      for (const id of tinted) {
        const channels = rgb(paletteTokens[id].dark[role])
        const low = Math.min(...channels)
        const high = Math.max(...channels)
        const saturation = (high - low) / (255 - Math.abs(high + low - 255))
        expect(saturation, `${id} ${role}`).toBeLessThanOrEqual(0.26)
        for (const { id: other } of palettes) {
          if (other === id) continue
          const reference = rgb(paletteTokens[other].dark[role])
          const distance = Math.hypot(...channels.map((channel, index) => channel - reference[index]))
          expect(distance, `${id} vs ${other} ${role}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    }
  })
})

describe('theme text contrast contract', () => {
  it.each(THEME_SELECTORS)('%s keeps text readable on semantic fills', (selector) => {
    const values = declarations(selector)
    for (const other of ['warn', 'ok', 'danger', 'unmg']) {
      expect(values.get('info')).not.toBe(values.get(other))
    }
    for (const token of semanticColors) {
      const match = tokensCss.match(new RegExp(`--${token}-soft:.*var\\(--${token}\\) (\\d+)%`))
      const opacity = Number(match?.[1]) / 100
      expect(opacity).toBeGreaterThan(0)
      expect(opacity).toBeLessThan(1)
      const foreground = values.get(SEMANTIC_TEXT[token])!
      for (const surface of CONTENT_SURFACES) {
        const background = values.get(surface)!
        const fill = mix(values.get(token)!, background, opacity)
        const threshold = selector.includes('light') && ['warn', 'danger', 'accent'].includes(token) ? 5 : 4.5
        expect(contrast(foreground, background), `${selector} ${token} on ${surface}`).toBeGreaterThanOrEqual(threshold)
        expect(contrast(foreground, fill), `${selector} ${token}-soft on ${surface}`).toBeGreaterThanOrEqual(threshold)
        if (token === 'danger') {
          expect(contrast(values.get(token)!, background), `${selector} danger indicator on ${surface}`).toBeGreaterThanOrEqual(3)
        }
      }
    }
  })

  it('exposes the info utilities and soft alias', () => {
    expect(tokensCss).toContain('--ui-info-soft: var(--info-soft);')
    expect(tailwindThemeCss).toContain('--color-info: var(--info);')
    expect(tailwindThemeCss).toContain('--color-info-soft: var(--info-soft);')
  })

  it.each(THEME_SELECTORS)('%s keeps dimmed meter controls at 3:1 or above', selector => {
    const tokens = declarations(selector)
    for (const surface of ['bg', 'panel']) {
      const background = tokens.get(surface)!
      for (const role of ['info', 'ok', 'warn', 'danger-text', 'unmg']) {
        const dimmed = mix(tokens.get(role)!, background, 0.70)
        expect(contrast(dimmed, background), `${selector} ${role} on ${surface}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it.each(themeCases)('$selector matches the exported token contract', ({ selector, id, mode, level }) => {
    const values = declarations(selector)
    for (const token of REQUIRED_TOKENS) {
      expect(values.get(token), `${selector} --${token}`).toBe(themeTokensByContrast[level][id][mode][token])
      expect(values.get(`ui-${token}`)).toBe(`var(--${token})`)
    }
  })

  it.each(THEME_SELECTORS)('%s keeps normal text at WCAG AA', (selector) => {
    const values = declarations(selector)

    expect(values.get('muted')).not.toBe(values.get('faint'))
    for (const token of ['text', 'muted', 'faint']) {
      const foreground = values.get(token)
      expect(foreground, `${selector} must define --${token} as a hex value`).toBeDefined()

      for (const surface of CONTENT_SURFACES) {
        const background = values.get(surface)
        expect(background, `${selector} must define --${surface} as a hex value`).toBeDefined()
        expect(
          contrast(foreground as string, background as string),
          `${selector} --${token} on --${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }

    for (const actionSurface of ['accent', 'accent-hover']) {
      expect(
        contrast(values.get('accent-ink') as string, values.get(actionSurface) as string),
        `${selector} --accent-ink on --${actionSurface}`,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(THEME_SELECTORS)('%s keeps focus distinguishable', (selector) => {
    const values = declarations(selector)
    for (const surface of CONTENT_SURFACES) {
      expect(contrast(values.get('focus')!, values.get(surface)!), `${selector} focus on ${surface}`).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(themeCases)('$selector meets WCAG 2.x contrast across panel surfaces, danger mix, and non-text UI boundaries', ({ selector, id, mode, level }) => {
    const tokens = themeTokensByContrast[level][id][mode]
    for (const surface of ['panel', 'panel2', 'selected'] as const) {
      for (const role of ['text', 'muted', 'faint', 'accent-text'] as const) {
        expect(
          contrast(tokens[role], tokens[surface]),
          `${selector} --${role} on --${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
    const dangerTint = mix(tokens.danger, tokens.panel, 0.15)
    expect(
      contrast(tokens['danger-text'], dangerTint),
      `${selector} --danger-text on color-mix(15% --danger, --panel)`,
    ).toBeGreaterThanOrEqual(4.5)
    expect(
      contrast(tokens['line-strong'], tokens.panel),
      `${selector} --line-strong on --panel`,
    ).toBeGreaterThanOrEqual(3.0)
    expect(
      contrast(tokens.focus, tokens.panel),
      `${selector} --focus on --panel`,
    ).toBeGreaterThanOrEqual(3.0)
  })

  it('maps Tailwind text-danger to --danger-text and meets >= 4.5:1 on 12% danger-soft across all theme combinations', () => {
    expect(tailwindThemeCss).toContain('--color-danger: var(--danger-text);')
    expect(tailwindThemeCss).toContain('--color-danger-soft: var(--danger-soft);')
    expect(themeCases).toHaveLength(30)

    for (const { selector, id, mode, level } of themeCases) {
      const tokens = themeTokensByContrast[level][id][mode]
      const dangerSoftOnPanel = mix(tokens.danger, tokens.panel, 0.12)
      expect(
        contrast(tokens['danger-text'], dangerSoftOnPanel),
        `${selector} --danger-text on color-mix(in srgb, var(--danger) 12%, var(--panel))`,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(themeCases)('$selector reserves pure white for the high contrast light panel', ({ selector, level, mode }) => {
    const values = declarations(selector)
    for (const token of REQUIRED_TOKENS) {
      if (token === 'shadow-color' && mode === 'dark') continue
      expect(values.get(token)).not.toBe('#000000')
      if (token !== 'panel' || mode !== 'light' || level !== 'high') expect(values.get(token)).not.toBe('#ffffff')
    }
  })

  it.each(palettes)('$id increases text contrast across the three levels', ({ id }) => {
    for (const mode of modes) for (const surface of CONTENT_SURFACES) {
      const [soft, balanced, high] = themeContrasts.map(level => {
        const values = themeTokensByContrast[level][id][mode]
        return contrast(values.text, values[surface])
      })
      expect(balanced).toBeGreaterThan(soft)
      expect(high).toBeGreaterThan(balanced)
      expect(themeTokens[id][mode]).toBe(themeTokensByContrast.balanced[id][mode])
    }
  })

})

const DARK_SELECTORS = THEME_SELECTORS.filter((s) => !s.includes("data-theme='light'"))
const LIGHT_SELECTORS = THEME_SELECTORS.filter((s) => s.includes("data-theme='light'"))

describe('shared elevation token contract', () => {
  it.each(DARK_SELECTORS)('%s uses a neutral black shadow', (selector) => {
    expect(declarations(selector).get('shadow-color')).toBe('#000000')
  })

  it('uses a contact shadow and a downward shadow with negative spread in both modes', () => {
    const dark = declarations(':root')
    const light = declarations(":root[data-theme='light']")
    const shape = /^0 ([1-9]\d*)px [1-9]\d*px color-mix\(in srgb, var\(--shadow-color\) (\d+)%, transparent\), 0 ([1-9]\d*)px [1-9]\d*px -[1-9]\d*px color-mix\(in srgb, var\(--shadow-color\) (\d+)%, transparent\)$/

    expect(dark.get('elevation-0')).toBe('none')
    expect(dark.get('shadow-floating')).toBe('var(--elevation-2)')
    for (const level of [1, 2, 3, 4]) {
      const token = 'elevation-' + level
      const darkShadow = (dark.get(token) ?? '').match(shape)
      const lightShadow = (light.get(token) ?? '').match(shape)
      if (!darkShadow || !lightShadow) throw new Error('Invalid layers for --' + token)

      const [darkValue, contactY, contactOpacity, ambientY, ambientOpacity] = darkShadow
      const [lightValue, , lightContactOpacity, , lightAmbientOpacity] = lightShadow
      expect(Number(ambientY)).toBeGreaterThan(Number(contactY))
      expect(lightValue.replace(/\d+%/g, '%')).toBe(darkValue.replace(/\d+%/g, '%'))
      expect(Number(lightContactOpacity)).toBeLessThan(Number(contactOpacity))
      expect(Number(lightAmbientOpacity)).toBeLessThan(Number(ambientOpacity))
    }
  })
})

describe('surface divider contract', () => {
  // Линия светлее заливки воспринимается как источник света, а не как край:
  // на периметре панели во весь экран это читалось обводкой вокруг
  // пол-страницы. На тёмных палитрах разделитель держится у заливки.
  it.each(themeCases.filter(({ mode }) => mode === 'dark'))('$selector keeps the divider close to the panel fill', ({ selector, id, level }) => {
    const values = declarations(selector)
    expect(
      contrast(values.get('line') as string, values.get('panel') as string),
      `${selector} --line against --panel`,
    ).toBeLessThanOrEqual(level === 'balanced' && id !== 'orange' ? 1.34 : 1.25)
  })

  // На светлых палитрах тот же перепад работает как шов, а не как свечение,
  // поэтому там достаточно требовать, чтобы линия была темнее заливки.
  it.each(LIGHT_SELECTORS)('%s draws the divider darker than the panel', (selector) => {
    const values = declarations(selector)
    expect(luminance(values.get('panel')!)).toBeGreaterThan(luminance(values.get('bg')!))
    expect(
      luminance(values.get('line') as string),
      `${selector} --line against --panel`,
    ).toBeLessThan(luminance(values.get('panel') as string))
  })

  // Спокойная линия покоя имеет смысл, только пока ховер и выделение остаются
  // заметным шагом от неё: иначе пропадает обратная связь на строках таблиц.
  it.each(THEME_SELECTORS)('%s keeps the strong divider a visible step up', (selector) => {
    const values = declarations(selector)
    expect(
      contrast(values.get('line-strong') as string, values.get('line') as string),
      `${selector} --line-strong against --line`,
    ).toBeGreaterThanOrEqual(1.2)
  })
})

describe('shared motion token contract', () => {
  it('uses the same short durations in CSS and JS', () => {
    for (const kind of ['fast', 'state', 'feedback'] as const) {
      const match = tokensCss.match(new RegExp(`--motion-${kind}:\\s*(\\d+)ms`))
      expect(Number(match?.[1])).toBeCloseTo(MOTION_DURATION[kind] * 1_000)
    }
  })

  it('keeps control feedback free from theme delay or spatial movement', () => {
    const feedbackRule = baseCss.match(/\.ui-control-feedback,([^{}]*)\{([^}]*)\}/)?.[2]
    expect(feedbackRule).toBeDefined()
    expect(feedbackRule).toContain('transition-delay: 0ms')
    expect(feedbackRule).not.toMatch(/(?:transform|translate|scale|rotate|--motion-theme)/)
    expect(baseCss).not.toMatch(/transition-delay:\s*[1-9]/)
    expect(baseCss).not.toContain('--motion-theme')
  })

  it('preserves reduced-motion colour feedback instead of globally erasing state changes', () => {
    const reducedRule = tailwindThemeCss.slice(tailwindThemeCss.indexOf('@custom-variant ui-motion-reduce'))
      .split('@custom-variant ui-motion-full')[0]
    expect(reducedRule).toContain(":root[data-motion='reduced']")
    expect(reducedRule).toContain(":root:not([data-motion='full'])")
    expect(reducedRule).toContain('@media (prefers-reduced-motion: reduce)')
    expect(baseCss).toContain('@variant ui-motion-reduce { animation: none; }')
    expect(baseCss).not.toContain('0.01ms')
    expect(reducedRule).not.toMatch(/\*::before|transition-duration/)
  })

  it('loops the segmented meter shimmer and hides it with reduced motion', () => {
    const shimmer = baseCss.slice(baseCss.indexOf('.ui-meter-shimmer {'), baseCss.indexOf('--ui-save-bar-bottom:'))
    expect(shimmer).toContain('overflow: hidden;')
    expect(shimmer).toMatch(/&::after\s*\{[^{}]*animation: ui-shimmer 2\.4s ease-in-out infinite;/)
    expect(shimmer).toMatch(/@variant ui-motion-reduce\s*\{\s*&::after \{ display: none; \}/)
  })

  it('only fades the selected tab panel and disables the fade with reduced motion', () => {
    expect(baseCss).toMatch(/\.ui-tabs-content\[data-state='active'\]\s*\{\s*animation: ui-tabs-in 110ms var\(--ease-feedback\);\s*\}/)
    expect(baseCss).toMatch(/@keyframes ui-tabs-in\s*\{\s*from \{ opacity: 0\.92; \}\s*to \{ opacity: 1; \}\s*\}/)
    expect(baseCss).toMatch(/\.ui-tabs-content\[data-state='active'\][^{]*\{\s*@variant ui-motion-reduce \{ animation: none;/)
  })
})

describe('custom OKLCH themes', () => {
  const customCases = modes.flatMap(mode => themeContrasts.map(level => ({ mode, level })))
  it.each(customCases)('meets WCAG AA in $mode/$level for the hue range and RGB extremes', ({ mode, level }) => {
    const accents = [
      ...Array.from({ length: 360 }, (_, hue) => hue),
      '#000000', '#ffffff', '#808080', '#00ffff', '#ff00ff', '#ffff00', '#ff0000', '#00ff00', '#0000ff',
    ]
    for (const accent of accents) for (const tintSurfaces of [false, true]) {
      const tokens = generateTheme({ accent, tintSurfaces, mode, contrast: level })
      const key = `${mode}/${level} ${accent} tinted=${tintSurfaces}`
      for (const other of ['warn', 'ok', 'danger', 'unmg'] as const) {
        expect(tokens.info).not.toBe(tokens[other])
      }
      for (const surface of ['accent', 'accent-hover'] as const) {
        expect(contrast(tokens['accent-ink'], tokens[surface]), key).toBeGreaterThanOrEqual(4.5)
      }
      for (const surface of CONTENT_SURFACES) {
        const background = tokens[surface]
        for (const role of ['text', 'muted', 'faint'] as const) {
          expect(contrast(tokens[role], background), `${key} ${role} on ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
        for (const role of semanticColors) {
          const foreground = tokens[SEMANTIC_TEXT[role]]
          const opacity = role === 'accent' ? .11 : role === 'unmg' ? .10 : .12
          const soft = mix(tokens[role], background, opacity)
          expect(contrast(foreground, background), `${key} ${role} on ${surface}`).toBeGreaterThanOrEqual(4.5)
          expect(contrast(foreground, soft), `${key} ${role}-soft on ${surface}`).toBeGreaterThanOrEqual(4.5)
        }
      }
      for (const role of ['text', 'muted', 'faint', 'ok', 'warn', 'danger', 'danger-text', 'info', 'shadow-color'] as const) {
        expect(tokens[role]).toBe(themeTokensByContrast[level].signal[mode][role])
      }
      expect(contrast(tokens['line-strong'], tokens.panel), `${key} line-strong on panel`).toBeGreaterThanOrEqual(3.0)
      if (level === 'high') {
        const border = mix(tokens.muted, tokens['line-strong'], 0.1)
        for (const surface of ['bg', 'panel', 'panel2'] as const) {
          expect(contrast(border, tokens[surface]), `${key} control border on ${surface}`).toBeGreaterThanOrEqual(3)
        }
      }
    }
  })

  it.each(modes)('carries all three contrast levels through the custom %s surfaces', (mode) => {
    for (const tintSurfaces of [false, true]) {
      const ratios = themeContrasts.map(level => {
        const values = generateTheme({ accent: 140, tintSurfaces, mode, contrast: level })
        return contrast(values.text, values.panel)
      })
      expect(ratios[0]).toBeLessThan(ratios[1])
      expect(ratios[1]).toBeLessThan(ratios[2])
    }
    expect(generateTheme({ accent: 140, mode })).toEqual(generateTheme({ accent: 140, mode, contrast: 'balanced' }))
  })

  it('round-trips canonical hex and normalized hue, and rejects invalid imports', () => {
    expect(serializeTheme({ accent: '#ABC', tintSurfaces: true })).toBe('pui1:#aabbcc:1')
    expect(parseTheme(serializeTheme({ accent: -30 }))).toEqual({ accent: 330, tintSurfaces: false })
    expect(parseTheme(' pui1:#38b88d:1 ')).toEqual({ accent: '#38b88d', tintSurfaces: true })
    for (const value of ['pui2:#38b88d:1', 'pui1:#38b88d:2', 'pui1:360:0', 'pui1:red:0', 'pui1:#ff:0']) {
      expect(parseTheme(value)).toBeNull()
    }
    expect(() => generateTheme({ accent: Infinity, mode: 'dark' })).toThrow(RangeError)
  })
})

describe('chart contrast', () => {
  function checkChartContrast(tokens: Readonly<Record<string, string>>) {
    for (const tone of ['1', '2', '3', '4', '5', 'positive', 'negative', 'warning']) {
      expect(contrast(tokens[`chart-${tone}`], tokens.panel), tone).toBeGreaterThanOrEqual(3)
    }
    expect(contrast(tokens['chart-axis'], tokens.panel)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(tokens['chart-tooltip-fg'], tokens['chart-tooltip-bg'])).toBeGreaterThanOrEqual(4.5)
  }

  it.each(themeCases)('$selector exposes readable chart colors', ({ selector }) => {
    const values = declarations(selector)
    for (const key of ['1', '2', '3', '4', '5', 'positive', 'negative', 'warning', 'grid', 'axis', 'cursor', 'tooltip-bg', 'tooltip-border', 'tooltip-fg']) {
      expect(values.get(`ui-chart-${key}`)).toBe(`var(--chart-${key})`)
    }
    checkChartContrast(Object.fromEntries(values))
  })

  it.each(modes)('generates readable chart colors for custom %s palettes', mode => {
    for (const contrast of themeContrasts) {
      for (const accent of ['#000000', '#ffffff', '#f60', 155, 275]) {
        const tokens = generateTheme({ accent, mode, contrast, tintSurfaces: true })
        checkChartContrast(tokens)
        expect(tokens['chart-1']).toBe(tokens['accent-text'])
      }
    }
  })
})
