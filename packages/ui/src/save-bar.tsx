import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './button'
import { cn } from './cn'
import { ChevronUp, Info } from './icons'
import { Input } from './input'
import { Kbd } from './kbd'
import { ModalSaveBarContext } from './modal-save-bar'
import { motionTransition, useReducedMotion } from './motion'
import { Spinner } from './spinner'
import { Tooltip } from './tooltip'

export interface SaveBarReason {
  value: string
  onChange: (value: string) => void
  label?: string
  placeholder?: string
  /** Locks saving when the trimmed value is empty. */
  required?: boolean
  /** Locks saving when consumer validation fails. */
  invalid?: boolean
  hint?: string
  maxLength?: number
  disabled?: boolean
  id?: string
}

export interface SaveBarProps {
  open: boolean
  message?: ReactNode
  onSave: () => void
  saveLabel?: ReactNode
  onDiscard?: () => void
  discardLabel?: ReactNode
  discardDisabled?: boolean
  saving?: boolean
  disabled?: boolean
  saveDisabled?: boolean
  reason?: SaveBarReason
  tone?: 'default' | 'danger'
  /** Display only. Enable hotkey to register Mod+S for the default tone. */
  shortcut?: string
  'aria-keyshortcuts'?: string
  hotkey?: boolean
  scopeRef?: RefObject<HTMLElement | null>
  diff?: ReactNode
  counts?: { add?: number; change?: number; remove?: number }
  status?: ReactNode
  extra?: ReactNode
  className?: string
}

const SaveBarGroupContext = createContext<{
  activeId: string | undefined
  setOrder: Dispatch<SetStateAction<string[]>>
} | null>(null)

export function SaveBarGroup({ children }: { children: ReactNode }) {
  const [order, setOrder] = useState<string[]>([])
  const activeId = order.at(-1)
  const group = useMemo(() => ({ activeId, setOrder }), [activeId])
  return <SaveBarGroupContext.Provider value={group}>{children}</SaveBarGroupContext.Provider>
}

function isVisible(element: HTMLElement) {
  if (element.closest('[hidden], [inert], [aria-hidden="true"], dialog:not([open])')) return false
  if (element.checkVisibility) return element.checkVisibility({ visibilityProperty: true })

  const view = element.ownerDocument.defaultView
  if (view?.getComputedStyle(element).visibility === 'hidden') return false
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    if (view?.getComputedStyle(ancestor).display === 'none') return false
  }
  return true
}

function canHandleKey(bar: HTMLElement, event: KeyboardEvent) {
  if (!isVisible(bar)) return false
  const doc = bar.ownerDocument
  const view = doc.defaultView
  const selector = '[role="dialog"]:not(dialog), dialog[open]'
  const ownDialog = bar.closest(selector)
  const targetDialog = view && event.composedPath().find(
    (target): target is HTMLElement => target instanceof view.HTMLElement && target.matches(selector),
  )
  const activeDialog = doc.activeElement?.closest(selector)
  if (targetDialog || activeDialog) {
    return (!targetDialog || targetDialog === ownDialog) && (!activeDialog || activeDialog === ownDialog)
  }

  const modalSelector = '[role="dialog"][aria-modal="true"]:not(dialog), dialog[open]'
  if (ownDialog && !ownDialog.matches(modalSelector)) return false

  // DOM order does not describe the native modal stack when focus is outside it.
  const dialogs = doc.querySelectorAll<HTMLElement>(modalSelector)
  return !Array.from(dialogs).some(dialog => dialog !== ownDialog && isVisible(dialog))
}

