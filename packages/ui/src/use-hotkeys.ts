import { useEffect, type RefObject } from 'react'
import { createKeybindingsHandler } from 'tinykeys'

export type HotkeyBindings = Readonly<Record<string, (event: KeyboardEvent) => void>>

function isEditable(event: KeyboardEvent) {
  return event.composedPath().some((target) => {
    if (!(target instanceof HTMLElement)) return false
    const editable = target.getAttribute('contenteditable')
    return target.isContentEditable || target.matches('input, textarea, select, [role="textbox"]') ||
      editable === '' || editable === 'true' || editable === 'plaintext-only'
  })
}

const DIALOG = '[role="dialog"][data-state="open"]:not([aria-modal="false"]), dialog[open]'

export interface UseHotkeysOptions {
  enabled?: boolean
  ignoreInDialog?: boolean
  allowInDialog?: boolean
  scopeRef?: RefObject<HTMLElement | null>
}

/** Memoize bindings when using key sequences so pending presses survive rerenders. */
export function useHotkeys(bindings: HotkeyBindings, { enabled = true, ignoreInDialog = true, allowInDialog = false, scopeRef }: UseHotkeysOptions = {}) {
  useEffect(() => {
    if (!enabled) return
    const handleBindings = createKeybindingsHandler(bindings, { ignore: () => false })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || isEditable(event)) return
      const scope = scopeRef?.current
      const focused = document.activeElement
      const target = event.target
      if (scopeRef && (!scope?.contains(focused) || !(target instanceof Node) || !scope.contains(target))) return
      if (ignoreInDialog && !allowInDialog && document.querySelector(DIALOG)) {
        const dialog = focused?.closest(DIALOG)
        if (!dialog || !scope || !dialog.contains(scope) || !(target instanceof Element) || target.closest(DIALOG) !== dialog) return
      }
      handleBindings(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [bindings, enabled, ignoreInDialog, allowInDialog, scopeRef])
}
