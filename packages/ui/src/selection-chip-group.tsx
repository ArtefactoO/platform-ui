import { useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import { useUILanguage, useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { localeName } from '@artefactoo/platform-ui-core/messages'
import { Button } from './button'
import { cn } from './cn'
import { Check, ChevronDown, Minus } from './icons'
import { Popover } from './popover'

export interface SelectionChipOption<T extends string> {
  value: T
  label: ReactNode
  accessibleLabel?: string
  count?: number
  disabled?: boolean
}

interface SelectionChipGroupBaseProps<T extends string> {
  accessibleLabel: string
  options: readonly SelectionChipOption<T>[]
  /** Collapse to a popover trigger below 640px. Defaults to true. */
  responsive?: boolean
  className?: string
}

export interface SingleSelectionChipGroupProps<T extends string> extends SelectionChipGroupBaseProps<T> {
  mode: 'single'
  value?: T
  onChange: (value: T) => void
}

export interface MultipleSelectionChipGroupProps<T extends string> extends SelectionChipGroupBaseProps<T> {
  mode: 'multiple'
  value: ReadonlySet<T>
  onChange: (value: ReadonlySet<T>) => void
  all?: boolean
  allLabel?: string
}

export type SelectionChipGroupProps<T extends string> = SingleSelectionChipGroupProps<T> | MultipleSelectionChipGroupProps<T>

const narrowQuery = '(width < 640px)'
function isNarrow() {
  return typeof window !== 'undefined' && window.matchMedia?.(narrowQuery).matches === true
}
function subscribeToNarrow(callback: () => void) {
  const media = window.matchMedia?.(narrowQuery)
  media?.addEventListener('change', callback)
  return () => media?.removeEventListener('change', callback)
}
const desktopSnapshot = () => false

export function SelectionChipGroup<T extends string>(props: SelectionChipGroupProps<T>) {
  const { t } = useUIStrings()
  const language = useUILanguage()
  const { accessibleLabel, options, responsive = true, className } = props
  const narrow = useSyncExternalStore(subscribeToNarrow, isNarrow, desktopSnapshot)
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState<T | null>()
  const multiple = props.mode === 'multiple'
  const allOption = multiple && props.all
  const enabled = options.filter(option => !option.disabled)
  const selected = (value: T) => multiple ? props.value.has(value) : props.value === value
  const enabledSelected = enabled.filter(option => selected(option.value)).length
  const allSelected = enabled.length > 0 && enabledSelected === enabled.length
  const allChecked = allSelected || (enabledSelected > 0 ? 'mixed' : false)
  const countFormat = new Intl.NumberFormat(localeName(language))
  const selectionCount = countFormat.format(options.filter(option => selected(option.value)).length)
  const availableKeys = [...(allOption && enabled.length > 0 ? [null] : []), ...enabled.map(option => option.value)]
  const selectedKey = enabled.find(option => selected(option.value))?.value
  const tabStop = multiple && focused !== undefined && availableKeys.includes(focused)
    ? focused : selectedKey ?? availableKeys[0]
  const collapsed = responsive && narrow
  if (!collapsed && open) setOpen(false)

  function choose(value: T | null) {
    if (props.mode === 'single') {
      if (value !== null && !selected(value)) props.onChange(value)
      if (collapsed) setOpen(false)
      return
    }
    const next = new Set(props.value)
    if (value === null) {
      for (const option of enabled) {
        if (allSelected) next.delete(option.value)
        else next.add(option.value)
      }
    } else if (next.has(value)) next.delete(value)
    else next.add(value)
    props.onChange(next)
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const chips = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const position = chips.indexOf(document.activeElement as HTMLButtonElement)
    if (position === -1) return
    let next: number
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp': next = (position - 1 + chips.length) % chips.length; break
      case 'ArrowRight':
      case 'ArrowDown': next = (position + 1) % chips.length; break
      case 'Home': next = 0; break
      case 'End': next = chips.length - 1; break
      default: return
    }
    event.preventDefault()
    chips[next].focus()
    // Radio navigation selects as it moves. Keep a mobile popover open until activation.
    if (props.mode === 'single' && !selected(enabled[next].value)) props.onChange(enabled[next].value)
  }

  function chip(option: SelectionChipOption<T> | null) {
    const key = option?.value ?? null
    const checked = option ? selected(option.value) : allChecked
    const count = option?.count === undefined ? undefined : countFormat.format(option.count)
    const label = option ? option.label : props.mode === 'multiple' ? props.allLabel ?? t('all') : null
    const name = option?.accessibleLabel ?? (typeof label === 'string' ? label : undefined)
    return (
      <Button
        key={key === null ? 'all' : `option:${key}`}
        role={multiple ? 'checkbox' : 'radio'}
        size="sm"
        variant="outline"
        className={cn(
          'min-w-0 max-w-full whitespace-normal rounded-full text-left [overflow-wrap:anywhere]',
          checked ? 'border-accent/40 bg-accent-soft text-accent-text hover:bg-accent-soft' : 'text-muted hover:text-text',
        )}
        aria-checked={checked}
        aria-label={name && (count === undefined ? name : `${name} ${count}`)}
        tabIndex={key === tabStop ? 0 : -1}
        disabled={option ? option.disabled : enabled.length === 0}
        onFocus={multiple ? () => setFocused(key) : undefined}
        onClick={() => choose(key)}
      >
        {checked && (checked === 'mixed' ? <Minus className="size-3 shrink-0" aria-hidden="true" /> : <Check className="size-3 shrink-0" aria-hidden="true" />)}
        <span className="min-w-0">{label}</span>
        {count !== undefined && <>{" "}<span className="shrink-0 tabular-nums">{count}</span></>}
      </Button>
    )
  }

  const group = (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={accessibleLabel}
      onKeyDown={moveFocus}
      className={cn('flex flex-wrap gap-1.5', !collapsed && className)}
    >
      {allOption && chip(null)}
      {options.map(chip)}
    </div>
  )

  if (!collapsed) return group
  return (
    <div className={className}>
      <Popover
        label={accessibleLabel}
        open={open}
        onOpenChange={setOpen}
        className="w-72"
        onOpenAutoFocus={event => {
          const content = event.target as HTMLElement
          const target = content.querySelector<HTMLButtonElement>('button[tabindex="0"]')
          if (target) {
            event.preventDefault()
            target.focus()
          }
        }}
        trigger={
          <Button size="sm" variant="outline" className="h-auto min-h-9 max-w-full whitespace-normal py-1 text-left"
            disabled={enabled.length === 0}>
            <span className="min-w-0 [overflow-wrap:anywhere]">{accessibleLabel}</span>
            <span className="shrink-0 text-muted">{t('selectionSummary', { count: selectionCount })}</span>
            <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
          </Button>
        }
      >
        {group}
      </Popover>
    </div>
  )
}
