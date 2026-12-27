import { adaptivePollInterval, type AdaptivePollOptions } from '@artefactoo/platform-ui-core'
import { useEffect, useRef } from 'react'

export interface UseAdaptivePollOptions extends Partial<AdaptivePollOptions> {
  enabled?: boolean
  startedAt?: number | string | Date
  onError?: (error: unknown) => void
}

export function useAdaptivePoll(
  poll: (signal: AbortSignal) => void | boolean | Promise<void | boolean>,
  { enabled = true, startedAt, stages, onError }: UseAdaptivePollOptions = {},
) {
  const handlers = useRef({ poll, onError, stages })
  const start = startedAt instanceof Date ? startedAt.getTime() : startedAt

  useEffect(() => {
    handlers.current = { poll, onError, stages }
  }, [poll, onError, stages])

  useEffect(() => {
    if (!enabled) return
    const began = start ?? Date.now()
    let timer: ReturnType<typeof setTimeout> | undefined
    let request: AbortController | undefined
    let stopped = false

    function pause() {
      clearTimeout(timer)
      request?.abort()
      request = undefined
    }

    async function run() {
      const current = new AbortController()
      request = current
      try {
        if (await handlers.current.poll(current.signal) === false && !current.signal.aborted) stopped = true
      } catch (error) {
        if (!current.signal.aborted) handlers.current.onError?.(error)
      } finally {
        if (request === current) {
          request = undefined
          const { stages } = handlers.current
          if (!stopped) timer = setTimeout(run, adaptivePollInterval(began, stages ? { stages } : undefined))
        }
      }
    }

    function syncVisibility() {
      pause()
      if (!stopped && document.visibilityState !== 'hidden') void run()
    }

    document.addEventListener('visibilitychange', syncVisibility)
    syncVisibility()
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
      pause()
    }
  }, [enabled, start])
}
