import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { cn } from './cn'
import { Upload } from './icons'

export interface FileInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'children' | 'size'> {
  buttonLabel?: string
  emptyLabel?: string
}

export function FileInput({ className, buttonLabel, emptyLabel, disabled, onChange, ...input }: FileInputProps) {
  const { t } = useUIStrings()
  const ref = useRef<HTMLInputElement>(null)
  const [names, setNames] = useState<string[]>([])

  useEffect(() => {
    const form = ref.current?.form
    const reset = (event: Event) => queueMicrotask(() => {
      if (!event.defaultPrevented) setNames([])
    })
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [input.form])

  const label = buttonLabel ?? t('chooseFile')
  return (
    <span className={cn(
      'relative flex min-h-9 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-focus bg-panel2 px-3 py-1.5 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus',
      disabled && 'opacity-50',
      className,
    )}>
      <input
        aria-label={label}
        {...input}
        ref={ref}
        type="file"
        disabled={disabled}
        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        onChange={(event) => {
          setNames(Array.from(event.currentTarget.files ?? [], (file) => file.name))
          onChange?.(event)
        }}
      />
      <span aria-hidden="true" className="inline-flex items-center gap-1.5 font-medium text-text">
        <Upload className="size-4" /> {label}
      </span>
      <span aria-live="polite" className="min-w-0 text-muted [overflow-wrap:anywhere]">
        {names.length ? names.join(', ') : emptyLabel ?? t('noFile')}
      </span>
    </span>
  )
}
