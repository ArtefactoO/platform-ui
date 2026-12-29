import type { RefObject } from 'react'
import { hasNestedInteractiveTarget } from './interactive-target'
import { OPEN_MODAL_DIALOG, useHotkeys, type HotkeyBindings } from './use-hotkeys'

export interface UseListHotkeysOptions {
  ids: readonly string[]
  selectedId: string | null | undefined
  onSelect: (id: string) => void
  onOpen?: (id: string) => void
  onClear?: () => void
  orientation?: 'vertical' | 'horizontal' | 'both'
  loop?: boolean
  enabled?: boolean
  scopeRef?: RefObject<HTMLElement | null>
  getFocusedId?: (element: Element | null) => string | undefined
}

const modalSelector = `${OPEN_MODAL_DIALOG}, [aria-modal="true"]:not([data-state="closed"])`
const widget = '[role="tab"], [role="listbox"], [role="combobox"], [role="menu"], [role="menubar"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'
const openOverlay = [
  '[role="menu"]:not([hidden]):not([data-state="closed"])',
  '[role="dialog"][aria-modal="false"][data-state="open"]',
  '[data-radix-popper-content-wrapper] [role="dialog"][data-state="open"]',
].join(', ')

export function useListHotkeys({
  ids, selectedId, onSelect, onOpen, onClear, orientation = 'vertical', loop = false, enabled = true, scopeRef, getFocusedId,
}: UseListHotkeysOptions) {
  function handle(action: (focused: Element | null) => void, activation = false) {
    return (event: KeyboardEvent) => {
      const focused = document.activeElement
      const path = event.composedPath()
      const topModal = Array.from(document.querySelectorAll(modalSelector)).reverse()
        .find(dialog => !dialog.closest('[hidden], [inert], [aria-hidden="true"]'))
      if ((topModal && (!scopeRef?.current || !topModal.contains(scopeRef.current))) || focused?.closest(widget) ||
        path.some(node => node instanceof Element && node.matches(widget))) return
      if (Array.from(document.querySelectorAll(openOverlay)).some(overlay => overlay.getClientRects().length > 0)) return
      if (activation) {
        const scope = scopeRef?.current
        const item = getFocusedId && path.filter(node => node instanceof Element &&
          node !== scope && (!scope || scope.contains(node)) && getFocusedId(node) !== undefined).at(-1)
        if ([focused, ...path].some(target => target instanceof Element &&
          hasNestedInteractiveTarget(target, target.closest('tr') ?? scope, item instanceof Element ? item : undefined))) return
      }
      event.preventDefault()
      action(focused)
    }
  }

  const selectedIndex = selectedId == null ? -1 : ids.indexOf(selectedId)
  function move(delta: number) {
    return handle(focused => {
      const focusedId = getFocusedId?.(focused)
      const index = focusedId === undefined ? selectedIndex : ids.indexOf(focusedId)
      const next = index === -1 ? 0 : loop
        ? (index + delta + ids.length) % ids.length
        : Math.min(ids.length - 1, Math.max(0, index + delta))
      if (ids[next] !== undefined && next !== index) onSelect(ids[next])
    })
  }
  const next = move(1)
  const previous = move(-1)
  const bindings: Record<string, HotkeyBindings[string]> = {}
  if (ids.length > 0) {
    if (orientation !== 'horizontal') Object.assign(bindings, { ArrowDown: next, j: next, ArrowUp: previous, k: previous })
    if (orientation !== 'vertical') Object.assign(bindings, { ArrowRight: next, ArrowLeft: previous })
  }
  if (onOpen && selectedId != null && selectedIndex >= 0) bindings.Enter = handle(() => onOpen(selectedId), true)
  if (onClear && selectedId != null) bindings.Escape = handle(onClear)
  useHotkeys(bindings, { enabled: enabled && (ids.length > 0 || (onClear !== undefined && selectedId != null)), scopeRef, allowInDialog: true })
}
