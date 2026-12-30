import { writeFile } from 'node:fs/promises'
import { MOTION_DURATION, motionTokens } from '../src/motion-tokens.ts'
import { DEFAULT_CONTRAST, DEFAULT_PALETTE, chartTokensFor, palettes, themeContrasts, themeTokensByContrast } from '../src/tokens.ts'

const blocks = []
for (const { id } of palettes) {
  for (const mode of ['dark', 'light']) {
    const palette = id === DEFAULT_PALETTE ? '' : `[data-palette='${id}']`
    const theme = mode === 'dark' ? '' : "[data-theme='light']"
    for (const contrast of themeContrasts) {
      const level = contrast === DEFAULT_CONTRAST ? '' : `[data-contrast='${contrast}']`
      const tokens = themeTokensByContrast[contrast][id][mode]
      const colors = Object.entries({ ...tokens, ...chartTokensFor(tokens, mode, contrast, id) })
      blocks.push([
        `:root${palette}${theme}${level} {`,
        ...colors.map(([name, value]) => `  --${name}: ${value};`),
        ...colors.map(([name]) => `  --ui-${name}: var(--${name});`),
        `  color-scheme: ${mode};`,
        '}',
      ].join('\n'))
    }
  }
}

blocks.push(`:root {
  --ok-soft: color-mix(in srgb, var(--ok) 12%, transparent);
  --warn-soft: color-mix(in srgb, var(--warn) 12%, transparent);
  --danger-soft: color-mix(in srgb, var(--danger) 12%, transparent);
  --info-soft: color-mix(in srgb, var(--info) 12%, transparent);
  --ui-info-soft: var(--info-soft);
  --unmg-soft: color-mix(in srgb, var(--unmg) 10%, transparent);
  --accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);
  --control-border: var(--line);
  --control-border-hover: color-mix(in srgb, var(--line), var(--line-strong) 24%);
  --selection-outline: color-mix(in srgb, var(--accent) 24%, var(--line));
  --highlight-inset: inset 0 1px 0 color-mix(in srgb, var(--topline) 34%, transparent);
  --elevation-0: none;
  --elevation-1: 0 1px 2px color-mix(in srgb, var(--shadow-color) 36%, transparent), 0 2px 6px -2px color-mix(in srgb, var(--shadow-color) 42%, transparent);
  --elevation-2: 0 1px 2px color-mix(in srgb, var(--shadow-color) 45%, transparent), 0 8px 18px -6px color-mix(in srgb, var(--shadow-color) 62%, transparent);
  --elevation-3: 0 2px 4px color-mix(in srgb, var(--shadow-color) 45%, transparent), 0 14px 28px -8px color-mix(in srgb, var(--shadow-color) 68%, transparent);
  --elevation-4: 0 4px 8px color-mix(in srgb, var(--shadow-color) 48%, transparent), 0 18px 36px -10px color-mix(in srgb, var(--shadow-color) 72%, transparent);
  --shadow-floating: var(--elevation-2);
  --ui-z-toast: 45;
  --ui-z-modal: 50;
  --ui-z-popover: 60;
  --motion-fast: ${motionTokens.fast}ms;
  --motion-state: ${motionTokens.state}ms;
  --motion-feedback: ${Math.round(MOTION_DURATION.feedback * 1_000)}ms;
  --motion-panel: ${motionTokens.panel}ms;
  --motion-popover: ${motionTokens.popover}ms;
  --ease-popover: ${motionTokens.popoverEase};
  --ease-feedback: ${motionTokens.ease};
  --ui-font-sans: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI',
    Roboto, Helvetica, Arial, sans-serif;
  --ui-font-mono: 'IBM Plex Mono', 'JetBrains Mono', 'SF Mono', 'Cascadia Mono',
    Menlo, Consolas, monospace;
}`)

// High contrast retains a visible control boundary against the elevated surfaces.
blocks.push(`:root[data-contrast='high'] {
  --control-border: color-mix(in srgb, var(--line-strong), var(--muted) 10%);
  --control-border-hover: color-mix(in srgb, var(--line-strong), var(--muted) 22%);
}`)

blocks.push(`:root[data-theme='light'] {
  --elevation-1: 0 1px 2px color-mix(in srgb, var(--shadow-color) 14%, transparent), 0 2px 6px -2px color-mix(in srgb, var(--shadow-color) 18%, transparent);
  --elevation-2: 0 1px 2px color-mix(in srgb, var(--shadow-color) 16%, transparent), 0 8px 18px -6px color-mix(in srgb, var(--shadow-color) 26%, transparent);
  --elevation-3: 0 2px 4px color-mix(in srgb, var(--shadow-color) 18%, transparent), 0 14px 28px -8px color-mix(in srgb, var(--shadow-color) 30%, transparent);
  --elevation-4: 0 4px 8px color-mix(in srgb, var(--shadow-color) 20%, transparent), 0 18px 36px -10px color-mix(in srgb, var(--shadow-color) 34%, transparent);
}`)

blocks.push(`@media (forced-colors: active) {
  :root {
    --ui-chart-1: Highlight !important;
    --ui-chart-2: CanvasText !important;
    --ui-chart-3: Highlight !important;
    --ui-chart-4: CanvasText !important;
    --ui-chart-5: Highlight !important;
    --ui-chart-positive: Highlight !important;
    --ui-chart-negative: CanvasText !important;
    --ui-chart-warning: CanvasText !important;
    --ui-chart-grid: CanvasText !important;
    --ui-chart-axis: CanvasText !important;
    --ui-chart-cursor: Highlight !important;
    --ui-chart-tooltip-bg: Canvas !important;
    --ui-chart-tooltip-border: CanvasText !important;
    --ui-chart-tooltip-fg: CanvasText !important;
  }
}`)

await writeFile(new URL('../dist/tokens.css', import.meta.url), blocks.join('\n\n') + '\n')
