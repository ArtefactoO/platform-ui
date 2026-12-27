import { defineConfig } from 'vitest/config'

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'jsdom',
    include: ['packages/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    setupFiles: './scripts/vitest-setup.ts',
  },
})
