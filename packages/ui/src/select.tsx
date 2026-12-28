import { useEffect, useState, type AriaAttributes } from 'react'
import { Select as Primitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Check, ChevronDown, ChevronUp } from './icons'
import { cn } from './cn'
import { useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'
import { usePointerFocusVisibility } from './pointer-focus-visibility'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends AriaAttributes {
  options: readonly SelectOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  name?: string
  id?: string
  className?: string
  portalLabel?: string
}

export function Select({
  options, value, defaultValue, onValueChange, placeholder, disabled, required, name, id, className, portalLabel, ...aria
}: SelectProps) {
  const { t } = useUIStrings()
  const { trigger, triggerRef, container } = useModalPopoverPortal()
  const surfaceExit = usePopoverSurfaceExit(trigger)
  const focus = usePointerFocusVisibility()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  const content = (
    <Primitive.Content
      {...focus}
      {...surfaceExit}
      onPointerMoveCapture={focus.onPointerDownCapture}
      position="popper"
      sideOffset={4}
      collisionPadding={8}
      data-modal-popover={container ? '' : undefined}
      className="ui-popover-surface z-[60] min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] overflow-hidden rounded-md border border-line bg-panel shadow-[var(--elevation-2)]"
    >
      <Primitive.ScrollUpButton className="grid place-items-center py-1"><ChevronUp className="size-4" /></Primitive.ScrollUpButton>
      <Primitive.Viewport className="max-h-[var(--radix-select-content-available-height)] p-1">
        {options.map((option) => (
          <Primitive.Item
            key={option.value}
            value={option.value}
            disabled={disabled || option.disabled}
            className="ui-pointer-focus-target ui-touch-target flex min-h-8 items-center justify-between gap-2 rounded px-2.5 py-1 text-sm text-text outline-none data-[highlighted]:bg-selected focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-[disabled]:opacity-50"
          >
            <Primitive.ItemText>{option.label}</Primitive.ItemText>
            <Primitive.ItemIndicator><Check aria-hidden="true" className="size-4 shrink-0" /></Primitive.ItemIndicator>
          </Primitive.Item>
        ))}
      </Primitive.Viewport>
      <Primitive.ScrollDownButton className="grid place-items-center py-1"><ChevronDown className="size-4" /></Primitive.ScrollDownButton>
    </Primitive.Content>
  )

  return (
    <Primitive.Root
      {...{ value, defaultValue, onValueChange, disabled, required, name }}
      open={!disabled && open}
      onOpenChange={next => setOpen(!disabled && next)}
    >
      <Primitive.Trigger
        {...aria}
        id={id}
        ref={triggerRef}
        {...focus}
        className={cn(
          'ui-touch-target flex h-9 w-full items-center justify-between gap-2 rounded-md border border-line-strong bg-panel2 px-3 text-left text-sm text-text data-[placeholder]:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50',
          className,
        )}
      >
        <span className="min-w-0 truncate"><Primitive.Value placeholder={placeholder ?? t('selectPlaceholder')} /></span>
        <Primitive.Icon asChild><ChevronDown aria-hidden="true" className="size-4 shrink-0" /></Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal container={container}>
        {portalLabel ? (
          <section className="relative z-[70]" aria-label={open && !disabled ? portalLabel : undefined}>{content}</section>
        ) : content}
      </Primitive.Portal>
    </Primitive.Root>
  )
}
