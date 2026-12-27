import { describe, expect, it } from 'vitest'
import { adaptivePollInterval, BULK_OPERATION_POLL, DEPLOYMENT_POLL, FAST_OPERATION_POLL } from './polling'

describe('adaptivePollInterval', () => {
  it.each([
    [FAST_OPERATION_POLL, [0, 6_000, 6_001, 20_000, 20_001], [500, 500, 1_500, 1_500, 3_000]],
    [BULK_OPERATION_POLL, [0, 6_000, 6_001, 20_000, 20_001], [1_000, 1_000, 2_000, 2_000, 3_000]],
    [DEPLOYMENT_POLL, [0, 15_000, 15_001, 60_000, 60_001], [2_000, 2_000, 5_000, 5_000, 15_000]],
  ] as const)('uses the given preset and inclusive stage boundaries', (preset, elapsed, expected) => {
    expect(elapsed.map(age => adaptivePollInterval(0, preset, age))).toEqual(expected)
  })

  it('accepts a Unix timestamp, an ISO string and a Date', () => {
    const start = new Date('2026-01-01T00:00:00Z')
    for (const value of [start.getTime(), start.toISOString(), start]) {
      expect(adaptivePollInterval(value, undefined, start.getTime() + 8_000)).toBe(1_500)
    }
  })

  it.each([
    [NaN, 0],
    [Infinity, 0],
    ['invalid', 0],
    [new Date(NaN), 0],
    [1_000, 0],
    [0, NaN],
    [0, Infinity],
  ])('treats invalid and future timestamps as zero elapsed (%s, %s)', (start, now) => {
    expect(adaptivePollInterval(start, undefined, now)).toBe(500)
  })

  it('skips invalid stages and keeps the last valid interval past a finite stage', () => {
    const options = { stages: [
      { untilMs: -1, intervalMs: 200 },
      { intervalMs: 0 },
      { intervalMs: NaN },
      { untilMs: 10, intervalMs: 800 },
    ] }
    expect(adaptivePollInterval(0, options, 20)).toBe(800)
    expect(adaptivePollInterval(0, { stages: [] }, 20)).toBe(500)
  })
})
