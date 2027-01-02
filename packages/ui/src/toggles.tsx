import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Checkbox as CheckboxPrimitive, Switch as SwitchPrimitive } from 'radix-ui'
import { cn } from './cn'
import { Check, Minus } from './icons'

type ToggleLabel = { label?: ReactNode }
export type SwitchProps = Omit<ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>, 'asChild' | 'children'> & ToggleLabel
export type CheckboxProps = Omit<ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>, 'asChild' | 'children'> & ToggleLabel

const toggleClassName =
  'ui-touch-target group inline-flex shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50'

function ToggleWithLabel({ children, label, disabled }: { children: ReactNode; label?: ReactNode; disabled?: boolean }) {
  if (label === undefined) return children
  return (
    <label className={cn('inline-flex max-w-full items-center gap-1.5 text-sm', disabled ? 'cursor-not-allowed text-muted' : 'cursor-pointer text-text')}>
      {children}
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
    </label>
  )
}

export function Switch({ label, className, disabled, ...props }: SwitchProps) {
  return (
    <ToggleWithLabel label={label} disabled={disabled}>
      <SwitchPrimitive.Root {...props} disabled={disabled} className={cn(toggleClassName, 'h-7 min-w-10', className)}>
        <span aria-hidden="true" className="relative flex h-5 w-9 items-center rounded-full border border-focus bg-panel2 group-data-[state=checked]:bg-accent">
          <SwitchPrimitive.Thumb data-slot="switch-thumb" className="mx-0.5 size-3.5 rounded-full bg-text data-[state=checked]:translate-x-4 data-[state=checked]:bg-accent-ink ui-motion-full:transition-transform rtl:data-[state=checked]:-translate-x-4" />
        </span>
      </SwitchPrimitive.Root>
    </ToggleWithLabel>
  )
}

export function Checkbox({ label, className, disabled, ...props }: CheckboxProps) {
  return (
    <ToggleWithLabel label={label} disabled={disabled}>
      <CheckboxPrimitive.Root {...props} disabled={disabled} className={cn(toggleClassName, 'size-7', className)}>
        <span aria-hidden="true" className="grid size-4 place-items-center rounded border border-control bg-panel2 group-hover:border-control-hover group-data-[state=checked]:border-accent group-data-[state=checked]:bg-accent group-data-[state=indeterminate]:border-accent group-data-[state=indeterminate]:bg-accent">
          <CheckboxPrimitive.Indicator className="group/mark text-accent-ink">
            <Check className="size-3 group-data-[state=indeterminate]/mark:hidden" />
            <Minus className="hidden size-3 group-data-[state=indeterminate]/mark:block" />
          </CheckboxPrimitive.Indicator>
        </span>
      </CheckboxPrimitive.Root>
    </ToggleWithLabel>
  )
}
