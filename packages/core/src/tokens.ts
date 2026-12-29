const balancedLight = { bg: '#f4f3f0', panel: '#fdfdfc' } as const
const highLight = { bg: '#f6f6f5', panel: '#ffffff' } as const

const neutralSurfaces = {
  soft: {
    dark: {
      bg: '#1e1f1f', panel: '#242626', panel2: '#2a2b2b', hover: '#313232',
      line: '#303131', 'line-strong': '#727474', topline: '#333434',
      text: '#cccccc', muted: '#b2b2b2', faint: '#a8a8a8', unmg: '#b7b7b7',
      'accent-ink': '#171717', 'shadow-color': '#000000',
    },
    light: {
      bg: '#e8e6e2', panel: '#f8f7f4', panel2: '#efede9', hover: '#eae7e1',
      line: '#d4d0c8', 'line-strong': '#888478', topline: '#fdfdfc',
      text: '#46413a', muted: '#555149', faint: '#655e54', unmg: '#555149',
      'accent-ink': '#fbf9f6', 'shadow-color': '#777067',
    },
  },
  balanced: {
    dark: {
      bg: '#181919', panel: '#202121', panel2: '#282929', hover: '#2d2e2e',
      line: '#2c2d2d', 'line-strong': '#707171', topline: '#333434',
      text: '#dfdfde', muted: '#adadad', faint: '#a0a0a0', unmg: '#b7b7b7',
      'accent-ink': '#171717', 'shadow-color': '#000000',
    },
    light: {
      ...balancedLight,
      panel2: '#f3f0eb', hover: '#eee9e2',
      line: '#d4d0c8', 'line-strong': '#888478', topline: '#fdfdfc',
      text: '#332b24', muted: '#4e453b', faint: '#5f574c', unmg: '#555149',
      'accent-ink': '#fbf9f6', 'shadow-color': '#777067',
    },
  },
  high: {
    dark: {
      bg: '#111111', panel: '#191919', panel2: '#212121', hover: '#252525',
      line: '#252525', 'line-strong': '#767676', topline: '#383838',
      text: '#f3f3f3', muted: '#c4c4c4', faint: '#ababab', unmg: '#b7b7b7',
      'accent-ink': '#171717', 'shadow-color': '#000000',
    },
    light: {
      ...highLight,
      panel2: '#f3eee7', hover: '#eee7de',
      line: '#d4d0c8', 'line-strong': '#847d73', topline: '#fdfdfc',
      text: '#211912', muted: '#42362c', faint: '#54463b', unmg: '#555149',
      'accent-ink': '#fbf9f6', 'shadow-color': '#777067',
    },
  },
} as const

const softThemeTokens = {
  signal: {
    dark: {
      ...neutralSurfaces.soft.dark,
      selected: '#383a3c',
      accent: '#acb2b7', 'accent-text': '#bcc2c7', 'accent-hover': '#b9bfc4',
      focus: '#a8afb5',
      ok: '#88cbaa', warn: '#d7b679', danger: '#f5a49c', 'danger-text': '#f5a49c',
    },
    light: {
      ...neutralSurfaces.soft.light,
      selected: '#e1e2df',
      accent: '#39444d', 'accent-text': '#2f3a43', 'accent-hover': '#2c353d',
      focus: '#3e4c57',
      ok: '#195b3e', warn: '#6e4a0c', danger: '#8f2d27', 'danger-text': '#8f2d27',
    },
  },
  cobalt: {
    dark: {
      ...neutralSurfaces.soft.dark,
      selected: '#373a3d',
      accent: '#7897cb', 'accent-text': '#a0b7df', 'accent-hover': '#8ba6d6',
      focus: '#8fa7d3',
      ok: '#97d4b7', warn: '#e0c081', danger: '#f7b2ab', 'danger-text': '#f7b2ab',
    },
    light: {
      ...neutralSurfaces.soft.light,
      selected: '#e0e3e7',
      accent: '#355a9c', 'accent-text': '#274885', 'accent-hover': '#2b4c88',
      focus: '#3d62a4',
      ok: '#195b3e', warn: '#6e4a0c', danger: '#8e2d27', 'danger-text': '#8e2d27',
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
      ok: '#87c8a7',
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
      ok: '#19593e',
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
      ...neutralSurfaces.soft.dark,
      selected: '#373a39',
      accent: '#57b895', 'accent-text': '#83d2b6', 'accent-hover': '#68c4a4',
      focus: '#72c7aa',
      ok: '#a8d9b2', warn: '#e8cb91', danger: '#fac2bb', 'danger-text': '#fac2bb',
    },
    light: {
      ...neutralSurfaces.soft.light,
      selected: '#dfe5df',
      accent: '#075842', 'accent-text': '#09503d', 'accent-hover': '#064735',
      focus: '#106d56',
      ok: '#205c3c', warn: '#6a470d', danger: '#8c282c', 'danger-text': '#8c282c',
    },
  },
  violet: {
    dark: {
      ...neutralSurfaces.soft.dark,
      selected: '#3b383d',
      accent: '#9f89c8', 'accent-text': '#bca8dd', 'accent-hover': '#ad98d3',
      focus: '#b09ad5',
      ok: '#97d4b7', warn: '#e0c081', danger: '#f7b2ab', 'danger-text': '#f7b2ab',
    },
    light: {
      ...neutralSurfaces.soft.light,
      selected: '#e3dfe7',
      accent: '#62369a', 'accent-text': '#542986', 'accent-hover': '#512b81',
      focus: '#6b419e',
      ok: '#195b3e', warn: '#68440c', danger: '#862820', 'danger-text': '#862820',
    },
  },
} as const

