import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { animate, AnimatePresence, motion, useIsPresent, useMotionValue } from 'motion/react'
import { CheckCircle2, ChevronDown, CircleAlert, Info, TriangleAlert, X } from './icons'
import { motionTransition, MOTION_VARIANTS, useReducedMotion } from './motion'
import { Button, type ButtonProps } from './button'
import { cn } from './cn'
import { ElapsedTime } from './elapsed-time'
import { IconButton } from './icon-button'
import { ProgressBar, SegmentedMeter, type ProgressBarProps, type SegmentedMeterProps } from './progress'
import { Spinner } from './spinner'
import { ToastTargetContext, useToastPortal } from './modal-toast'

const DEFAULT_DURATION = 7000
const MAX_TIMEOUT = 2_147_483_647

export interface ToastAction {
  label: string
  onAct: () => void
  variant?: 'outline' | 'ghost'
  keepOpen?: boolean
}

export type ToastTone = 'info' | 'success' | 'warning' | 'danger'
export type ToastPosition = 'top-right' | 'bottom-right' | 'bottom-center'

export type ToastProgress =
  | { value: number; label?: ReactNode; tone?: ProgressBarProps['tone'] }
  | { segments: SegmentedMeterProps['segments']; label?: string }

export interface ToastOptions {
  /** Reuse an ID to update a notification in place and restart its lifetime. */
  id?: string
  message?: string
  title?: string
  description?: string
  tone?: ToastTone
  action?: ToastAction
  actions?: readonly ToastAction[]
  loading?: boolean
  /** Unix time in milliseconds or an ISO timestamp. */
  startedAt?: number | string
  progress?: number | ToastProgress
  details?: ReactNode
  detailsLabel?: string
  defaultDetailsOpen?: boolean
  /** Visible time in milliseconds. Defaults to 7000, or null while loading.
   * Use 0, null or Infinity to keep the toast until it is dismissed.
   */
  duration?: number | null
  onDismiss?: () => void
}

type ToastItem = ToastOptions & {
  id: string
  lifetime: { total: number; remaining: number } | null
}

type DismissReason = 'dismiss' | 'expire' | 'complete'

interface ToastContextValue {
  show: (options: ToastOptions) => string
  /** Close the toast, mark its history entry read and remove its actions. */
  dismiss: (id: string) => void
  dismissAll: () => void
}

const ToastContext = createContext<ToastContextValue | null>(null)
const NO_TOASTS: ToastContextValue = {
  show: ({ id } = {}) => id ?? '',
  dismiss: () => {},
  dismissAll: () => {},
}

/** Notifications are optional. Without a provider show returns the supplied ID or an empty string. */
export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? NO_TOASTS
}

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

const EMPTY_FEED: NotificationFeed = {
  entries: [], unreadCount: 0, markAllRead: () => {}, clearHistory: () => {},
}
const getEmptyFeed = () => EMPTY_FEED
const subscribeToEmptyFeed = () => () => {}

