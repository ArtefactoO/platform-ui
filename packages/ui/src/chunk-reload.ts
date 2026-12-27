export interface ChunkReloadOptions {
  storageKey?: string
  throttleMs?: number
  /** Return false to handle the failure yourself without reloading. */
  onStaleChunk?: (error: unknown) => boolean | void
}

const CHUNK_FAILURE = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading (?:css )?chunk .+ failed|unable to preload css/i

export function installChunkReload({
  storageKey = 'pui:chunk-reload',
  throttleMs = 60_000,
  onStaleChunk,
}: ChunkReloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {}
  let handled = false

  const handle = (event: Event) => {
    const error: unknown = event.type === 'vite:preloadError' && 'payload' in event ? event.payload
      : event instanceof ErrorEvent ? event.error ?? event.message
      : 'reason' in event ? event.reason : undefined
    const message = error instanceof Error ? error.message : String(error ?? '')
    if (event.type !== 'vite:preloadError' && !CHUNK_FAILURE.test(message)) return
    if (handled) return
    handled = true
    if (onStaleChunk?.(error) === false) {
      event.preventDefault()
      return
    }
    const now = Date.now()
    try {
      const previous = Number(sessionStorage.getItem(storageKey))
      if (previous > 0 && now - previous < (throttleMs > 0 ? throttleMs : 60_000)) return
      sessionStorage.setItem(storageKey, String(now))
    } catch {
      return
    }
    event.preventDefault()
    window.location.reload()
  }

  window.addEventListener('vite:preloadError', handle)
  window.addEventListener('error', handle)
  window.addEventListener('unhandledrejection', handle)
  return () => {
    window.removeEventListener('vite:preloadError', handle)
    window.removeEventListener('error', handle)
    window.removeEventListener('unhandledrejection', handle)
  }
}