export const themeTokens = {
  signal: {
    dark: {
      ...softThemeTokens.signal.dark,
      ...neutralSurfaces.balanced.dark,
      selected: '#313335',
      accent: '#b2b8be', 'accent-text': '#c4c9ce', 'accent-hover': '#c0c6cb',
      focus: '#b0b7bd',
      ok: '#76c79f', warn: '#dfb35f', danger: '#e47e82', 'danger-text': '#f3989d',
    },
    light: {
      ...softThemeTokens.signal.light,
      ...neutralSurfaces.balanced.light,
      selected: '#e5e7e5',
    },
  },
  cobalt: {
    dark: {
      ...softThemeTokens.cobalt.dark,
      ...neutralSurfaces.balanced.dark,
      selected: '#2f3237',
      accent: '#7a9ed9', 'accent-text': '#acc2ec', 'accent-hover': '#8eace1',
      focus: '#98b3e2',
      ok: '#76cba1', warn: '#e3b76d', danger: '#e78386', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.cobalt.light,
      ...neutralSurfaces.balanced.light,
      selected: '#e4e7ed',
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
      ...neutralSurfaces.balanced.dark,
      selected: '#2e3431',
      accent: '#52be96', 'accent-text': '#82d7b8', 'accent-hover': '#64caa6',
      focus: '#74d0b1',
      ok: '#78ce94', warn: '#dfb362', danger: '#e78286', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.emerald.light,
      ...neutralSurfaces.balanced.light,
      selected: '#e3e9e3',
    },
  },
  violet: {
    dark: {
      ...softThemeTokens.violet.dark,
      ...neutralSurfaces.balanced.dark,
      selected: '#343139',
      accent: '#a68cd6', 'accent-text': '#c7b1ea', 'accent-hover': '#b49ce0',
      focus: '#bda5e5',
      ok: '#80cda7', warn: '#e3b76d', danger: '#e78386', 'danger-text': '#f6a0a4',
    },
    light: {
      ...softThemeTokens.violet.light,
      ...neutralSurfaces.balanced.light,
      selected: '#e8e3ec',
    },
  },
} as const

const highThemeTokens = {
  signal: {
    dark: {
      ...themeTokens.signal.dark,
      ...neutralSurfaces.high.dark,
      selected: '#2b2e31',
      accent: '#c7cdd2', 'accent-text': '#dce1e5', 'accent-hover': '#d6dbe0',
      focus: '#c7cfd5',
      ok: '#70d4a0', warn: '#f5c670', danger: '#f58288', 'danger-text': '#fb959b',
    },
    light: {
      ...themeTokens.signal.light,
      ...neutralSurfaces.high.light,
      selected: '#e4e6e5',
      accent: '#273847', 'accent-hover': '#182b3c',
    },
  },
  cobalt: {
    dark: {
      ...themeTokens.cobalt.dark,
      ...neutralSurfaces.high.dark,
      selected: '#282d34',
      accent: '#8aace6', 'accent-text': '#b7cdf3', 'accent-hover': '#a1beec',
      focus: '#aac4ec',
      ok: '#76d3a2', warn: '#f4c56a', danger: '#f5848a', 'danger-text': '#fa999f',
    },
    light: {
      ...themeTokens.cobalt.light,
      ...neutralSurfaces.high.light,
      selected: '#e2e6ee',
      accent: '#274c8b', 'accent-hover': '#1b376a',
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
      ...neutralSurfaces.high.dark,
      selected: '#272e2b',
      accent: '#67caa5', 'accent-text': '#96e0c3', 'accent-hover': '#7bd5b3',
      focus: '#87d9ba',
      ok: '#79d69a', warn: '#f2c56a', danger: '#f48388', 'danger-text': '#fa969b',
    },
    light: {
      ...themeTokens.emerald.light,
      ...neutralSurfaces.high.light,
      selected: '#e1e8e0',
      accent: '#064634', 'accent-hover': '#053829',
    },
  },
  violet: {
    dark: {
      ...themeTokens.violet.dark,
      ...neutralSurfaces.high.dark,
      selected: '#2d2933',
      accent: '#b49bdf', 'accent-text': '#d4c0f1', 'accent-hover': '#c4ade8',
      focus: '#ccb5ed',
      ok: '#82d4ac', warn: '#f4c56a', danger: '#f5848a', 'danger-text': '#fa999f',
    },
    light: {
      ...themeTokens.violet.light,
      ...neutralSurfaces.high.light,
      selected: '#e6e1eb',
      accent: '#50247f', 'accent-hover': '#3e1a65',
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
