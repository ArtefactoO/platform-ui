import { flushSync } from 'react-dom'
import {
  palettes, themeTokens,
  type PaletteId,
} from '@sintezza/platform-ui-core'

export { DEFAULT_CONTRAST, DEFAULT_PALETTE, themeContrasts } from '@sintezza/platform-ui-core'
export type { ThemeContrast, ThemeMode, ThemePreference } from '@sintezza/platform-ui-core'

export interface Palette {
  id: PaletteId
  swatch: string
}

export const PALETTES: readonly Palette[] = palettes.map(({ id }) => ({
  id,
  swatch: themeTokens[id].dark.accent,
}))

export {
  createThemeController, currentPalette, currentTheme, initTheme, systemTheme,
  type ThemeControllerOptions,
} from '@sintezza/platform-ui-core'

export { syncThemedFavicon, useThemedFavicon, type UseThemedFaviconOptions } from './themed-favicon'
export type { BrandGlowConfig } from './themed-brand-renderer'

type ThemeTransitionOrigin = { x: number; y: number } | MouseEvent | HTMLElement | null

let activeThemeTransition: ViewTransition | undefined

export function runThemeTransition(apply: () => void, origin?: ThemeTransitionOrigin): void {
  if (
    typeof document === 'undefined' ||
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    apply()
    return
  }

  const root = document.documentElement
  const { clientWidth: width, clientHeight: height } = root
  const anchor = origin instanceof HTMLElement
    ? origin
    : origin instanceof MouseEvent && origin.detail === 0 && origin.currentTarget instanceof HTMLElement
      ? origin.currentTarget
      : null
  const bounds = anchor?.getBoundingClientRect()
  const x = bounds ? bounds.left + bounds.width / 2 : origin && 'x' in origin ? origin.x : width / 2
  const y = bounds ? bounds.top + bounds.height / 2 : origin && 'y' in origin ? origin.y : height / 2
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

  activeThemeTransition?.skipTransition()
  root.dataset.uiThemeTransition = ''
  const transition = document.startViewTransition(() => flushSync(apply))
  activeThemeTransition = transition

  void transition.ready.then(() => {
    root.animate(
      { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
      { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {
    // The browser can skip snapshots when the document is hidden or resized.
  })

  const clear = () => {
    if (activeThemeTransition !== transition) return
    delete root.dataset.uiThemeTransition
    activeThemeTransition = undefined
  }
  void transition.finished.then(clear, clear)
}
