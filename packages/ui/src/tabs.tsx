import { useId, useState, type FocusEvent, type ReactNode } from 'react'
import { Tabs as TabsPrimitive, RadioGroup } from 'radix-ui'
import { motion } from 'motion/react'
import { cn } from './cn'
import { motionTransition, useReducedMotion } from './motion'
import { usePointerFocusVisibility } from './pointer-focus-visibility'

export interface SelectionOption {
  value: string
  label: ReactNode
  disabled?: boolean
}

interface SelectionProps {
  label: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  className?: string
}

export interface TabsProps extends SelectionProps {
  items: readonly (SelectionOption & { content: ReactNode })[]
  activationMode?: 'automatic' | 'manual'
}

export interface SegmentedControlProps extends SelectionProps {
  items: readonly SelectionOption[]
}

const optionClassName =
  'ui-pointer-focus-target ui-touch-target relative isolate inline-flex items-center justify-center rounded text-sm font-medium text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50'

function useSelection(
  items: readonly SelectionOption[],
  value: string | undefined,
  defaultValue: string | undefined,
  onValueChange: SelectionProps['onValueChange'],
) {
  const [localValue, setLocalValue] = useState(defaultValue)
  const enabled = items.filter((item) => !item.disabled)
  const selected = value ?? (enabled.some((item) => item.value === localValue)
    ? localValue
    : enabled[0]?.value)
  return [selected ?? '', (next: string) => {
    if (!next || next === selected) return
    if (value === undefined) setLocalValue(next)
    onValueChange?.(next)
  }] as const
}

function SelectionIndicator({ id, className }: { id: string; className: string }) {
  const reduced = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      layoutId={reduced ? undefined : id}
      transition={motionTransition('layout', reduced)}
      className={cn('pointer-events-none absolute -z-10', className)}
    />
  )
}

function focusTabOnKeyboardEntry(event: FocusEvent<HTMLDivElement>) {
  const list = event.currentTarget
  if (event.target !== list) return
  // After a mouse selection, Radix can leave the next Tab on the tablist.
  queueMicrotask(() => {
    if (list.ownerDocument.activeElement !== list || list.hasAttribute('data-ui-pointer-focus')) return
    const active = list.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]:not(:disabled)')
    const first = list.querySelector<HTMLButtonElement>('[role="tab"]:not(:disabled)')
    const target = active ?? first
    target?.focus()
  })
}

export function Tabs({
  items, label, value, defaultValue, onValueChange, activationMode, className,
}: TabsProps) {
  const [selected, select] = useSelection(items, value, defaultValue, onValueChange)
  const indicatorId = useId()
  const focus = usePointerFocusVisibility()
  return (
    <TabsPrimitive.Root className={className} value={selected} onValueChange={select} activationMode={activationMode}>
      <TabsPrimitive.List {...focus} onFocus={focusTabOnKeyboardEntry} aria-label={label} className="flex flex-wrap gap-1 border-b border-line">
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className={cn(optionClassName, 'min-h-9 px-3 py-1 data-[state=active]:text-text')}
          >
            {item.label}
            {selected === item.value && (
              <SelectionIndicator id={indicatorId} className="inset-x-0 -bottom-px h-0.5 rounded-full bg-accent" />
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.value}
          value={item.value}
          className="ui-tabs-content min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  )
}

export function SegmentedControl({ items, label, value, defaultValue, onValueChange, className }: SegmentedControlProps) {
  const [selected, select] = useSelection(items, value, defaultValue, onValueChange)
  const indicatorId = useId()
  const focus = usePointerFocusVisibility()
  return (
    <RadioGroup.Root
      {...focus}
      aria-label={label}
      value={selected}
      onValueChange={select}
      className={cn('inline-flex max-w-full flex-wrap gap-0.5 rounded-md border border-line bg-bg p-0.5', className)}
    >
      {items.map((item) => (
        <RadioGroup.Item
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          className={cn(optionClassName, 'min-h-7 px-2.5 py-0.5 data-[state=unchecked]:hover:bg-hover data-[state=checked]:font-semibold data-[state=checked]:text-text')}
        >
          {item.label}
          {selected === item.value && (
            <SelectionIndicator id={indicatorId} className="inset-0 rounded border border-line bg-panel [html[data-theme=dark]_&]:bg-panel2" />
          )}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
