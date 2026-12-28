import { defineConfig } from 'vitest/config'

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'jsdom',
    maxWorkers: 4,
    testTimeout: 20_000,
    include: ['packages/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    setupFiles: './scripts/vitest-setup.ts',
  },
})
