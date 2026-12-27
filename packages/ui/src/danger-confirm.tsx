import { useId, type ReactNode } from 'react'
import { Checkbox } from './toggles'

export interface DangerConfirmProps {
  title: ReactNode
  label: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  disabledReason?: ReactNode
  description?: ReactNode
}

export function DangerConfirm({
  title, label, checked, onCheckedChange, disabled, disabledReason, description,
}: DangerConfirmProps) {
  const id = useId()
  const descriptionId = description == null ? undefined : `${id}-description`
  const disabledReasonId = disabled && disabledReason != null ? `${id}-disabled` : undefined

  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5 rounded-md border border-danger/40 bg-danger-soft p-3 [overflow-wrap:anywhere]">
      <div id={id} className="text-sm font-semibold text-danger">{title}</div>
      {descriptionId && <div id={descriptionId} className="text-sm text-text">{description}</div>}
      <Checkbox
        label={label}
        checked={checked}
        onCheckedChange={next => onCheckedChange(next === true)}
        disabled={disabled}
        aria-describedby={[descriptionId, disabledReasonId].filter(Boolean).join(' ') || undefined}
      />
      {disabledReasonId && <div id={disabledReasonId} className="text-sm text-danger">{disabledReason}</div>}
    </div>
  )
}
