import { useContext, useEffect, useMemo, type RefObject } from 'react'
import { createKeybindingsHandler } from 'tinykeys'
import { RegisterHotkeysContext } from './hotkey-registry'

export type HotkeyBindings = Readonly<Record<string, (event: KeyboardEvent) => void>>

function isEditable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable ||
    target.matches('input, textarea, select, [role="textbox"], [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]'))
}

const DIALOG = '[role="dialog"][data-state="open"]:not([aria-modal="false"]), [role="dialog"][aria-modal="true"]:not([data-state="closed"]), dialog[open]'

export interface UseHotkeysOptions {
  description?: string | Readonly<Record<string, string>>
  group?: string
  enabled?: boolean
  ignoreInDialog?: boolean
  allowInDialog?: boolean
  scopeRef?: RefObject<HTMLElement | null>
}

/** Memoize bindings when using key sequences so pending presses survive rerenders. */
export function useHotkeys(bindings: HotkeyBindings, { enabled = true, ignoreInDialog = true, allowInDialog = false, scopeRef, description, group }: UseHotkeysOptions = {}) {
  const register = useContext(RegisterHotkeysContext)
  const keys = JSON.stringify(Object.keys(bindings))
  useEffect(() => {
    if (!enabled || !description || !register) return
    const entries = (JSON.parse(keys) as string[]).flatMap(keys => {
      const label = typeof description === 'string' ? description : description[keys]
      return label ? [{ keys, description: label, group }] : []
    })
    if (entries.length > 0) return register(entries)
  }, [enabled, description, register, keys, group])

  const handleBindings = useMemo(
    () => enabled ? createKeybindingsHandler(bindings, { ignore: () => false }) : null,
    [bindings, enabled],
  )
  useHotkeyListener(handleBindings, { enabled, ignoreInDialog, allowInDialog, scopeRef })
}

export function useHotkeyListener(
  handler: ((event: KeyboardEvent) => void) | null,
  { enabled = true, ignoreInDialog = true, allowInDialog = false, scopeRef }: UseHotkeysOptions = {},
) {
  useEffect(() => {
    if (!enabled || !handler) return
    const onKeyDown = (event: KeyboardEvent) => {
      const focused = document.activeElement
      if (event.defaultPrevented || event.isComposing || event.repeat || isEditable(focused) ||
        event.composedPath().some(isEditable)) return
      const scope = scopeRef?.current
      const target = event.target
      if (scopeRef && (!scope?.contains(focused) || !(target instanceof Node) || !scope.contains(target))) return
      if (ignoreInDialog && !allowInDialog && document.querySelector(DIALOG)) {
        const dialog = focused?.closest(DIALOG)
        if (!dialog || !scope || !dialog.contains(scope) || !(target instanceof Element) || target.closest(DIALOG) !== dialog) return
      }
      handler(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handler, enabled, ignoreInDialog, allowInDialog, scopeRef])
}
