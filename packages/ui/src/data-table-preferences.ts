import { useEffect, useMemo, useState } from 'react'
import type { ColumnSizingState, SortingState } from '@tanstack/react-table'

export interface ColumnWidthLimits {
  minSize: number
  maxSize: number
}

const emptySizing: ColumnSizingState = {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readPreferences(key: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!isRecord(saved)) return {}
    const sorting = Array.isArray(saved.sorting) ? saved.sorting.filter(
      (column: unknown): column is SortingState[number] =>
        isRecord(column) && typeof column.id === 'string' && typeof column.desc === 'boolean',
    ) : undefined
    const columnSizing: ColumnSizingState = isRecord(saved.columnSizing) ? Object.fromEntries(
      Object.entries(saved.columnSizing).filter(
        (entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] > 0,
      ),
    ) : emptySizing
    return { sorting, columnSizing }
  } catch {
    return {}
  }
}

export function useTablePreferences(
  ids: ReadonlySet<string> | undefined, persistKey: string | undefined, defaultSorting: SortingState,
  sorting: SortingState | undefined, limits?: ReadonlyMap<string, ColumnWidthLimits>,
) {
  const storageKey = persistKey ? 'platform-ui:table:' + persistKey : undefined
  const [localSorting, setLocalSorting] = useState(defaultSorting)
  const [localSizing, setLocalSizing] = useState(emptySizing)
  const [loaded, setLoaded] = useState<string>()
  const activeSorting = useMemo(() => sorting ?? (
    ids ? localSorting.filter(column => ids.has(column.id)) : localSorting
  ), [sorting, ids, localSorting])
  const columnSizing = useMemo(() => {
    if (!ids && !limits) return localSizing
    return Object.fromEntries(Object.entries(localSizing)
      .filter(([id]) => !ids || ids.has(id))
      .map(([id, width]) => {
        const bounds = limits?.get(id)
        return [id, bounds ? Math.min(bounds.maxSize, Math.max(bounds.minSize, width)) : width]
      }))
  }, [ids, limits, localSizing])

  useEffect(() => {
    if (storageKey === undefined) {
      setLoaded(undefined)
      return
    }
    const saved = readPreferences(storageKey)
    setLocalSorting(saved.sorting ?? defaultSorting)
    setLocalSizing(saved.columnSizing ?? emptySizing)
    setLoaded(storageKey)
    // Defaults seed a preference namespace once, like the unpersisted defaultSorting prop.
  }, [storageKey])

  useEffect(() => {
    if (storageKey === undefined || storageKey !== loaded || !ids?.size) return
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        sorting: sorting === undefined ? activeSorting : localSorting.filter(column => ids.has(column.id)),
        columnSizing,
      }))
    } catch { /* The table remains usable without local storage. */ }
  }, [storageKey, loaded, ids, sorting, activeSorting, localSorting, columnSizing])

  return { sorting: activeSorting, setLocalSorting, columnSizing, setColumnSizing: setLocalSizing }
}
