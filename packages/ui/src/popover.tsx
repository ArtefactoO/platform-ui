import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react'
import { Popover as Primitive } from 'radix-ui'
import { cn } from './cn'
import { useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'

export interface PopoverProps extends Omit<ComponentPropsWithoutRef<typeof Primitive.Content>, 'children' | 'forceMount'> {
  trigger: ReactElement
  label: string
  children: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export function Popover({
  trigger, label, children, open, defaultOpen, onOpenChange, className,
  align = 'start', sideOffset = 6, collisionPadding = 8, onCloseAutoFocus, ...props
}: PopoverProps) {
  const { trigger: triggerElement, triggerRef, container } = useModalPopoverPortal()
  const surfaceExit = usePopoverSurfaceExit(triggerElement, onCloseAutoFocus === undefined)
  return (
    <Primitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <Primitive.Trigger asChild ref={triggerRef}>{trigger}</Primitive.Trigger>
      <Primitive.Portal container={container}>
        <Primitive.Content
          {...props}
          ref={surfaceExit.ref}
          onCloseAutoFocus={onCloseAutoFocus ?? surfaceExit.onCloseAutoFocus}
          aria-label={label}
          aria-modal={false}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={collisionPadding}
          data-modal-popover={container ? '' : undefined}
          className={cn(
            'ui-popover-surface z-(--ui-z-popover) max-h-[var(--radix-popover-content-available-height)] w-max max-w-[var(--radix-popover-content-available-width)] overflow-auto rounded-lg border border-line bg-panel p-3 text-text shadow-[var(--shadow-floating)] focus:outline-none',
            className,
          )}
        >
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  )
}
