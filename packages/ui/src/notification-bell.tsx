import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { Bell, CheckCircle2, CircleAlert, Info, TriangleAlert } from './icons'
import { Popover } from './popover'
import { useNotificationFeed } from './toast'
import { OPEN_MODAL_DIALOG } from './use-hotkeys'

const appearance = {
  info: { Icon: Info, color: 'text-info', label: 'notificationInfo' },
  success: { Icon: CheckCircle2, color: 'text-ok', label: 'notificationSuccess' },
  warning: { Icon: TriangleAlert, color: 'text-warn', label: 'notificationWarning' },
  danger: { Icon: CircleAlert, color: 'text-danger', label: 'notificationDanger' },
} as const

export interface NotificationBellProps {
  className?: string
  contentClassName?: string
}

export function NotificationBell({ className, contentClassName }: NotificationBellProps) {
  const { t } = useUIStrings()
  const { entries, unreadCount, markAllRead, clearHistory } = useNotificationFeed()
  const [open, setOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusedElement = useRef<HTMLElement | null>(null)
  const label = t('notifications')
  const canClear = entries.some(entry => !entry.persistent || !entry.actions.some(action => action.keepOpen === true))
  useEffect(() => {
    if (open && entries.some(entry => !entry.read)) markAllRead()
  }, [open, entries, markAllRead])

  useLayoutEffect(() => {
    if (!open) {
      focusedElement.current = null
      return
    }
    const previous = focusedElement.current
    const target = heading.current
    if (!previous || previous.isConnected || !target) return

    // Let other surfaces claim focus before restoring it after a removal.
    const frame = requestAnimationFrame(() => {
      if (focusedElement.current !== previous) return
      focusedElement.current = null
      if (!target.isConnected || target.closest('[inert], [aria-hidden="true"]')) return
      const doc = target.ownerDocument
      if (!doc.hasFocus() || (doc.activeElement && doc.activeElement !== doc.body)) return
      const anotherModal = Array.from(doc.querySelectorAll(OPEN_MODAL_DIALOG)).some(dialog =>
        !dialog.contains(target) && !dialog.closest('[inert], [aria-hidden="true"]'),
      )
      if (!anotherModal) target.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [entries, open])

  return (
    <Popover label={label} open={open} onOpenChange={setOpen} align="end"
      onFocusCapture={event => {
        if (event.target instanceof HTMLElement && event.currentTarget.contains(event.target)) focusedElement.current = event.target
      }}
      onBlurCapture={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) focusedElement.current = null
      }}
      className={cn('z-[95] w-[min(22rem,var(--radix-popover-content-available-width))] p-0 [overflow-wrap:anywhere]', contentClassName)}
      trigger={<Button variant="ghost" aria-label={unreadCount ? t('unreadNotifications', { count: unreadCount }) : label}
        className={cn('relative size-8 shrink-0 px-0', className)}>
        <Bell className="size-4" aria-hidden="true" />
        {unreadCount > 0 && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 grid min-h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-0.5 text-[10px] leading-none font-semibold text-accent-ink tabular-nums">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>}
      </Button>}>
      <div className="sticky top-0 z-10 flex min-h-11 items-center justify-between gap-2 border-b border-line bg-panel px-3 py-1">
        <h2 ref={heading} tabIndex={entries.length === 0 ? 0 : -1}
          className="rounded-sm text-sm font-semibold text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{label}</h2>
        {canClear && <Button variant="ghost" size="sm"
          onClick={() => clearHistory({ keepPersistentActions: true })}>
          {t('clearNotifications')}
        </Button>}
      </div>
      {entries.length === 0 ? <p className="px-3 py-4 text-sm text-muted">{t('notificationsEmpty')}</p> : (
        <ul role="list" className="divide-y divide-line">
          {entries.map(entry => {
            const { Icon, color, label: tone } = appearance[entry.tone]
            return (
              <li key={entry.id} className="flex items-start gap-2 px-3 py-2.5">
                <Icon className={cn('mt-0.5 size-4 shrink-0', color)} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span className="sr-only">{t(tone)} </span>
                  {entry.title != null && <p className="text-sm font-medium text-text">{entry.title}</p>}
                  {entry.description != null && <p className="text-xs text-muted">{entry.description}</p>}
                  {entry.actions.length > 0 && <div className="mt-1 flex flex-wrap gap-1">
                    {entry.actions.map((action, index) => <Button key={index} size="sm" variant={action.variant ?? 'outline'}
                      className="max-w-full whitespace-normal [overflow-wrap:anywhere]" onClick={() => action.onAct()}>{action.label}</Button>)}
                  </div>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Popover>
  )
}
