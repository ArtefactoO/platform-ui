export interface AdaptivePollStage {
  /** Inclusive upper bound in milliseconds. Omit for an open-ended stage. */
  untilMs?: number
  intervalMs: number
}

export interface AdaptivePollOptions {
  stages: readonly AdaptivePollStage[]
}

export const FAST_OPERATION_POLL = {
  stages: [
    { untilMs: 6_000, intervalMs: 500 },
    { untilMs: 20_000, intervalMs: 1_500 },
    { intervalMs: 3_000 },
  ],
} as const satisfies AdaptivePollOptions

export const BULK_OPERATION_POLL = {
  stages: [
    { untilMs: 6_000, intervalMs: 1_000 },
    { untilMs: 20_000, intervalMs: 2_000 },
    { intervalMs: 3_000 },
  ],
} as const satisfies AdaptivePollOptions

export const DEPLOYMENT_POLL = {
  stages: [
    { untilMs: 15_000, intervalMs: 2_000 },
    { untilMs: 60_000, intervalMs: 5_000 },
    { intervalMs: 15_000 },
  ],
} as const satisfies AdaptivePollOptions

/**
 * Selects the first valid stage that covers the elapsed time. After the last
 * finite stage, keeps its interval. Invalid or future timestamps count as zero elapsed.
 */
export function adaptivePollInterval(
  startedAt: number | string | Date,
  options: AdaptivePollOptions = FAST_OPERATION_POLL,
  now = Date.now(),
): number {
  const start = typeof startedAt === 'string' ? Date.parse(startedAt) : Number(startedAt)
  const elapsed = now - start
  const age = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0
  let interval: number = FAST_OPERATION_POLL.stages[0].intervalMs

  for (const { untilMs, intervalMs } of options.stages) {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) continue
    if (untilMs !== undefined && (!Number.isFinite(untilMs) || untilMs < 0)) continue
    interval = intervalMs
    if (untilMs === undefined || age <= untilMs) break
  }
  return interval
}
