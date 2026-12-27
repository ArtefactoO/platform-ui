import type { ComponentPropsWithoutRef } from 'react'
import { cn } from './cn'

export function Kbd({ className, ...props }: ComponentPropsWithoutRef<'kbd'>) {
  return (
    <kbd
      {...props}
      className={cn('inline-block rounded border border-line-strong bg-panel2 px-1.5 py-0.5 font-mono text-xs leading-none text-text shadow-[var(--highlight-inset),0_1px_0_var(--line-strong)]', className)}
    />
  )
}
