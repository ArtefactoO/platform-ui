import { useContext, useEffect, useMemo, type RefObject } from 'react'
import { createKeybindingsHandler } from 'tinykeys'
import { RegisterHotkeysContext } from './hotkey-registry'

export type HotkeyBindings = Readonly<Record<string, (event: KeyboardEvent) => void>>

function isEditable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable ||
    target.matches('input, textarea, select, [role="textbox"], [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]'))
}

export const OPEN_MODAL_DIALOG = ':is([role="dialog"], [role="alertdialog"])[data-state="open"]:not([aria-modal="false"]), :is([role="dialog"], [role="alertdialog"])[aria-modal="true"]:not([data-state="closed"]), dialog[open]'

const PUNCTUATION_CODES: Readonly<Record<string, string>> = {
  '/': 'Slash',
  '.': 'Period',
  ',': 'Comma',
  '-': 'Minus',
  '=': 'Equal',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  ';': 'Semicolon',
  "'": 'Quote',
  '`': 'Backquote',
  '\\': 'Backslash',
}

function withPhysicalKeys(binding: string) {
  return binding.split(' ').map(press => {
    const split = press.lastIndexOf('+') + 1
    const key = press.slice(split)
    if (key.length !== 1) return press

    const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}`
      : /^\d$/.test(key) ? `Digit${key}`
      : PUNCTUATION_CODES[key]
    // A single tinykeys expression matches either key or code, including each step of a sequence.
    return code ? `${press.slice(0, split)}(\\x${key.charCodeAt(0).toString(16)}|${code})` : press
  }).join(' ')
}

function createLayoutIndependentHandler(bindings: HotkeyBindings) {
  const resolved = Object.entries(bindings).map(([binding, handler]) => [
    binding === '?' ? '[Shift]+?' : withPhysicalKeys(binding),
    handler,
  ] as const)
  if (bindings['?'] && !bindings['Shift+Slash']) resolved.push(['Shift+Slash', bindings['?']])
  return createKeybindingsHandler(Object.fromEntries(resolved), { ignore: () => false })
}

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
    () => enabled ? createLayoutIndependentHandler(bindings) : null,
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
      if (ignoreInDialog && !allowInDialog && document.querySelector(OPEN_MODAL_DIALOG)) {
        const dialog = focused?.closest(OPEN_MODAL_DIALOG)
        if (!dialog || !scope || !dialog.contains(scope) || !(target instanceof Element) || target.closest(OPEN_MODAL_DIALOG) !== dialog) return
      }
      handler(event)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handler, enabled, ignoreInDialog, allowInDialog, scopeRef])
}