export function SaveBar({
  open,
  message,
  onSave,
  saveLabel,
  onDiscard,
  discardLabel,
  discardDisabled = false,
  saving = false,
  disabled = false,
  saveDisabled = false,
  reason,
  tone = 'default',
  shortcut,
  'aria-keyshortcuts': keyShortcuts,
  hotkey = false,
  scopeRef,
  diff,
  counts,
  status,
  extra,
  className,
}: SaveBarProps) {
  const { t } = useUIStrings()
  const reducedMotion = useReducedMotion()
  const id = useId()
  const diffId = `${id}-diff`
  const group = useContext(SaveBarGroupContext)
  const setOrder = group?.setOrder
  const modalSlot = useContext(ModalSaveBarContext)
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null)
  // The native top layer only includes descendants of its own dialog.
  const modal = anchor?.closest('dialog') ? undefined : modalSlot
  const modalTarget = modal?.target
  const register = modal?.register
  const inModal = modalTarget !== undefined
  const hotkeyEnabled = hotkey && tone !== 'danger'
  const reasonBlocked = Boolean(reason && ((reason.required && !reason.value.trim()) || reason.invalid))
  const isSaveDisabled = disabled || saveDisabled || saving || reasonBlocked
  const barRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const visible = open && (!inModal || (anchor !== null && modalTarget !== null)) &&
    (group === null || group.activeId === id)
  const hasDiff = diff != null
  const expandedDiff = hasDiff && expanded
  const macShortcut = /Mac|iPhone|iPad|iPod/.test(globalThis.navigator?.platform ?? '')
  const resolvedShortcut = shortcut ?? (hotkeyEnabled ? (macShortcut ? '⌘S' : 'Ctrl+S') : undefined)
  const resolvedKeyShortcuts = keyShortcuts ?? (hotkeyEnabled ? 'Control+S Meta+S' : undefined)

  useLayoutEffect(() => {
    if (!open || !anchor || !register) return
    let clearNudge: (() => void) | undefined
    const unregister = register(() => {
      const bar = barRef.current
      if (!bar || bar.hasAttribute('inert')) return
      if (clearNudge) {
        clearNudge()
        // Commit the removal before reapplying so another dismissal restarts the animation.
        getComputedStyle(bar).animationName
      }
      bar.setAttribute('data-nudging', '')
      const timer = window.setTimeout(() => {
        bar.removeAttribute('data-nudging')
        clearNudge = undefined
      }, 320)
      clearNudge = () => {
        window.clearTimeout(timer)
        bar.removeAttribute('data-nudging')
      }
    })
    return () => {
      unregister()
      clearNudge?.()
    }
  }, [open, anchor, register])

  useLayoutEffect(() => {
    barRef.current?.toggleAttribute('inert', !visible)
  }, [visible, modalTarget])

  useEffect(() => {
    if (!open || !setOrder || !anchor) return
    const activate = () => setOrder(order => order.at(-1) === id ? order : [...order.filter(item => item !== id), id])
    activate()
    const doc = anchor.ownerDocument
    const activateInScope = (event: Event) => {
      const scope = scopeRef?.current ?? anchor.closest('form')
      if (scope && event.composedPath().includes(scope)) activate()
    }
    doc.addEventListener('focusin', activateInScope, true)
    doc.addEventListener('input', activateInScope, true)
    return () => {
      setOrder(order => order.filter(item => item !== id))
      doc.removeEventListener('focusin', activateInScope, true)
      doc.removeEventListener('input', activateInScope, true)
    }
  }, [open, setOrder, id, scopeRef, anchor])

  useEffect(() => {
    if (!visible || !hasDiff) setExpanded(false)
  }, [visible, hasDiff])

  useEffect(() => {
    const bar = barRef.current
    const view = bar?.ownerDocument.defaultView
    if (!visible || !bar || !view || !expandedDiff) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || !canHandleKey(bar, event)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      setExpanded(false)
      triggerRef.current?.focus({ preventScroll: true })
    }
    // Capture on window before the modal's document-level Escape handler.
    view.addEventListener('keydown', onEscape, true)
    return () => view.removeEventListener('keydown', onEscape, true)
  }, [visible, expandedDiff, modalTarget])

  useEffect(() => {
    const bar = barRef.current
    const view = bar?.ownerDocument.defaultView
    if (!visible || !hotkeyEnabled || isSaveDisabled || !anchor || !bar || !view) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat ||
          !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return
      const scope = scopeRef?.current ?? anchor.closest('form')
      if (scope && !event.composedPath().includes(scope) && !event.composedPath().includes(bar)) return
      if (!canHandleKey(bar, event)) return
      event.preventDefault()
      onSave()
    }
    view.addEventListener('keydown', onKeyDown)
    return () => view.removeEventListener('keydown', onKeyDown)
  }, [visible, hotkeyEnabled, isSaveDisabled, scopeRef, onSave, modalTarget, anchor])

  useEffect(() => {
    const bar = barRef.current
    if (!visible || !bar || typeof ResizeObserver !== 'function') return
    const content = bar.closest<HTMLElement>(
      '[data-slot="dialog-content"], [data-slot="drawer-content"], [data-slot="app-shell-main"], [data-slot="dialog-body"], [data-slot="drawer-body"]',
    )
    const scrollAreas = content ? [bar.ownerDocument.documentElement, content] : [bar.ownerDocument.documentElement]
    const updateClearance = (exclude?: HTMLElement) => {
      for (const area of scrollAreas) {
        const bars = area.querySelectorAll<HTMLElement>('[data-slot="save-bar"]')
        const height = Array.from(bars).reduce((max, item) => item === exclude ? max : Math.max(max, item.offsetHeight), 0)
        if (height > 0) area.style.setProperty('--ui-save-bar-height', `${height}px`)
        else area.style.removeProperty('--ui-save-bar-height')
      }
    }
    const observer = new ResizeObserver(() => updateClearance())
    observer.observe(bar, { box: 'border-box' })
    updateClearance()
    return () => {
      observer.disconnect()
      updateClearance(bar)
    }
  }, [visible, modalTarget])

  const { add = 0, change = 0, remove = 0 } = counts ?? {}
  const motionOffset = inModal || reducedMotion ? 0 : 6
  const headingClassName = 'flex min-w-0 items-center gap-1.5 text-xs font-medium text-text sm:gap-2'
  const heading = (
    <>
      <span className="min-w-0 max-w-[8rem] truncate sm:max-w-[13rem]">
        {message ?? (hasDiff ? t('saveBarDiff') : t('unsavedChanges'))}
      </span>
      {(add > 0 || change > 0 || remove > 0) && (
        <span className="flex shrink-0 gap-1 whitespace-nowrap tabular-nums">
          {add > 0 && <span className="text-ok">+{add}</span>}
          {change > 0 && <span className="text-warn">~{change}</span>}
          {remove > 0 && <span className="text-danger">-{remove}</span>}
        </span>
      )}
    </>
  )

  const bar = visible && (
    <motion.aside
      ref={barRef}
      data-slot="save-bar"
      data-tone={tone}
      aria-label={t('unsavedChanges')}
      className={cn(
        'fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2',
        inModal ? 'z-[60]' : 'z-40',
        'flex flex-col rounded-xl border px-2.5 py-1.5 sm:px-3',
        reason && 'min-w-[min(calc(100%-1.5rem),28rem)] max-w-[min(calc(100%-1.5rem),40rem)]',
        tone === 'default' && cn(
          'bg-[color:color-mix(in_srgb,var(--panel2)_86%,transparent)] backdrop-blur-md',
          'border-[color:color-mix(in_srgb,var(--accent)_38%,var(--line-strong))]',
          '[[data-theme=light]_&]:[--save-bar-halo-opacity:20%]',
          'shadow-[var(--highlight-inset),var(--elevation-4),0_0_26px_-4px_color-mix(in_srgb,var(--accent)_var(--save-bar-halo-opacity,26%),transparent)]',
        ),
        className,
      )}
      initial={reducedMotion ? false : { opacity: 0, y: motionOffset }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: motionOffset }}
      transition={motionTransition('feedback', reducedMotion)}
    >
      {reason && (
        <div data-slot="save-bar-reason" className="mb-1.5 flex items-center gap-1.5 border-b border-line/60 pb-1.5">
          <Input
            type="text"
            id={reason.id}
            className="h-8 min-w-0 flex-1 text-xs placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-invalid:border-danger sm:text-sm"
            aria-label={reason.label ?? t('saveBarReason')}
            aria-required={reason.required || undefined}
            aria-invalid={reason.invalid || undefined}
            placeholder={reason.placeholder ?? t(reason.required ? 'saveBarReasonRequiredPlaceholder' : 'saveBarReasonPlaceholder')}
            maxLength={reason.maxLength}
            disabled={disabled || saving || reason.disabled}
            value={reason.value}
            onChange={event => reason.onChange(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter') return
              const wasDefaultPrevented = event.defaultPrevented
              event.preventDefault()
              if (wasDefaultPrevented || event.nativeEvent.isComposing || event.repeat ||
                  event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ||
                  tone === 'danger' || isSaveDisabled) return
              onSave()
            }}
          />
          {reason.hint && (
            <Tooltip content={reason.hint} getContainer={() => barRef.current?.parentElement}>
              {description => (
                <Button {...description} size="sm" variant="ghost" className="size-8 px-0"
                  aria-label={t('saveBarReasonHintLabel')}>
                  <Info aria-hidden="true" className="size-3.5" />
                </Button>
              )}
            </Tooltip>
          )}
        </div>
      )}
      <div className="flex flex-nowrap items-center gap-2 sm:gap-2.5">
        {hasDiff ? (
          <button
            ref={triggerRef}
            type="button"
            className={cn(headingClassName, 'ui-control-feedback ui-touch-target rounded-md py-1 text-left hover:bg-hover active:bg-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60 sm:px-1.5')}
            aria-expanded={expandedDiff}
            aria-controls={diffId}
            disabled={saving}
            onClick={() => setExpanded(value => !value)}
          >
            {heading}
            <ChevronUp aria-hidden="true" className={cn('size-3.5 shrink-0 whitespace-nowrap text-muted transition-transform duration-(--motion-fast) ui-motion-reduce:transition-none', expandedDiff && 'rotate-180')} />
          </button>
        ) : <div className={headingClassName} role="status">{heading}</div>}
        {hasDiff && (
          <div
            id={diffId}
            data-slot="save-bar-diff"
            role="region"
            aria-label={t('saveBarDiff')}
            hidden={!expandedDiff}
            className="absolute bottom-[calc(100%+0.5rem)] left-1/2 max-h-[min(50dvh,24rem)] w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-lg border border-line bg-panel p-3 shadow-[var(--highlight-inset),var(--elevation-3)]"
          >
            {expandedDiff && <>
              <p className="mb-2 text-sm font-semibold text-text">{t('saveBarDiff')}</p>
              {diff}
            </>}
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
          {onDiscard !== undefined && (
            <Button size="sm" variant="ghost" onClick={onDiscard} disabled={disabled || saving || discardDisabled}>
              {discardLabel ?? t('discard')}
            </Button>
          )}
          <Button
            size="sm"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onSave}
            disabled={isSaveDisabled}
            aria-busy={saving || undefined}
            aria-keyshortcuts={resolvedKeyShortcuts}
          >
            {saving && <Spinner className="text-current" />}
            {saveLabel ?? t('save')}
            {resolvedShortcut !== undefined && <>
              {' '}
              <Kbd aria-hidden={resolvedKeyShortcuts ? true : undefined} className="border-current/30 bg-transparent text-current max-sm:hidden">{resolvedShortcut}</Kbd>
            </>}
          </Button>
        </div>
      </div>
      {(extra != null || status != null) && (
        <div data-slot="save-bar-meta" className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line/70 pt-1.5 text-xs text-muted [overflow-wrap:anywhere]">
          {extra != null && <div className="min-w-0">{extra}</div>}
          {status != null && <div className="min-w-0">{status}</div>}
        </div>
      )}
    </motion.aside>
  )

  // A handoff between forms replaces the bar immediately. The last bar can fade out.
  const content = group?.activeId && group.activeId !== id ? null : <AnimatePresence>{bar}</AnimatePresence>

  return (
    <>
      {(modalSlot !== undefined || hotkeyEnabled || group) && <span ref={setAnchor} hidden />}
      {inModal ? modalTarget && createPortal(content, modalTarget) : content}
    </>
  )
}
