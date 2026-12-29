import { useRef, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { Dialog, type DialogProps } from './dialog'
import { Spinner } from './spinner'

export interface ConfirmDialogProps {
  role?: DialogProps['role']
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description?: ReactNode
  confirmLabel: ReactNode
  cancelLabel?: ReactNode
  tone?: 'default' | 'danger'
  pending?: boolean
  preview?: ReactNode
  confirmDisabled?: boolean
  children?: ReactNode
}

export function ConfirmDialog({
  open, onClose, onConfirm, title, description, confirmLabel, cancelLabel,
  tone = 'default', role = tone === 'danger' ? 'alertdialog' : 'dialog', pending = false, preview, confirmDisabled, children,
}: ConfirmDialogProps) {
  const { t } = useUIStrings()
  const cancel = useRef<HTMLButtonElement>(null)
  const pendingStatus = pending && <span role="status" className="sr-only">{t('operationRunning')}</span>

  return (
    <Dialog
      open={open}
      role={role}
      onClose={onClose}
      title={title}
      description={description}
      descriptionVisible
      closeDisabled={pending}
      initialFocusRef={pending ? undefined : cancel}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {pendingStatus}
          <Button ref={cancel} variant="outline" onClick={onClose} disabled={pending}>
            {cancelLabel ?? t('cancel')}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={pending || confirmDisabled}>
            {pending && <Spinner />}
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {preview}
        {children}
      </div>
    </Dialog>
  )
}

export interface ActionPreviewProps {
  title?: string
  detail: ReactNode
  impact?: ReactNode
  tone?: ConfirmDialogProps['tone']
  className?: string
}

export function ActionPreview({ title, detail, impact, tone = 'default', className }: ActionPreviewProps) {
  const { t } = useUIStrings()
  const heading = title ?? t('actionPreview')
  return (
    <section
      aria-label={heading}
      className={cn(
        'space-y-3 rounded-md border p-3 text-sm [overflow-wrap:anywhere]',
        tone === 'danger' ? 'border-danger/40 bg-danger-soft' : 'border-line bg-panel2',
        className,
      )}
    >
      <div>
        <div className="font-medium text-text">{heading}</div>
        <div className="mt-1 text-text">{detail}</div>
      </div>
      {impact != null && (
        <div className="border-t border-line pt-2">
          <div className={cn('font-medium', tone === 'danger' ? 'text-danger' : 'text-text')}>{t('actionImpact')}</div>
          <div className="mt-1 text-text">{impact}</div>
        </div>
      )}
    </section>
  )
}
