const balancedLight = { bg: '#f4f3f0', panel: '#fdfdfc' } as const
const highLight = { bg: '#f6f6f5', panel: '#ffffff' } as const

const softThemeTokens = {
  signal: {
    dark: {
      bg: '#1d2023', panel: '#25292d', panel2: '#2d3237',
      hover: '#34393e', line: '#33383d', selected: '#363c42',
      'line-strong': '#818993', text: '#cfd3d8', muted: '#b2b7be',
      faint: '#a4abb3', accent: '#aab3bd', 'accent-ink': '#171717',
      unmg: '#b7b7b7', topline: '#333434', 'shadow-color': '#000000',
      'accent-text': '#bcc2c7', 'accent-hover': '#b9bfc4', focus: '#a8afb5',
      info: '#91c5f7', ok: '#88cbaa', warn: '#d9b87b', danger: '#f5a49c',
      'danger-text': '#f5aaa2',
    },
    light: {
      bg: '#e5e8eb', panel: '#f6f8fa', panel2: '#e9edf0',
      hover: '#e4e8ec', line: '#ccd3da', selected: '#dce2e7',
      'line-strong': '#7d8691', text: '#414952', muted: '#4f5965',
      faint: '#5a6471', accent: '#3e4b56', 'accent-ink': '#fbf9f6',
      unmg: '#555149', topline: '#fdfdfc', 'shadow-color': '#777067',
      'accent-text': '#2f3a43', 'accent-hover': '#2c353d', focus: '#3e4c57',
      info: '#174e80', ok: '#195b3e', warn: '#6c480a', danger: '#8f2d27',
      'danger-text': '#8f2d27',
    },
  },
  cobalt: {
    dark: {
      bg: '#1c222b', panel: '#242c36', panel2: '#2b3541',
      hover: '#303b49', line: '#303b4a', selected: '#2e3c50',
      'line-strong': '#7e8da3', text: '#cdd4df', muted: '#b1bdcf',
      faint: '#a0adc0', accent: '#7897cb', 'accent-ink': '#171717',
      unmg: '#b7b7b7', topline: '#333434', 'shadow-color': '#000000',
      'accent-text': '#a0b7df', 'accent-hover': '#8ba6d6', focus: '#8fa7d3',
      info: '#91c5f7', ok: '#97d4b7', warn: '#e0c081', danger: '#f7b2ab',
      'danger-text': '#f7b2ab',
    },
    light: {
      bg: '#e4e9f1', panel: '#f4f8fd', panel2: '#e6edf6',
      hover: '#e0e8f4', line: '#c5d2e4', selected: '#d5e1f3',
      'line-strong': '#7687a1', text: '#3c4656', muted: '#4a586d',
      faint: '#51617a', accent: '#355a9c', 'accent-ink': '#fbf9f6',
      unmg: '#555149', topline: '#fdfdfc', 'shadow-color': '#777067',
      'accent-text': '#274885', 'accent-hover': '#2b4c88', focus: '#3d62a4',
      info: '#174e80', ok: '#195b3e', warn: '#6c480a', danger: '#8e2d27',
      'danger-text': '#8e2d27',
    },
  },
  orange: {
    dark: {
      bg: '#1e1f1f',
      panel: '#242626',
      panel2: '#2a2d2d',
      hover: '#313535',
      selected: '#383a39',
      line: '#303333',
      'line-strong': '#6e7372',
      text: '#cccac6',
      muted: '#aaa69e',
      faint: '#a7a49c',
      accent: '#d98b52',
      'accent-text': '#efb68b',
      'accent-hover': '#e19a62',
      'accent-ink': '#2a1e16',
      focus: '#c69370',
      info: '#91c5f7', ok: '#87c8a7',
      warn: '#d4b476',
      danger: '#f4a199',
      'danger-text': '#f4a199',
      unmg: '#b8b3ab',
      'shadow-color': '#000000',
      topline: '#34322d',
    },
    light: {
      bg: '#e8e6e2',
      panel: '#f8f7f4',
      panel2: '#efede9',
      hover: '#eae7e1',
      selected: '#e4d9cf',
      line: '#d4d0c8',
      'line-strong': '#918c82',
      text: '#46413a',
      muted: '#555149',
      faint: '#655e54',
      accent: '#9b4b1f',
      'accent-text': '#7a3915',
      'accent-hover': '#863f19',
      'accent-ink': '#fbf9f6',
      focus: '#8f4d28',
      info: '#174e80', ok: '#19593e',
      warn: '#68460b',
      danger: '#8b2c26',
      'danger-text': '#8b2c26',
      unmg: '#555149',
      'shadow-color': '#777067',
      topline: '#fdfdfc',
    },
  },
  emerald: {
    dark: {
      bg: '#19251f', panel: '#222c27', panel2: '#2b3630',
      hover: '#2e3b35', line: '#2e3b35', selected: '#2b4138',
      'line-strong': '#7e8e86', text: '#cdd8d2', muted: '#b0c1b8',
      faint: '#a0b2a8', accent: '#57b895', 'accent-ink': '#171717',
      unmg: '#b7b7b7', topline: '#333434', 'shadow-color': '#000000',
      'accent-text': '#83d2b6', 'accent-hover': '#68c4a4', focus: '#72c7aa',
      info: '#91c5f7', ok: '#a8d9b2', warn: '#e8cb91', danger: '#fac2bb',
      'danger-text': '#fac2bb',
    },
    light: {
      bg: '#e3ece7', panel: '#f4f9f6', panel2: '#e7f0eb',
      hover: '#e0ede7', line: '#c4d8ce', selected: '#d3e7dd',
      'line-strong': '#728a7e', text: '#3d4a44', muted: '#465b51',
      faint: '#53685e', accent: '#256c54', 'accent-ink': '#fbf9f6',
      unmg: '#555149', topline: '#fdfdfc', 'shadow-color': '#777067',
      'accent-text': '#09503d', 'accent-hover': '#064735', focus: '#106d56',
      info: '#174e80', ok: '#205c3c', warn: '#6a470d', danger: '#8c282c',
      'danger-text': '#8c282c',
    },
  },
  violet: {
    dark: {
      bg: '#231f2b', panel: '#2a2632', panel2: '#322d3b',
      hover: '#3a3345', line: '#3a3345', selected: '#3d344e',
      'line-strong': '#91859f', text: '#d7d0e1', muted: '#bcb3ce',
      faint: '#aea3c0', accent: '#9f89c8', 'accent-ink': '#171717',
      unmg: '#b7b7b7', topline: '#333434', 'shadow-color': '#000000',
      'accent-text': '#bca8dd', 'accent-hover': '#ad98d3', focus: '#b09ad5',
      info: '#91c5f7', ok: '#97d4b7', warn: '#e0c081', danger: '#f7b2ab',
      'danger-text': '#f7b2ab',
    },
    light: {
      bg: '#eae5f2', panel: '#f8f5fc', panel2: '#ede7f5',
      hover: '#e8e0f3', line: '#cfc4e1', selected: '#e1d7f0',
      'line-strong': '#86769f', text: '#483d57', muted: '#584e6c',
      faint: '#625475', accent: '#65499f', 'accent-ink': '#fbf9f6',
      unmg: '#555149', topline: '#fdfdfc', 'shadow-color': '#777067',
      'accent-text': '#542986', 'accent-hover': '#512b81', focus: '#6b419e',
      info: '#174e80', ok: '#195b3e', warn: '#67430b', danger: '#862820',
      'danger-text': '#862820',
    },
  },
} as const

