import { useLayoutEffect, useMemo, useRef } from 'react'
import { useToast, type ToastOptions } from './toast'

export type OperationToastOptions = Omit<ToastOptions, 'id' | 'loading'>

export function useOperationToast() {
  const { show, dismiss } = useToast()
  const mounted = useRef(false)
  const generation = useRef<symbol | null>(null)
  const requiresToken = useRef(false)
  const current = useRef<{ id: string; options: OperationToastOptions } | null>(null)

  const operation = useMemo(() => {
    const accepts = (token?: symbol) => mounted.current
      && (token === undefined ? !requiresToken.current : token === generation.current)

    const clear = (token?: symbol) => {
      if (token !== undefined && !accepts(token)) return
      requiresToken.current ||= generation.current !== null
      generation.current = null
      const active = current.current
      current.current = null
      if (active) dismiss(active.id)
    }

    const publish = (options: OperationToastOptions, loading: boolean, duration?: number | null) => {
      const active = { id: '', options }
      active.id = show({
        ...options,
        id: current.current?.id,
        loading,
        duration,
        onDismiss: () => {
          if (current.current === active) current.current = null
          options.onDismiss?.()
        },
      })
      current.current = active
    }

    return {
      start(options: OperationToastOptions): symbol {
        const token = Symbol()
        if (mounted.current) {
          requiresToken.current ||= generation.current !== null
          generation.current = token
          publish({ startedAt: Date.now(), ...options }, true, null)
        }
        return token
      },
      update(options: OperationToastOptions, status: 'running' | 'partial' = 'running', token?: symbol) {
        if (accepts(token) && current.current) publish({ ...current.current.options, ...options, ...(status === 'partial' ? { tone: 'warning' } : {}) }, status === 'running', null)
      },
      succeed(options: OperationToastOptions, token?: symbol) {
        if (!accepts(token)) return
        generation.current = null
        publish({ tone: 'success', ...options }, false, options.duration)
      },
      fail(options: OperationToastOptions, token?: symbol) {
        if (!accepts(token)) return
        generation.current = null
        publish({ tone: 'danger', ...options }, false, null)
      },
      clear,
    }
  }, [show, dismiss])

  useLayoutEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      operation.clear()
    }
  }, [operation])
  return operation
}
