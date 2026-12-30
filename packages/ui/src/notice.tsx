// Инлайн-уведомление об успешном действии (запущенная операция,
// привязка и т.п.): зеленая полоса с текстом и кнопкой закрытия.
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import type { ReactNode } from 'react'
import { cn } from './cn'
import { AlertTriangle, CheckCircle2, CircleAlert, Info, X } from './icons'
import { IconButton } from './icon-button'

export interface InlineNoticeProps {
  text: string
  onClose: () => void
}

export function InlineNotice({ text, onClose }: InlineNoticeProps) {
  const { t } = useUIStrings()
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-ok/40 bg-ok-soft px-3 py-1.5 text-sm text-ok">
      <span className="min-w-0 truncate" title={text}>
        {text}
      </span>
      <IconButton
        compact
        onClick={onClose}
        label={t('dismissNotice')}
        icon={<X className="size-4" aria-hidden="true" />}
      />
    </div>
  )
}

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger'

export interface NoticeProps {
  tone?: NoticeTone
  title?: ReactNode
  children?: ReactNode
  icon?: ReactNode | false
  action?: ReactNode
  onClose?: () => void
  closeLabel?: string
  role?: 'status' | 'alert' | 'none'
  className?: string
}

const noticeTones = {
  info: { surface: 'border-info/40 bg-info-soft', icon: 'text-info', Icon: Info },
  success: { surface: 'border-ok/40 bg-ok-soft', icon: 'text-ok', Icon: CheckCircle2 },
  warning: { surface: 'border-warn/40 bg-warn-soft', icon: 'text-warn', Icon: AlertTriangle },
  danger: { surface: 'border-danger/40 bg-danger-soft', icon: 'text-danger', Icon: CircleAlert },
} satisfies Record<NoticeTone, { surface: string; icon: string; Icon: typeof Info }>

export function Notice({
  tone = 'info', title, children, icon, action, onClose, closeLabel,
  role = tone === 'danger' ? 'alert' : 'status', className,
}: NoticeProps) {
  const { t } = useUIStrings()
  const { surface, icon: iconTone, Icon } = noticeTones[tone]
  return (
    <div
      role={role === 'none' ? undefined : role}
      className={cn('flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 rounded-md border px-3 py-2 text-sm text-text', surface, className)}
    >
      <div className="flex min-w-0 flex-[1_1_12rem] items-start gap-2">
        {icon !== false && (
          <span aria-hidden="true" className={cn('mt-0.5 shrink-0 [&>svg]:size-4', iconTone)}>
            {icon === undefined ? <Icon /> : icon}
          </span>
        )}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {title != null && <div className="font-semibold">{title}</div>}
          {children}
        </div>
      </div>
      {(action != null || onClose) && (
        <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
          {action}
          {onClose && (
            <IconButton compact label={closeLabel ?? t('dismissNotice')} onClick={onClose} icon={<X aria-hidden="true" className="size-4" />} />
          )}
        </div>
      )}
    </div>
  )
}
