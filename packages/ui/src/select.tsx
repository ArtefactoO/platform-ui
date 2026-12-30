import { useEffect, useState, type AriaAttributes } from 'react'
import { Select as Primitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Check, ChevronDown, ChevronUp } from './icons'
import { cn } from './cn'
import { useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'
import { usePointerFocusVisibility } from './pointer-focus-visibility'

const radixHidden = '[data-aria-hidden][aria-hidden="true"]'

function useInertSelectBackground(trigger: HTMLElement | null, open: boolean) {
  useEffect(() => {
    if (!trigger || !open) return
    const { ownerDocument: doc } = trigger
    const owned = new Set<HTMLElement>()
    const sync = () => {
      for (const element of owned) {
        if (!element.matches(radixHidden)) {
          element.removeAttribute('inert')
          owned.delete(element)
        }
      }
      for (const element of doc.querySelectorAll<HTMLElement>(radixHidden)) {
        if (element.hasAttribute('inert') || element.contains(doc.activeElement)) continue
        element.setAttribute('inert', '')
        owned.add(element)
      }
    }

    // Radix excludes its background from the accessibility tree. Keep the same
    // nodes out of sequential focus until the listbox closes.
    const observer = new MutationObserver(sync)
    observer.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'data-aria-hidden'] })
    doc.addEventListener('focusin', sync)
    sync()
    return () => {
      observer.disconnect()
      doc.removeEventListener('focusin', sync)
      for (const element of owned) element.removeAttribute('inert')
    }
  }, [trigger, open])
}

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export type SelectOptionGroup = { label: string; options: readonly SelectOption[] }

export interface SelectProps extends AriaAttributes {
  options: readonly (SelectOption | SelectOptionGroup)[]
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
  /** CSP style nonce for the popup viewport. */
  nonce?: string
}

export function Select({
  options, value, defaultValue, onValueChange, placeholder, disabled, required, name, id, className, portalLabel, nonce, ...aria
}: SelectProps) {
  const { t } = useUIStrings()
  const { trigger, triggerRef, container } = useModalPopoverPortal()
  const surfaceExit = usePopoverSurfaceExit(trigger)
  const focus = usePointerFocusVisibility()
  const [open, setOpen] = useState(false)
  useInertSelectBackground(trigger, open && !disabled)

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  const renderOption = (option: SelectOption) => (
    <Primitive.Item
      key={`option-${option.value}`}
      value={option.value}
      disabled={disabled || option.disabled}
      className="ui-pointer-focus-target ui-touch-target flex min-h-7 items-center justify-between gap-2 rounded px-2.5 py-1 text-sm text-text outline-none data-[highlighted]:bg-selected focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-[disabled]:opacity-50"
    >
      <Primitive.ItemText>{option.label}</Primitive.ItemText>
      <Primitive.ItemIndicator><Check aria-hidden="true" className="size-4 shrink-0" /></Primitive.ItemIndicator>
    </Primitive.Item>
  )

  const content = (
    <Primitive.Content
      {...focus}
      {...surfaceExit}
      onPointerMoveCapture={focus.onPointerDownCapture}
      position="popper"
      sideOffset={4}
      collisionPadding={8}
      data-modal-popover={container ? '' : undefined}
      className="ui-popover-surface z-(--ui-z-popover) min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-content-available-width)] overflow-hidden rounded-md border border-line bg-panel shadow-[var(--elevation-2)]"
    >
      <Primitive.ScrollUpButton className="grid place-items-center py-1"><ChevronUp className="size-4" /></Primitive.ScrollUpButton>
      <Primitive.Viewport nonce={nonce} className="max-h-[var(--radix-select-content-available-height)] p-1">
        {options.map((option, index) => {
          if ('value' in option) return renderOption(option)
          if (!('options' in option) || !Array.isArray(option.options)) return null
          return (
            <Primitive.Group key={`group-${index}`}>
              <Primitive.Label className="px-2.5 py-1 text-xs font-medium text-muted">{option.label}</Primitive.Label>
              {option.options.map(renderOption)}
            </Primitive.Group>
          )
        })}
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
          'ui-touch-target flex h-8 w-full items-center justify-between gap-2 rounded-md border border-control bg-panel2 px-3 hover:border-control-hover focus-visible:border-accent text-left text-sm text-text data-[placeholder]:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50',
          className,
        )}
      >
        <span className="min-w-0 truncate"><Primitive.Value placeholder={placeholder ?? t('selectPlaceholder')} /></span>
        <Primitive.Icon asChild><ChevronDown aria-hidden="true" className="size-4 shrink-0" /></Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal container={container}>
        {container ? (portalLabel ? (
          <section className="relative z-[70]" aria-label={open && !disabled ? portalLabel : undefined}>{content}</section>
        ) : content) : (
          <div
            role={open && !disabled ? 'dialog' : undefined}
            aria-modal={open && !disabled ? true : undefined}
            aria-labelledby={open && !disabled && !portalLabel ? aria['aria-labelledby'] : undefined}
            aria-label={open && !disabled ? portalLabel ?? aria['aria-label'] ?? placeholder ?? t('selectPlaceholder') : undefined}
            className="pointer-events-none fixed inset-0 z-(--ui-z-popover)"
          >
            {content}
          </div>
        )}
      </Primitive.Portal>
    </Primitive.Root>
  )
}