function createNotificationHistory() {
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
        const actions = reason !== 'complete' && entry.persistent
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

const NotificationFeedContext = createContext<ReturnType<typeof createNotificationHistory> | null>(null)

export function useNotificationFeed(): NotificationFeed {
  const history = useContext(NotificationFeedContext)
  return useSyncExternalStore(
    history?.subscribe ?? subscribeToEmptyFeed,
    history?.getSnapshot ?? getEmptyFeed,
    history?.getInitialSnapshot ?? getEmptyFeed,
  )
}

const TONES = {
  info: { Icon: Info, text: 'text-info', progress: 'bg-info' },
  success: { Icon: CheckCircle2, text: 'text-ok', progress: 'bg-ok' },
  warning: { Icon: TriangleAlert, text: 'text-warn', progress: 'bg-warn' },
  danger: { Icon: CircleAlert, text: 'text-danger', progress: 'bg-danger' },
} satisfies Record<ToastTone, { Icon: typeof Info; text: string; progress: string }>

const POSITIONS: Record<ToastPosition, string> = {
  'top-right': 'inset-x-3 top-[var(--ui-toast-top,4rem)] max-h-[calc(100dvh_-_var(--ui-toast-top,4rem)_-_max(1rem,env(safe-area-inset-bottom)))] flex-col sm:right-4 sm:left-auto',
  'bottom-right': 'inset-x-3 bottom-[var(--ui-toast-bottom,max(1rem,env(safe-area-inset-bottom)))] max-h-[calc(100dvh_-_var(--ui-toast-top,1rem)_-_var(--ui-toast-bottom,max(1rem,env(safe-area-inset-bottom))))] flex-col-reverse sm:right-4 sm:left-auto',
  'bottom-center': 'inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] max-h-[calc(100dvh_-_var(--ui-toast-top,1rem)_-_max(1rem,env(safe-area-inset-bottom)))] flex-col-reverse sm:left-1/2 sm:right-auto sm:-translate-x-1/2',
}

// The button keeps the shared touch target. Its label carries the compact visual surface.
function ToastActionButton({ variant = 'outline', children, className, ...props }: ButtonProps) {
  return (
    <Button
      {...props}
      size="sm"
      variant="ghost"
      className={cn('group h-auto min-h-7 p-0 hover:bg-transparent focus-visible:outline-none', className)}
    >
      <span className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-md text-xs font-medium leading-4 whitespace-normal [overflow-wrap:anywhere] group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-focus',
        variant === 'outline'
          ? 'border border-control bg-transparent px-2.5 py-1 text-text group-hover:border-control-hover group-hover:bg-panel2 group-active:bg-selected'
          : 'px-2 py-1 text-muted group-hover:bg-panel2 group-hover:text-text group-active:bg-selected',
      )}>{children}</span>
    </Button>
  )
}

interface ToastCardProps {
  item: ToastItem
  visible: boolean
  onDismiss: (item: ToastItem) => void
  onExpire: (item: ToastItem) => void
  onAction: (item: ToastItem, action: ToastAction) => void
}

function ToastEntry({ visible, ...card }: ToastCardProps) {
  return visible ? <ToastCard {...card} /> : null
}

