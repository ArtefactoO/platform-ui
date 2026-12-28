import { createContext, useCallback, useState, type ReactNode } from 'react'

export interface HotkeyEntry {
  keys: string
  description: string
  group?: string
}

type Register = (entries: readonly HotkeyEntry[]) => () => void

export const RegisterHotkeysContext = createContext<Register | null>(null)
export const HotkeyEntriesContext = createContext<readonly HotkeyEntry[]>([])

export function HotkeyRegistryProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<readonly HotkeyEntry[]>([])
  const register = useCallback<Register>(next => {
    setEntries(current => [...current, ...next])
    return () => setEntries(current => current.filter(entry => !next.includes(entry)))
  }, [])

  return (
    <RegisterHotkeysContext.Provider value={register}>
      <HotkeyEntriesContext.Provider value={entries}>{children}</HotkeyEntriesContext.Provider>
    </RegisterHotkeysContext.Provider>
  )
}
