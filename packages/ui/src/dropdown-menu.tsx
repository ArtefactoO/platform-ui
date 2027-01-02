import { Check } from './icons'
import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactElement, type ReactNode, type SyntheticEvent } from 'react'
import { DropdownMenu as Primitive } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { useOverlayLandmark, useModalPopoverPortal } from './modal-popover-portal'
import { usePopoverSurfaceExit } from './popover-motion'
import { usePointerFocusVisibility } from './pointer-focus-visibility'

const itemClassName =
  'ui-pointer-focus-target ui-touch-target flex min-h-7 cursor-default items-center gap-2 rounded px-2.5 py-1 text-sm text-text outline-none data-[highlighted]:bg-selected focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-[disabled]:opacity-50'

export interface DropdownMenuProps extends Omit<ComponentPropsWithoutRef<typeof Primitive.Content>, 'children' | 'asChild' | 'forceMount'> {
  trigger: ReactElement
  children: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export function DropdownMenu({
  trigger, children, open, defaultOpen, onOpenChange, className,
  align = 'start', sideOffset = 6, collisionPadding = 8,
  onPointerDownCapture, onPointerMoveCapture, onCloseAutoFocus, ...props
}: DropdownMenuProps) {
  const { trigger: triggerElement, triggerRef, container } = useModalPopoverPortal()
  const [localOpen, setLocalOpen] = useState(defaultOpen ?? false)
  const visible = open ?? localOpen
  const openRef = useRef(visible)
  useLayoutEffect(() => { openRef.current = visible }, [visible])

  const surfaceExit = usePopoverSurfaceExit(triggerElement, onCloseAutoFocus === undefined, openRef)
  const focus = usePointerFocusVisibility()
  const overlay = useOverlayLandmark(container ? null : triggerElement, visible)
  return (
    <Primitive.Root open={visible} modal={false} onOpenChange={next => {
      if (open === undefined) setLocalOpen(next)
      onOpenChange?.(next)
    }}>
      <Primitive.Trigger ref={triggerRef} {...focus} asChild>{trigger}</Primitive.Trigger>
      {(!visible || (triggerElement && overlay.ready)) && (
        <Primitive.Portal container={container ?? overlay.container}>
          <Primitive.Content
            {...props}
            ref={surfaceExit.ref}
            onCloseAutoFocus={event => {
              // Radix may deliver the previous FocusScope's unmount event after reopening.
              if (openRef.current) event.preventDefault()
              else (onCloseAutoFocus ?? surfaceExit.onCloseAutoFocus)(event)
            }}
            data-ui-pointer-focus={focus['data-ui-pointer-focus']}
            onPointerDownCapture={event => {
              focus.onPointerDownCapture()
              onPointerDownCapture?.(event)
            }}
            onPointerMoveCapture={event => {
              focus.onPointerDownCapture()
              onPointerMoveCapture?.(event)
            }}
            align={align}
            sideOffset={sideOffset}
            collisionPadding={collisionPadding}
            data-modal-popover={container ? '' : undefined}
            className={cn(
              'ui-popover-surface z-(--ui-z-popover) min-w-36 max-w-[var(--radix-dropdown-menu-content-available-width)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-auto rounded-lg border border-line bg-panel p-1 shadow-[var(--shadow-floating)]',
              className,
            )}
          >
            {children}
          </Primitive.Content>
        </Primitive.Portal>
      )}
    </Primitive.Root>
  )
}

export function DropdownMenuItem({ className, ...props }: ComponentPropsWithoutRef<typeof Primitive.Item>) {
  return <Primitive.Item {...props} className={cn(itemClassName, className)} />
}

export function DropdownMenuLabel({ className, ...props }: ComponentPropsWithoutRef<typeof Primitive.Label>) {
  return <Primitive.Label {...props} className={cn('px-2.5 py-1 text-xs font-medium text-muted', className)} />
}

export function DropdownMenuSeparator({ className, ...props }: ComponentPropsWithoutRef<typeof Primitive.Separator>) {
  return <Primitive.Separator {...props} className={cn('my-1 border-t border-line', className)} />
}

export const DropdownMenuRadioGroup = Primitive.RadioGroup

export function DropdownMenuRadioItem({
  children, className, ...props
}: Omit<ComponentPropsWithoutRef<typeof Primitive.RadioItem>, 'asChild'>) {
  return (
    <Primitive.RadioItem {...props} className={cn(itemClassName, 'justify-between', className)}>
      {children}
      <Primitive.ItemIndicator forceMount className="data-[state=unchecked]:invisible">
        <Check aria-hidden="true" className="size-4" />
      </Primitive.ItemIndicator>
    </Primitive.RadioItem>
  )
}
