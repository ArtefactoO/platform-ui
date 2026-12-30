import { createContext, useCallback, useMemo, useRef } from 'react'

type Nudge = () => void

interface ModalSaveBar {
  target: HTMLDivElement | null
  register: (nudge: Nudge) => () => void
}

export const ModalSaveBarContext = createContext<ModalSaveBar | undefined>(undefined)

export function useModalSaveBar(target: HTMLDivElement | null, preventClose: boolean) {
  const nudges = useRef(new Set<Nudge>())
  const register = useCallback((nudge: Nudge) => {
    nudges.current.add(nudge)
    return () => { nudges.current.delete(nudge) }
  }, [])
  const context = useMemo(() => ({ target, register }), [target, register])
  const hasDirtySaveBar = () => preventClose && nudges.current.size > 0
  const nudgeIfDirty = () => {
    if (!hasDirtySaveBar()) return false
    nudges.current.forEach(nudge => nudge())
    return true
  }
  return { context, hasDirtySaveBar, nudgeIfDirty }
}
