import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cloneElement, Fragment, isValidElement, useId, type AriaAttributes } from 'react'
import type { ReactNode } from 'react'
import { Info } from './icons'
import { cn } from './cn'
import { Tooltip } from './tooltip'

export { Input } from '@heroui/react/input'

export interface FieldProps {
  label: string
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  tooltip?: ReactNode
  children: ReactNode
  className?: string
  htmlFor?: string
}

/** Подпись над контролом и необязательный hint под ним. */
type FieldControlProps = AriaAttributes & { id?: string; required?: boolean }

export function Field({ label, hint, error, required, tooltip, children, className, htmlFor }: FieldProps) {
  const { t } = useUIStrings()
  const id = useId()
  const hintId = hint == null ? undefined : `${id}-hint`
  const errorId = error == null ? undefined : `${id}-error`
  const control = isValidElement<FieldControlProps>(children) && children.type !== Fragment
    ? cloneElement(children, {
      id: htmlFor ?? children.props.id,
      required: required || children.props.required,
      'aria-labelledby': children.props['aria-labelledby'] ?? (children.props['aria-label'] ? undefined : id),
      'aria-describedby': [children.props['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined,
      'aria-invalid': errorId ? true : children.props['aria-invalid'],
    })
    : children

  return (
    <label className={cn('block', className)} htmlFor={htmlFor}>
      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
        <span id={id}>{label}</span>
        {required && <span aria-hidden="true" className="text-danger">*</span>}
        {tooltip !== undefined && (
          <Tooltip
            content={tooltip}
            disabledTarget
            targetLabel={t('fieldHint', { label })}
          >
            <Info className="size-3.5 text-faint" aria-hidden="true" />
          </Tooltip>
        )}
      </span>
      {control}
      {hintId && <span id={hintId} className="mt-1 block text-xs text-faint">{hint}</span>}
      {errorId && <span id={errorId} role="alert" className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  )
}
