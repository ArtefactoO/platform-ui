import { useState, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { CopyButton } from './copy-button'
import { Dialog } from './dialog'
import { Spinner } from './spinner'

export interface SecretRevealDialogProps {
  open: boolean
  onClose: () => void
  title: string
  value: string | null
  meta?: ReactNode
  warning: ReactNode
  maskedByDefault?: boolean
  accessDisabled?: boolean
  verifying?: boolean
  /** Pass true to show the default verification error. */
  verificationError?: ReactNode
  onRetryVerify?: () => void
  description?: ReactNode
}

export function SecretRevealDialog({
  open, onClose, title, value, meta, warning, maskedByDefault = false, accessDisabled = false, description,
  verifying = false, verificationError, onRetryVerify,
}: SecretRevealDialogProps) {
  const { t } = useUIStrings()

  const hasError = verificationError != null && verificationError !== false
  const blocked = accessDisabled || verifying || hasError

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose}>{t('close')}</Button></div>}
    >
      {open && (
        <div className="space-y-3">
          {verifying ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted"><Spinner />{t('secretVerifying')}</p>
          ) : hasError && (
            <div className="space-y-2">
              <div role="alert" className="text-sm text-danger [overflow-wrap:anywhere]">
                {verificationError === true ? t('secretVerificationFailed') : verificationError}
              </div>
              {onRetryVerify && <Button variant="outline" size="sm" onClick={onRetryVerify}>{t('retry')}</Button>}
            </div>
          )}
          {(value !== null || blocked) && (
            <SecretContent value={blocked ? null : value} meta={meta} warning={warning} maskedByDefault={maskedByDefault} />
          )}
        </div>
      )}
    </Dialog>
  )
}

function SecretContent({ value, meta, warning, maskedByDefault }: {
  value: string | null
  meta?: ReactNode
  warning: ReactNode
  maskedByDefault: boolean
}) {
  const { t } = useUIStrings()
  const [revealedValue, setRevealedValue] = useState<string | null>(null)
  if (revealedValue !== null && revealedValue !== value) setRevealedValue(null)
  const visible = value !== null && (!maskedByDefault || revealedValue === value)

  return (
    <div className="space-y-3">
      {meta != null && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
      <div className="rounded-md border border-warn/40 bg-warn-soft p-3 text-sm text-warn [overflow-wrap:anywhere]">
        {warning}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 flex-1 whitespace-pre-wrap rounded-md border border-line bg-panel2 px-3 py-2 text-sm text-text [overflow-wrap:anywhere]">
          {visible ? <code>{value}</code> : <span className="text-muted">{t('secretHidden')}</span>}
        </div>
        <CopyButton label={t('copyValue')} value={value ?? ''} disabled={value === null} className="shrink-0" />
      </div>
      {maskedByDefault && (
        <Button size="sm" variant="outline" disabled={value === null} onClick={() => setRevealedValue(visible ? null : value)}>
          {t(visible ? 'hideSecret' : 'revealSecret')}
        </Button>
      )}
    </div>
  )
}