export const themeTokens = {
  signal: {
    dark: {
      ...softThemeTokens.signal.dark,
      bg: '#15171a', panel: '#1d2024', panel2: '#25292e',
      hover: '#2b3036', line: '#2d3238', selected: '#32373e',
      'line-strong': '#777f89', text: '#e1e3e6', muted: '#a8adb5',
      faint: '#9da5af', accent: '#b8c0c8', 'accent-text': '#c4c9ce',
      'accent-hover': '#c0c6cb', focus: '#b0b7bd', ok: '#76c79f',
      warn: '#dfb35f', danger: '#e47e82', 'danger-text': '#f3989d',
    },
    light: {
      ...softThemeTokens.signal.light,
      bg: '#eff1f3', panel: '#fbfcfd', panel2: '#e8ecef',
      hover: '#e4e9ed', line: '#cfd5dc', selected: '#dde3e9',
      'line-strong': '#7d8691', text: '#24292f', muted: '#4a525c',
      faint: '#56616d', accent: '#39444d',
    },
  },
  cobalt: {
    dark: {
      ...softThemeTokens.cobalt.dark,
      bg: '#141921', panel: '#1b222d', panel2: '#222b38',
      hover: '#263141', line: '#2b3647', selected: '#26354b',
      'line-strong': '#74849f', text: '#dfe4ec', muted: '#a4afc0',
      faint: '#97a6be', accent: '#7aa2e3', 'accent-text': '#acc2ec',
      'accent-hover': '#8eace1', focus: '#98b3e2', ok: '#76cba1',
      warn: '#e3b76d', danger: '#e78386', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.cobalt.light,
      bg: '#edf1f7', panel: '#fafcff', panel2: '#e4ebf5',
      hover: '#e0e9f5', line: '#c7d3e5', selected: '#d8e4f5',
      'line-strong': '#7687a1', text: '#1f2937', muted: '#46546a',
      faint: '#51617a', accent: '#30589c',
    },
  },
  orange: {
    dark: {
      ...softThemeTokens.orange.dark,
      bg: '#181919', panel: '#202121', panel2: '#282a29', hover: '#2d2e2c', selected: '#322d27',
      line: '#2d2f2e', 'line-strong': '#6f716f', topline: '#38322b',
      text: '#e2e0dc', muted: '#a7a39a', faint: '#99958c',
      accent: '#db8948', 'accent-text': '#eda870', 'accent-hover': '#e79c60', 'accent-ink': '#211710',
      focus: '#e7a271', ok: '#5fb889', warn: '#dca856', danger: '#df6b70', 'danger-text': '#f18d93',
    },
    light: {
      ...softThemeTokens.orange.light, ...balancedLight,
      panel2: '#f3f0eb', hover: '#eee9e2', selected: '#e9ded2',
      text: '#332b24', muted: '#4e453b', faint: '#5f574c',
    },
  },
  emerald: {
    dark: {
      ...softThemeTokens.emerald.dark,
      bg: '#131b18', panel: '#1a2420', panel2: '#212e29',
      hover: '#26352e', line: '#2a3a34', selected: '#233b32',
      'line-strong': '#73867e', text: '#dee6e2', muted: '#a1b2aa',
      faint: '#9aaca3', accent: '#52c098', 'accent-text': '#82d7b8',
      'accent-hover': '#64caa6', focus: '#74d0b1', ok: '#78ce94',
      warn: '#dfb362', danger: '#e78286', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.emerald.light,
      bg: '#edf4f1', panel: '#fafdfb', panel2: '#e4efe9',
      hover: '#e0eee7', line: '#c6dbd2', selected: '#d6ebe1',
      'line-strong': '#728a7e', text: '#1e2d27', muted: '#445b51',
      faint: '#4c6258', accent: '#1d6b50',
    },
  },
  violet: {
    dark: {
      ...softThemeTokens.violet.dark,
      bg: '#191620', panel: '#221e2b', panel2: '#2a2535',
      hover: '#312a3e', line: '#352f42', selected: '#362d49',
      'line-strong': '#847894', text: '#e4e0ec', muted: '#aea7bd',
      faint: '#a79bb8', accent: '#ab8fe0', 'accent-text': '#c7b1ea',
      'accent-hover': '#b49ce0', focus: '#bda5e5', ok: '#80cda7',
      warn: '#e3b76d', danger: '#e78386', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.violet.light,
      bg: '#f2eff7', panel: '#fcfbfe', panel2: '#ebe6f4',
      hover: '#e8e1f3', line: '#d3cbe3', selected: '#e2d9f3',
      'line-strong': '#86769f', text: '#2a2338', muted: '#544a68',
      faint: '#5d5072', accent: '#6346a3',
    },
  },
} as const