function ToastCard({ item, onDismiss, onExpire, onAction }: Omit<ToastCardProps, 'visible'>) {
  const { t } = useUIStrings()
  const isPresent = useIsPresent()
  const reducedMotion = useReducedMotion()
  const [hovered, setHovered] = useState(false)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [focused, setFocused] = useState(false)
  const detailsId = useId()
  const [detailsOpen, setDetailsOpen] = useState(item.defaultDetailsOpen ?? false)
  const countdown = useMotionValue(1)
  const { lifetime, loading, progress, details } = item
  const hasDetails = details != null
  const expanded = hasDetails && detailsOpen
  const indeterminate = loading && progress === undefined
  const paused = hovered || focused || expanded || !isPresent

  useLayoutEffect(() => {
    cardRef.current?.toggleAttribute('inert', !isPresent)
  }, [isPresent])

  useEffect(() => {
    if (focused && !cardRef.current?.contains(document.activeElement)) setFocused(false)
  }, [focused, item, expanded, isPresent])

  useEffect(() => {
    if (lifetime === null) return
    countdown.set(lifetime.remaining / lifetime.total)
    if (paused) return

    const started = performance.now()
    const deadline = started + lifetime.remaining
    let timeout: ReturnType<typeof setTimeout>
    const expire = () => {
      const remaining = deadline - performance.now()
      if (remaining > 0) {
        timeout = setTimeout(expire, Math.min(Math.ceil(remaining), MAX_TIMEOUT))
      } else {
        onExpire(item)
      }
    }
    expire()

    const animation = reducedMotion ? undefined : animate(countdown, 0, {
      duration: lifetime.remaining / 1000,
      ease: 'linear',
    })
    return () => {
      clearTimeout(timeout)
      animation?.stop()
      lifetime.remaining = Math.max(0, deadline - performance.now())
    }
  }, [item, lifetime, onExpire, paused, countdown, reducedMotion])

  const tone = item.tone ?? 'info'
  const { Icon, text, progress: progressColor } = TONES[tone]
  const operationTone = tone === 'info' ? 'info' : 'accent'
  const description = item.description ?? (item.title === undefined ? undefined : item.message)

  const inlineAction = !item.actions?.length && !hasDetails
  const renderAction = (action: ToastAction, index: number) => (
    <ToastActionButton
      key={index}
      variant={action.variant}
      className={inlineAction ? 'max-w-[45%] shrink-0' : 'max-w-full'}
      disabled={!isPresent}
      onClick={() => onAction(item, action)}
    >
      {action.label}
    </ToastActionButton>
  )

  return (
    <motion.div
      ref={cardRef}
      layout={reducedMotion ? false : 'position'}
      initial={reducedMotion ? false : 'hidden'}
      animate="visible"
      exit="exit"
      variants={MOTION_VARIANTS.notice}
      transition={{ ...motionTransition('feedback', reducedMotion), layout: motionTransition('layout', reducedMotion) }}
      className={cn(
        'relative flex w-full shrink-0 items-center gap-2 overflow-hidden rounded-md border border-line bg-panel py-2 pr-2.5 pl-3.5 text-sm text-text shadow-[var(--elevation-2)]',
        isPresent && 'pointer-events-auto',
      )}
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
      aria-hidden={!isPresent || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false)
        }
      }}
    >
      <span
        aria-hidden="true"
        data-slot="toast-rail"
        className={cn('pointer-events-none absolute inset-y-0 left-0 w-[3px]', progressColor)}
      />
      <span aria-hidden="true" className="relative size-4 shrink-0 self-start">
        <AnimatePresence initial={false}>
          <motion.span
            key={loading ? 'loading' : tone}
            className="absolute inset-0"
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.statusIcon}
            transition={motionTransition('feedback', reducedMotion)}
          >
            {loading ? <Spinner className={tone === 'info' ? text : 'text-accent-text'} /> : <Icon className={cn('size-4', text)} />}
          </motion.span>
        </AnimatePresence>
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {loading && <span className="sr-only">{t('operationRunning')}</span>}
            {item.title === undefined && (item.description === undefined ? item.message : null)}
            {item.title !== undefined && <div className="font-semibold">{item.title}</div>}
            {description !== undefined && <div className="text-xs text-muted">{description}</div>}
          </div>
          {loading && <ElapsedTime startedAt={item.startedAt} />}
        </div>
        {progress !== undefined && (
          typeof progress === 'object' && 'segments' in progress
            ? <SegmentedMeter {...progress} size="sm" showLegend className="mt-2" />
            : <ProgressBar
                {...(typeof progress === 'number' ? { value: progress } : progress)}
                tone={(typeof progress === 'number' ? undefined : progress.tone) ?? operationTone}
                size="sm"
                className="mt-2"
              />
        )}
        {!inlineAction && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {item.action !== undefined && renderAction(item.action, -1)}
            {item.actions?.map(renderAction)}
            {hasDetails && (
              <ToastActionButton
                variant="ghost"
                className="max-w-full"
                disabled={!isPresent}
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={() => setDetailsOpen(!expanded)}
              >
                <span>{expanded ? t('hideToastDetails') : item.detailsLabel ?? t('details')}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-3 shrink-0 transition-transform duration-(--motion-fast) ui-motion-reduce:transition-none',
                    expanded && 'rotate-180',
                  )}
                />
              </ToastActionButton>
            )}
          </div>
        )}
        {hasDetails && (
          <div
            id={detailsId}
            aria-hidden={!expanded || undefined}
            className={cn(
              'grid transition-[grid-template-rows] ui-motion-reduce:transition-none',
              expanded ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr]',
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                role="group"
                aria-label={t('toastDetails')}
                tabIndex={expanded ? 0 : -1}
                className="mt-1.5 max-h-[min(14rem,40dvh)] overflow-y-auto overscroll-contain rounded text-xs text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              >
                {details}
              </div>
            </div>
          </div>
        )}
      </div>
      {inlineAction && item.action !== undefined && renderAction(item.action, -1)}
      <div className="shrink-0 self-start">
        <IconButton
          compact
          disabled={!isPresent}
          label={t('closeNotification')}
          onClick={() => onDismiss(item)}
          icon={<X aria-hidden="true" className="size-3.5" />}
        />
      </div>
      {indeterminate && (
        <div
          role="progressbar"
          aria-label={t('progress')}
          className="pointer-events-none absolute bottom-0 left-[3px] right-0 h-0.5 overflow-hidden"
        >
          <div className={cn('ui-progress-wave h-full', tone === 'info' ? progressColor : 'bg-accent')} />
        </div>
      )}
      {!indeterminate && lifetime !== null && !reducedMotion && <motion.div
        aria-hidden="true"
        data-slot="toast-progress"
        className={cn('pointer-events-none absolute bottom-0 left-[3px] right-0 h-0.5 origin-left opacity-65', progressColor)}
        style={{ scaleX: countdown }}
      />}
    </motion.div>
  )
}

