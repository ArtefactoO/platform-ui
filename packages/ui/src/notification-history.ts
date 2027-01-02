import type { ReactNode } from 'react'

export type DismissReason = 'dismiss' | 'expire' | 'complete'

export interface ToastAction {
  label: string
  onAct: () => void
  variant?: 'outline' | 'ghost'
  keepOpen?: boolean
}

export type ToastTone = 'info' | 'success' | 'warning' | 'danger'
export interface NotificationEntry {
  id: string
  title?: string
  description?: string
  tone: ToastTone
  read: boolean
  persistent: boolean
  actions: readonly ToastAction[]
}

export interface NotificationFeed {
  entries: readonly NotificationEntry[]
  unreadCount: number
  markAllRead: () => void
  clearHistory: (options?: { keepPersistentActions?: boolean }) => void
}

export const EMPTY_FEED: NotificationFeed = {
  entries: [], unreadCount: 0, markAllRead: () => {}, clearHistory: () => {},
}

export function createNotificationHistory() {
  const listeners = new Set<() => void>()
  let visibleIds: ReadonlySet<string> = new Set()

  function update(entries: readonly NotificationEntry[], nextVisibleIds = visibleIds) {
    visibleIds = nextVisibleIds
    const unreadCount = entries.filter(entry => !entry.read && !visibleIds.has(entry.id)).length
    if (entries === snapshot.entries && unreadCount === snapshot.unreadCount) return
    snapshot = { entries, unreadCount, markAllRead, clearHistory }
    listeners.forEach(listener => listener())
  }

  function markAllRead() {
    if (snapshot.entries.some(entry => !entry.read)) {
      update(snapshot.entries.map(entry => entry.read ? entry : { ...entry, read: true }))
    }
  }

  const clearHistory: NotificationFeed['clearHistory'] = (options) => {
    if (!snapshot.entries.length) return
    update(options?.keepPersistentActions
      ? snapshot.entries.filter(entry => entry.persistent && entry.actions.some(action => action.keepOpen === true))
      : [])
  }

  const initialSnapshot: NotificationFeed = { entries: [], unreadCount: 0, markAllRead, clearHistory }
  let snapshot = initialSnapshot

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    getSnapshot: () => snapshot,
    getInitialSnapshot: () => initialSnapshot,
    syncVisible(ids: ReadonlySet<string>, limit: number) {
      const entries = snapshot.entries
      update(entries.length > limit ? entries.slice(0, limit) : entries, ids)
    },
    record(entry: NotificationEntry, limit: number, ids: ReadonlySet<string>) {
      update([entry, ...snapshot.entries.filter(candidate => candidate.id !== entry.id)].slice(0, limit), ids)
    },
    markRead(id: string) {
      if (snapshot.entries.some(entry => entry.id === id && !entry.read)) {
        update(snapshot.entries.map(entry => entry.id === id ? { ...entry, read: true } : entry))
      }
    },
    settle(ids: ReadonlySet<string>, reason: DismissReason, visible: ReadonlySet<string>) {
      let changed = false
      const entries = snapshot.entries.map(entry => {
        if (!ids.has(entry.id)) return entry
        const read = reason !== 'expire' || entry.read
        const actions = reason === 'expire' || (reason === 'dismiss' && entry.persistent)
          ? entry.actions.filter(action => action.keepOpen === true)
          : []
        if (read === entry.read && actions.length === entry.actions.length) return entry
        changed = true
        return { ...entry, read, actions }
      })
      update(changed ? entries : snapshot.entries, visible)
    },
  }
}