const highThemeTokens = {
  signal: {
    dark: {
      ...themeTokens.signal.dark,
      bg: '#101214', panel: '#181b1e', panel2: '#202428',
      hover: '#262b30', line: '#272c32', selected: '#2c333b',
      'line-strong': '#85909d', text: '#f3f5f7', muted: '#c7ced6',
      faint: '#adb6c1', accent: '#c7cdd2', 'accent-text': '#dce1e5',
      'accent-hover': '#d6dbe0', focus: '#c7cfd5', ok: '#70d4a0',
      warn: '#f5c670', danger: '#f58288', 'danger-text': '#fb959b',
    },
    light: {
      ...themeTokens.signal.light,
      bg: '#f3f5f7', panel: '#ffffff', panel2: '#eaf0f4',
      hover: '#e2e9ef', line: '#cbd4dc', selected: '#d9e2eb',
      'line-strong': '#79848f', text: '#161d25', muted: '#373f49',
      faint: '#4b5663', accent: '#273847', 'accent-hover': '#182b3c',
    },
  },
  cobalt: {
    dark: {
      ...themeTokens.cobalt.dark,
      bg: '#0f1419', panel: '#161b24', panel2: '#1d2630',
      hover: '#212c38', line: '#222d3b', selected: '#233148',
      'line-strong': '#7e92b2', text: '#eff4fc', muted: '#c5d1e4',
      faint: '#a8b8d2', accent: '#8aace6', 'accent-text': '#b7cdf3',
      'accent-hover': '#a1beec', focus: '#aac4ec', ok: '#76d3a2',
      warn: '#f4c56a', danger: '#f5848a', 'danger-text': '#fa999f',
    },
    light: {
      ...themeTokens.cobalt.light,
      bg: '#eff4fb', panel: '#ffffff', panel2: '#e8effa',
      hover: '#dfebfa', line: '#c3d0e4', selected: '#d1dff6',
      'line-strong': '#70829e', text: '#111c2c', muted: '#344259',
      faint: '#485974', accent: '#274c8b', 'accent-hover': '#1b376a',
    },
  },
  orange: {
    dark: {
      ...themeTokens.orange.dark,
      bg: '#111110', panel: '#191918', panel2: '#21211f', hover: '#252421', selected: '#2a241d',
      line: '#252523', 'line-strong': '#797066', topline: '#3e3328',
      text: '#f4f2ee', muted: '#c7beb2', faint: '#a99e91',
      accent: '#efa05c', 'accent-text': '#f8bd8c', 'accent-hover': '#f7b578',
      focus: '#ffbc87', ok: '#52c987', warn: '#f0bc4d', danger: '#f05b63', 'danger-text': '#ff858d',
    },
    light: {
      ...themeTokens.orange.light, ...highLight,
      panel2: '#f3eee7', hover: '#eee7de', selected: '#e9dacb', 'line-strong': '#948476',
      text: '#211912', muted: '#42362c', faint: '#5b4a3e', accent: '#823b15', 'accent-hover': '#682c0e',
    },
  },
  emerald: {
    dark: {
      ...themeTokens.emerald.dark,
      bg: '#0e1711', panel: '#141d19', panel2: '#1b2621',
      hover: '#1e2d26', line: '#212f29', selected: '#20362c',
      'line-strong': '#7f958a', text: '#eff7f2', muted: '#c4d6cb',
      faint: '#a8beb2', accent: '#67caa5', 'accent-text': '#96e0c3',
      'accent-hover': '#7bd5b3', focus: '#87d9ba', ok: '#79d69a',
      warn: '#f2c56a', danger: '#f48388', 'danger-text': '#fa969b',
    },
    light: {
      ...themeTokens.emerald.light,
      bg: '#f0f7f3', panel: '#ffffff', panel2: '#e7f2ec',
      hover: '#ddebe4', line: '#bfd8cc', selected: '#cde8da',
      'line-strong': '#6b8577', text: '#11221a', muted: '#31483d',
      faint: '#40584d', accent: '#064634', 'accent-hover': '#053829',
    },
  },
  violet: {
    dark: {
      ...themeTokens.violet.dark,
      bg: '#17121d', panel: '#1b1722', panel2: '#231d2e',
      hover: '#282137', line: '#2b2437', selected: '#312741',
      'line-strong': '#9385aa', text: '#f6f1fd', muted: '#d2c8e3',
      faint: '#b9abcc', accent: '#b49bdf', 'accent-text': '#d4c0f1',
      'accent-hover': '#c4ade8', focus: '#ccb5ed', ok: '#82d4ac',
      warn: '#f4c56a', danger: '#f5848a', 'danger-text': '#fa999f',
    },
    light: {
      ...themeTokens.violet.light,
      bg: '#f6f2fb', panel: '#ffffff', panel2: '#efe8f8',
      hover: '#e7def5', line: '#cec1e2', selected: '#dcd0f2',
      'line-strong': '#7e6c99', text: '#1c1429', muted: '#40354f',
      faint: '#524363', accent: '#50247f', 'accent-hover': '#3e1a65',
    },
  },
} as const