export interface ToastProviderProps {
  children: ReactNode
  /** Defaults to top-right. Set --ui-toast-top or --ui-toast-bottom to offset the corresponding stack. */
  position?: ToastPosition
  /** Maximum number of visible toasts. Defaults to 3. Queued toasts pause their timers. */
  maxVisible?: number
  /** Keep recent events in memory. True keeps up to 60 entries. */
  keepHistory?: boolean | number
}

function SyncToastHistory({ sync }: { sync: () => void }) {
  useLayoutEffect(sync, [sync])
  return null
}

export function ToastProvider({ children, position = 'top-right', maxVisible = 3, keepHistory = false }: ToastProviderProps) {
  const { t } = useUIStrings()
  const [items, setItems] = useState<ToastItem[]>([])
  const { host, home, registerTarget } = useToastPortal()
  const historyLimit = keepHistory === true ? 60 : typeof keepHistory === 'number' && Number.isFinite(keepHistory)
    ? Math.max(0, Math.floor(keepHistory)) : 0
  const historyEnabled = historyLimit > 0
  const history = useMemo(() => historyEnabled ? createNotificationHistory() : null, [historyEnabled])
  const historyRef = useRef(history)
  const historyLimitRef = useRef(historyLimit)
  const prefix = useId()
  const nextId = useRef(1)

  const currentItems = useRef<ToastItem[]>([])
  const visibleLimit = Math.max(0, Math.floor(maxVisible)) || 0
  const visibleCountRef = useRef(visibleLimit)
  const getVisibleIds = useCallback(() => new Set(
    currentItems.current.slice(0, visibleCountRef.current).map(item => item.id),
  ), [])

  const syncHistory = useCallback(() => {
    historyRef.current = history
    historyLimitRef.current = historyLimit
    visibleCountRef.current = visibleLimit
    historyRef.current?.syncVisible(getVisibleIds(), historyLimitRef.current)
  }, [getVisibleIds, history, historyLimit, visibleLimit])

  const dismissMatching = useCallback((
    matches: (item: ToastItem) => boolean, reason: DismissReason, completedId?: string,
  ) => {
    const removed = currentItems.current.filter(matches)
    if (removed.length) {
      currentItems.current = currentItems.current.filter((item) => !matches(item))
      setItems(currentItems.current)
    }
    if (removed.length || completedId !== undefined) {
      const ids = completedId === undefined ? removed.map(item => item.id) : [completedId]
      historyRef.current?.settle(new Set(ids), reason, getVisibleIds())
    }
    const errors: unknown[] = []
    for (const item of removed) {
      try { item.onDismiss?.() } catch (error) { errors.push(error) }
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Toast dismissal callbacks failed')
  }, [getVisibleIds])

  const dismiss = useCallback((id: string) => {
    dismissMatching((item) => item.id === id, 'complete', id)
  }, [dismissMatching])

  const dismissItem = useCallback((item: ToastItem) => {
    dismissMatching((candidate) => candidate === item, 'dismiss')
  }, [dismissMatching])

  const expireItem = useCallback((item: ToastItem) => {
    dismissMatching((candidate) => candidate === item, 'expire')
  }, [dismissMatching])

  const dismissAll = useCallback(() => dismissMatching(() => true, 'dismiss'), [dismissMatching])

  const runAction = useCallback((item: ToastItem, action: ToastAction) => {
    historyRef.current?.markRead(item.id)
    action.onAct()
    if (!action.keepOpen) dismissItem(item)
  }, [dismissItem])

  const show = useCallback((options: ToastOptions) => {
    const id = options.id ?? `toast-${prefix}-${nextId.current++}`
    const { duration = options.loading ? null : DEFAULT_DURATION } = options
    const persistent = duration === 0 || duration === null || duration === Infinity
    const total = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_DURATION
    const item = { ...options, id, lifetime: persistent ? null : { total, remaining: total } }
    const current = currentItems.current
    currentItems.current = current.some((candidate) => candidate.id === id)
      ? current.map((candidate) => candidate.id === id ? item : candidate)
      : [item, ...current]
    setItems(currentItems.current)
    const history = historyRef.current
    if (history) {
      const actions = [...(item.action ? [item.action] : []), ...(item.actions ?? [])].map(action => {
        const feedAction: ToastAction = {
          ...action,
          onAct: () => {
            if (history !== historyRef.current) return
            const available = persistent && action.keepOpen === true
              ? history.getSnapshot().entries.find(entry => entry.id === id)?.actions.includes(feedAction)
              : currentItems.current.includes(item)
            if (!available) return
            runAction(item, action)
          },
        }
        return feedAction
      })
      const entry: NotificationEntry = {
        id,
        title: item.title ?? (item.description === undefined ? item.message : undefined),
        description: item.description ?? (item.title === undefined ? undefined : item.message),
        tone: item.tone ?? 'info',
        read: false,
        persistent,
        actions,
      }
      history.record(entry, historyLimitRef.current, getVisibleIds())
    }
    return id
  }, [getVisibleIds, prefix, runAction])

  const value = useMemo(() => ({ show, dismiss, dismissAll }), [show, dismiss, dismissAll])
  const visibleCount = Math.min(items.length, visibleLimit)
  const overflow = items.length - visibleCount

  return (
    <ToastContext.Provider value={value}>
      {/* Commit the history settings before consumers run their layout effects. */}
      <SyncToastHistory sync={syncHistory} />
      <NotificationFeedContext.Provider value={history}>
        <ToastTargetContext.Provider value={registerTarget}>{children}</ToastTargetContext.Provider>
      </NotificationFeedContext.Provider>
      <div ref={home} className="contents" />
      {host && createPortal(<div
        className={cn('pointer-events-none fixed z-(--ui-z-toast) -mx-2 -mt-2 -mb-4 flex items-center gap-2 overflow-y-auto overscroll-contain px-2 pt-2 pb-4 sm:w-[25rem]', POSITIONS[position])}
        data-slot="toast-viewport"
        data-position={position}
        role="region"
        aria-label={t('notifications')}
      >
        <AnimatePresence initial={false}>
          {items.map((item, index) => (
            <ToastEntry key={item.id} item={item} visible={index < visibleCount}
              onDismiss={dismissItem} onExpire={expireItem} onAction={runAction} />
          ))}
        </AnimatePresence>
        {overflow > 0 && (
          <div className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 self-end rounded-full border border-line bg-panel px-2.5 py-0.5 text-xs text-muted shadow-[var(--elevation-1)]">
            <span>{t('moreNotifications', { count: overflow })}</span>
            <Button size="sm" variant="ghost" className="rounded-full" onClick={dismissAll}>
              {t('dismissAllNotifications')}
            </Button>
          </div>
        )}
      </div>, host)}
    </ToastContext.Provider>
  )
}
