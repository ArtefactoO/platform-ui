import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    "index": "src/index.ts",
    "tokens": "src/tokens.ts",
    "messages": "src/messages.ts",
    "i18n": "src/i18n.tsx",
    "icons": "src/icons.ts",
    "timezone": "src/timezone.ts"
  },
  platform: 'neutral',
  target: 'es2022',
  dts: true,
})
