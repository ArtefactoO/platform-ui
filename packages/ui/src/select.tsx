import { useEffect, useLayoutEffect, useRef, useState, type AriaAttributes } from 'react'
import { Select as Primitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Check, ChevronDown, ChevronUp } from './icons'
import { cn } from './cn'
import { useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'
import { usePointerFocusVisibility } from './pointer-focus-visibility'

const EMPTY_SELECT_SENTINEL = '__platform_ui_empty__'
function toItemValue(value: string) {
  if (value === '') return EMPTY_SELECT_SENTINEL
  return value.startsWith(EMPTY_SELECT_SENTINEL) ? EMPTY_SELECT_SENTINEL + value : value
}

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
  const [selectedValue, setSelectedValue] = useState(defaultValue)
  const logicalValue = value ?? selectedValue
  const flatOptions = options.flatMap(item => 'value' in item ? [item] : Array.isArray(item.options) ? item.options : [])
  const optionIndex = flatOptions.findIndex(item => item.value === logicalValue)
  const nativeRef = useRef<HTMLSelectElement>(null)
  const nativeIndex = optionIndex + 1
  const committedIndex = useRef(nativeIndex)
  const initialValue = useRef(logicalValue)
  const resetting = useRef(false)
  const applyReset = useRef<(control: HTMLSelectElement) => void>(() => {})
  const resetValue = value === undefined ? defaultValue : initialValue.current
  const resetIndex = flatOptions.findIndex(item => item.value === resetValue) + 1

  useLayoutEffect(() => {
    committedIndex.current = nativeIndex
    applyReset.current = control => {
      if (value === undefined) {
        control.selectedIndex = resetIndex
        setSelectedValue(resetValue)
      } else {
        control.selectedIndex = committedIndex.current
      }
      if (resetValue !== logicalValue) onValueChange?.(resetValue ?? '')
    }

    const control = nativeRef.current
    if (!control) return
    Array.from(control.options).forEach((option, index) => {
      option.defaultSelected = index === resetIndex
    })
    control.selectedIndex = nativeIndex
  })

  useEffect(() => {
    const control = nativeRef.current
    const form = control?.form
    const view = control?.ownerDocument.defaultView
    if (!control || !form || !view) return
    let resetTimer: number | undefined
    const handleReset = (event: Event) => {
      resetting.current = true
      view.clearTimeout(resetTimer)
      // Let the form finish dispatching reset and applying its native defaults.
      resetTimer = view.setTimeout(() => {
        // Radix can defer its reset when propagation was stopped.
        resetTimer = view.setTimeout(() => { resetting.current = false }, 0)
        if (!event.defaultPrevented) applyReset.current(control)
      }, 0)
    }
    form.addEventListener('reset', handleReset, true)
    return () => {
      form.removeEventListener('reset', handleReset, true)
      view.clearTimeout(resetTimer)
      resetting.current = false
    }
  }, [trigger])

  const commitValue = (next: string) => {
    if (value === undefined) setSelectedValue(next)
    onValueChange?.(next)
  }

  const changeFromListbox = (encoded: string) => {
    if (resetting.current) return
    const next = encoded?.startsWith(EMPTY_SELECT_SENTINEL) ? encoded.slice(EMPTY_SELECT_SENTINEL.length) : encoded
    const control = nativeRef.current
    if (!control?.form) {
      commitValue(next)
      return
    }

    // Set the native value before the form handles change and can synchronously submit.
    control.selectedIndex = flatOptions.findIndex(item => item.value === next) + 1
    control.dispatchEvent(new Event('change', { bubbles: true }))
    if (value !== undefined) control.selectedIndex = committedIndex.current
  }

  useInertSelectBackground(trigger, open && !disabled)

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  const renderOption = (option: SelectOption) => (
    <Primitive.Item
      key={`option-${option.value}`}
      value={toItemValue(option.value)}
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
    // Use Radix for the listbox and let the native select own form values and events.
    <Primitive.unstable_Provider
      value={logicalValue === undefined ? '' : toItemValue(logicalValue)}
      onValueChange={changeFromListbox}
      {...{ disabled, required }}
      open={!disabled && open}
      onOpenChange={next => setOpen(!disabled && next)}
    >
      <Primitive.Trigger
        {...aria}
        data-placeholder={optionIndex < 0 ? '' : undefined}
        id={id}
        ref={triggerRef}
        {...focus}
        className={cn(
          'ui-touch-target flex h-8 w-full items-center justify-between gap-2 rounded-md border border-control bg-panel2 px-3 hover:border-control-hover focus-visible:border-accent text-left text-sm text-text data-[placeholder]:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50',
          className,
        )}
      >
        <span className="min-w-0 truncate"><Primitive.Value placeholder={placeholder ?? t('selectPlaceholder')}>
          {flatOptions[optionIndex]?.label ?? placeholder ?? t('selectPlaceholder')}
        </Primitive.Value></span>
        <Primitive.Icon asChild><ChevronDown aria-hidden="true" className="size-4 shrink-0" /></Primitive.Icon>
      </Primitive.Trigger>
      <select
        ref={nativeRef}
        name={name}
        required={required}
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only"
        onChange={event => commitValue(event.currentTarget.value)}
      >
        <option value="" hidden />
        {flatOptions.map(item => <option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>)}
      </select>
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
    </Primitive.unstable_Provider>
  )
}
