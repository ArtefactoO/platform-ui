import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    "index": "src/index.ts",
    "charts": "src/charts.ts",
    "icons": "src/icons.ts",
    "motion": "src/motion.ts",
    "i18n": "src/i18n.tsx",
    "theme": "src/theme.ts",
    "messages": "src/messages.ts",
    "timezone": "src/timezone.ts",
    "data-table": "src/data-table.tsx",
    "command-palette": "src/command-palette.tsx",
    "animated-number": "src/animated-number.tsx",
    "personal-api-keys": "src/personal-api-keys-dialog.tsx"
  },
  platform: 'neutral',
  target: 'es2022',
  dts: true,
})