export const themeContrasts = ['soft', 'balanced', 'high'] as const
export type ThemeContrast = (typeof themeContrasts)[number]
export const DEFAULT_CONTRAST = 'balanced'

export const themeTokensByContrast = {
  soft: softThemeTokens,
  balanced: themeTokens,
  high: highThemeTokens,
} as const

export type PaletteId = keyof typeof themeTokens
export type ThemeMode = 'dark' | 'light'
export type ThemePreference = ThemeMode | 'system'

export const DEFAULT_PALETTE: PaletteId = 'signal'

export const palettes: readonly { id: PaletteId; label: string }[] = [
  { id: 'signal', label: 'Mono' },
  { id: 'cobalt', label: 'Cobalt' },
  { id: 'orange', label: 'Orange' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'violet', label: 'Violet' },
]

export function chartTokensFor(
  tokens: Record<keyof typeof softThemeTokens.signal.dark, string>,
  mode: ThemeMode,
  level: ThemeContrast,
  palette: PaletteId = DEFAULT_PALETTE,
) {
  const [second, third, fourth, fifth] = palettes
    .filter(({ id }) => id !== palette)
    .map(({ id }) => themeTokensByContrast[level][id][mode]['accent-text'])
  return {
    'chart-1': tokens['accent-text'],
    'chart-2': second,
    'chart-3': third,
    'chart-4': fourth,
    'chart-5': fifth,
    'chart-positive': tokens.ok,
    'chart-negative': tokens['danger-text'],
    'chart-warning': tokens.warn,
    'chart-grid': tokens.line,
    'chart-axis': tokens.text,
    'chart-cursor': tokens['line-strong'],
    'chart-tooltip-bg': tokens.panel2,
    'chart-tooltip-border': tokens['line-strong'],
    'chart-tooltip-fg': tokens.text,
  }
}
