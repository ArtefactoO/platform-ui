// Поля форм: Input, Textarea и обертка Field (подпись + контрол + hint).
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cloneElement, forwardRef, Fragment, isValidElement, useId, type AriaAttributes } from 'react'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Info } from './icons'
import { cn } from './cn'
import { Tooltip } from './tooltip'

const CONTROL_CLASSES =
  'ui-touch-target w-full rounded-md border border-control bg-panel2 hover:border-control-hover px-3 text-sm text-text placeholder:text-faint focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn('h-8', CONTROL_CLASSES, className)} {...rest} />
  },
)

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn('min-h-20 py-2 leading-relaxed', CONTROL_CLASSES, className)}
      {...rest}
    />
  )
})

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
