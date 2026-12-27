import { useState, type ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
import { CopyButton } from './copy-button'
import { Dialog } from './dialog'

export interface SecretRevealDialogProps {
  open: boolean
  onClose: () => void
  title: string
  value: string | null
  meta?: ReactNode
  warning: ReactNode
  maskedByDefault?: boolean
  accessDisabled?: boolean
  description?: ReactNode
}

export function SecretRevealDialog({
  open, onClose, title, value, meta, warning, maskedByDefault = false, accessDisabled = false, description,
}: SecretRevealDialogProps) {
  const { t } = useUIStrings()

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose}>{t('close')}</Button></div>}
    >
      {open && (value !== null || accessDisabled) && (
        <SecretContent value={accessDisabled ? null : value} meta={meta} warning={warning} maskedByDefault={maskedByDefault} />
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
