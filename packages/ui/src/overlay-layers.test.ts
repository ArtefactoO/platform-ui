import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('keeps toast notifications above page chrome and below modal and popover layers', () => {
  const tokens = readFileSync('packages/core/scripts/build-tokens.mjs', 'utf8')
  const layer = (name: string) => Number(tokens.match(new RegExp(`--ui-z-${name}: (\\d+);`))?.[1])
  expect(layer('toast')).toBeGreaterThan(30)
  expect(layer('toast')).toBeLessThan(layer('modal'))
  expect(layer('modal')).toBeLessThan(layer('popover'))
})
