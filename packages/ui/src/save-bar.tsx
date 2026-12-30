import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject, SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './button'
import { cn } from './cn'
import { CopyButton } from './copy-button'
import { Check, ChevronUp, Info } from './icons'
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
  /** Allow the optional reason to collapse. */
  collapsible?: boolean
  /** Locks saving when consumer validation fails. */
  invalid?: boolean
  hint?: string
  maxLength?: number
  disabled?: boolean
  id?: string
}

export interface SaveBarConfirm {
  /** Case-sensitive text required to enable saving after trimming both values. */
  expected: string
  label?: ReactNode
  placeholder?: string
  disabled?: boolean
  /** Optional controlled value. Otherwise, closing or discarding clears the input. */
  value?: string
  onChange?: (value: string) => void
  id?: string
}

export interface SaveBarProps {
  open: boolean
  placement?: 'floating' | 'drawer'
  summary?: ReactNode
  targetLabel?: ReactNode
  beforeUnload?: boolean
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
  confirm?: SaveBarConfirm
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

const pageBarSelector = '[data-slot="save-bar"][data-placement="floating"]:not([inert], :is([role="dialog"], [role="alertdialog"], dialog) *)'

const activeSaveBars = new WeakMap<HTMLElement, Map<HTMLElement, number>>()

function updateSaveBarHeight(area: HTMLElement, bar: HTMLElement, height: number) {
  let heights = activeSaveBars.get(area)
  if (!heights) {
    heights = new Map()
    activeSaveBars.set(area, heights)
  }
  if (height > 0) heights.set(bar, height)
  else heights.delete(bar)

  const maxHeight = Math.max(0, ...heights.values())
  const isShell = area.dataset.slot === 'app-shell'
  const variable = isShell ? '--ui-save-bar-clearance' : '--ui-save-bar-height'
  if (maxHeight === 0) {
    activeSaveBars.delete(area)
    area.style.removeProperty(variable)
  } else {
    area.style.setProperty(variable, isShell ? `calc(${maxHeight}px + var(--ui-save-bar-bottom) + 1rem)` : `${maxHeight}px`)
  }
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
  const selector = ':is([role="dialog"], [role="alertdialog"]):not(dialog), dialog[open]'
  const ownDialog = bar.closest(selector)
  const targetDialog = view && event.composedPath().find(
    (target): target is HTMLElement => target instanceof view.HTMLElement && target.matches(selector),
  )
  const activeDialog = doc.activeElement?.closest(selector)
  if (targetDialog || activeDialog) {
    return (!targetDialog || targetDialog === ownDialog) && (!activeDialog || activeDialog === ownDialog)
  }

  const modalSelector = ':is([role="dialog"], [role="alertdialog"])[aria-modal="true"]:not(dialog), dialog[open]'
  if (ownDialog && !ownDialog.matches(modalSelector)) return false

  // DOM order does not describe the native modal stack when focus is outside it.
  const dialogs = doc.querySelectorAll<HTMLElement>(modalSelector)
  return !Array.from(dialogs).some(dialog => dialog !== ownDialog && isVisible(dialog))
}

export function SaveBar({
  open,
  placement = 'floating',
  summary,
  targetLabel,
  beforeUnload = false,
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
  confirm,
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
  const confirmId = confirm?.id ?? `${id}-confirm`
  const reasonPanelId = `${id}-reason`
  const reasonInputRef = useRef<HTMLInputElement>(null)
  const focusReason = useRef(false)
  const [confirmDraft, setConfirmDraft] = useState('')
  const [reasonExpanded, setReasonExpanded] = useState<boolean | null>(null)
  const confirmValue = confirm?.value ?? confirmDraft
  const confirmMatches = confirm !== undefined && confirmValue.trim() === confirm.expected.trim()
  const canCollapseReason = Boolean(reason?.collapsible && !reason.required)
  const reasonOpen = !canCollapseReason || (reasonExpanded ?? Boolean(reason?.value.trim()))
  const group = useContext(SaveBarGroupContext)
  const setOrder = group?.setOrder
  const modalSlot = useContext(ModalSaveBarContext)
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null)
  // The native top layer only includes descendants of its own dialog.
  const modal = anchor?.closest('dialog') ? undefined : modalSlot
  const modalTarget = modal?.target
  const register = modal?.register
  const inModal = modalTarget !== undefined
  const inDrawer = placement === 'drawer' && modalTarget?.parentElement?.dataset.slot === 'drawer-content'
  const hotkeyEnabled = hotkey && tone !== 'danger'
  const reasonBlocked = Boolean(reason && ((reason.required && !reason.value.trim()) || reason.invalid))
  const isSaveDisabled = disabled || saveDisabled || saving || reasonBlocked || (confirm !== undefined && !confirmMatches)
  const barRef = useRef<HTMLElement>(null)
  const diffRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  const visible = open && (!inModal || (anchor !== null && modalTarget !== null)) &&
    (group === null || group.activeId === id)
  const hasDiff = diff != null
  const expandedDiff = hasDiff && expanded
  const macShortcut = /Mac|iPhone|iPad|iPod/.test(globalThis.navigator?.platform ?? '')
  const resolvedShortcut = shortcut ?? (hotkeyEnabled ? (macShortcut ? '⌘S' : 'Ctrl+S') : undefined)
  const resolvedKeyShortcuts = keyShortcuts ?? (hotkeyEnabled ? 'Control+S Meta+S' : undefined)

  useEffect(() => {
    if (open) return
    setConfirmDraft('')
    setReasonExpanded(null)
    focusReason.current = false
  }, [open])

  useLayoutEffect(() => {
    if (!visible || !reasonOpen || !focusReason.current) return
    focusReason.current = false
    reasonInputRef.current?.focus({ preventScroll: true })
  }, [visible, reasonOpen, modalTarget])

  function handleFieldEnter(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    const wasDefaultPrevented = event.defaultPrevented
    event.preventDefault()
    if (wasDefaultPrevented || event.nativeEvent.isComposing || event.repeat ||
        event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ||
        tone === 'danger' || isSaveDisabled) return
    onSave()
  }

  useEffect(() => {
    if (!open || !beforeUnload) return
    const preventUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', preventUnload)
    return () => window.removeEventListener('beforeunload', preventUnload)
  }, [open, beforeUnload])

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
      }, 520)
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

  useLayoutEffect(() => {
    const bar = barRef.current
    if (!visible || !bar) return
    const content = bar.closest<HTMLElement>(
      '[data-slot="dialog-content"], [data-slot="drawer-content"], [data-slot="app-shell-main"], [data-slot="dialog-body"], [data-slot="drawer-body"]',
    )
    const areas = inDrawer ? [] : [bar.ownerDocument.documentElement]
    if (content) areas.push(content)
    const shell = bar.matches(pageBarSelector) ? bar.closest<HTMLElement>('[data-slot="app-shell"]') : null
    if (shell) areas.push(shell)

    const diffPanel = expandedDiff ? diffRef.current : null
    const dialogChrome = diffPanel && content?.dataset.slot === 'dialog-content'
      ? content.querySelectorAll<HTMLElement>(
        ':scope > [data-slot="dialog-panel"] > :is([data-slot="dialog-header"], [data-slot="dialog-footer"])',
      )
      : []
    const updateClearance = () => {
      const bounds = bar.getBoundingClientRect()
      if (diffPanel) {
        // Use the bar and fixed dialog elements so the diff cannot affect its own limit.
        const chromeHeight = Array.from(dialogChrome).reduce((total, element) => total + element.offsetHeight, 0)
        bar.style.setProperty('--ui-save-bar-fixed-height', `${Math.ceil(bounds.height) + chromeHeight}px`)
      }
      const top = diffPanel ? Math.min(bounds.top, diffPanel.getBoundingClientRect().top) : bounds.top
      const height = Math.ceil(bounds.bottom - top)
      for (const area of areas) updateSaveBarHeight(area, bar, height)
    }
    updateClearance()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(updateClearance) : undefined
    observer?.observe(bar, { box: 'border-box' })
    if (diffPanel) observer?.observe(diffPanel, { box: 'border-box' })
    for (const element of dialogChrome) observer?.observe(element, { box: 'border-box' })
    return () => {
      observer?.disconnect()
      if (diffPanel) bar.style.removeProperty('--ui-save-bar-fixed-height')
      for (const area of areas) updateSaveBarHeight(area, bar, 0)
    }
  }, [visible, modalTarget, inDrawer, expandedDiff])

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

  const reasonToggle = canCollapseReason && (
    <Button
      size="sm"
      variant="ghost"
      aria-expanded={reasonOpen}
      aria-controls={reasonPanelId}
      className="shrink-0 px-1.5"
      onClick={event => {
        if (reasonOpen && reasonInputRef.current === event.currentTarget.ownerDocument.activeElement) {
          event.currentTarget.focus({ preventScroll: true })
        }
        focusReason.current = !reasonOpen
        setReasonExpanded(!reasonOpen)
      }}
    >
      {t(reasonOpen ? 'saveBarHideReason' : 'saveBarAddReason')}
    </Button>
  )

  const copyConfirmation = confirm && (
    <CopyButton compact className="shrink-0" value={confirm.expected.trim()} label={t('saveBarCopyConfirmation')}
      disabled={disabled || saving || confirm.disabled} />
  )

  const bar = visible && (
    <motion.aside
      ref={barRef}
      data-slot="save-bar"
      data-tone={tone}
      data-placement={inDrawer ? 'drawer' : 'floating'}
      aria-label={t('unsavedChanges')}
      className={cn(
        'bottom-[var(--ui-save-bar-inset)]',
        inDrawer
          ? 'absolute inset-x-3'
          : 'fixed left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2',
        inModal ? 'z-[60]' : 'z-40',
        'flex flex-col rounded-xl border bg-panel2 px-2.5 py-1.5 shadow-[var(--elevation-4)] sm:px-3',
        !inDrawer && (reason || confirm) && 'min-w-[min(calc(100%-1.5rem),28rem)] max-w-[min(calc(100%-1.5rem),40rem)]',
        tone === 'default' && 'border-[color:color-mix(in_srgb,var(--accent)_38%,var(--line-strong))]',
        className,
      )}
      initial={reducedMotion ? false : { opacity: 0, y: motionOffset }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: motionOffset }}
      transition={motionTransition('feedback', reducedMotion)}
    >
      {(summary != null || targetLabel != null) && (
        <div className="mb-1.5 grid min-w-0 gap-0.5 border-b border-line/60 pb-1.5 text-xs [overflow-wrap:anywhere]">
          {targetLabel != null && (
            <div data-slot="save-bar-target" className="flex min-w-0 items-center gap-1 font-semibold text-text">
              <span className="min-w-0">{targetLabel}</span>
              {copyConfirmation}
            </div>
          )}
          {summary != null && <div data-slot="save-bar-summary" className="text-muted">{summary}</div>}
        </div>
      )}
      {confirm && (
        <div data-slot="save-bar-confirm" className={cn('mb-1.5 grid min-w-0 gap-1', !(reason && reasonOpen) && 'border-b border-line/60 pb-1.5')}>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
            <label htmlFor={confirmId} className="min-w-0 flex-1 text-xs font-medium text-text [overflow-wrap:anywhere]">
              {confirm.label ?? t('saveBarConfirmLabel', { expected: confirm.expected })}
            </label>
            {targetLabel == null && copyConfirmation}
            {reasonToggle}
          </div>
          <div className="relative min-w-0">
            <Input
              type="text"
              id={confirmId}
              autoComplete="off"
              spellCheck={false}
              data-1p-ignore=""
              className={cn('font-mono pr-9 text-xs placeholder:text-muted sm:text-sm', confirmMatches && 'border-ok focus:border-ok')}
              placeholder={confirm.placeholder ?? confirm.expected}
              disabled={disabled || saving || confirm.disabled}
              value={confirmValue}
              onChange={event => {
                const value = event.currentTarget.value
                if (confirm.value === undefined) setConfirmDraft(value)
                confirm.onChange?.(value)
              }}
              onKeyDown={handleFieldEnter}
            />
            {confirmMatches && <Check
              aria-hidden="true"
              data-slot="save-bar-confirm-match"
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ok"
            />}
          </div>
        </div>
      )}
      {reason && (
        <div
          id={canCollapseReason ? reasonPanelId : undefined}
          data-slot="save-bar-reason"
          hidden={!reasonOpen}
          className="mb-1.5 flex items-center gap-1.5 border-b border-line/60 pb-1.5"
        >
          {reasonOpen && <>
            <Input
              ref={reasonInputRef}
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
              onFocus={() => {
                if (canCollapseReason && reasonExpanded === null) setReasonExpanded(true)
              }}
              onChange={event => reason.onChange(event.currentTarget.value)}
              onKeyDown={handleFieldEnter}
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
          </>}
        </div>
      )}
      <div className={cn('flex items-center gap-2 sm:gap-2.5', !confirm && canCollapseReason ? 'flex-wrap' : 'flex-nowrap')}>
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
            ref={diffRef}
            id={diffId}
            data-slot="save-bar-diff"
            role="region"
            aria-label={t('saveBarDiff')}
            hidden={!expandedDiff}
            className="absolute bottom-[calc(100%+0.5rem)] left-1/2 w-[min(36rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-lg border border-line bg-panel p-3 shadow-[var(--highlight-inset),var(--elevation-3)]"
          >
            {expandedDiff && <>
              <p className="mb-2 text-sm font-semibold text-text">{t('saveBarDiff')}</p>
              {diff}
            </>}
          </div>
        )}
        {!confirm && reasonToggle}
        <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
          {onDiscard !== undefined && (
            <Button size="sm" variant="ghost" onClick={confirm && confirm.value === undefined ? () => {
              setConfirmDraft('')
              onDiscard()
            } : onDiscard} disabled={disabled || saving || discardDisabled}>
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
