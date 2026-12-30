// Боковой drawer использует тот же Radix Dialog foundation: portal, focus trap,
// inert-фон, scroll lock, Escape и возврат фокуса работают единообразно.
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { createContext, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from './cn'
import type { ReactNode, RefObject } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { motion } from 'motion/react'
import { X } from './icons'
import { motionTransition, MOTION_VARIANTS, useReducedMotion } from './motion'
import { IconButton } from './icon-button'
import { focusModalContent } from './modal-focus'
import { ModalExit, useModalLifecycle } from './modal-lifecycle'
import { isToastTarget, ModalToastTarget, preventToastDismissal } from './modal-toast'
import { useModalPopoverDismissal } from './modal-popover-portal'
import { ModalSaveBarContext, useModalSaveBar } from './modal-save-bar'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  size?: 'default' | 'medium' | 'wide'
  side?: 'left' | 'right'
  breadcrumb?: ReactNode
  headerActions?: ReactNode
  headerClassName?: string
  beforeBody?: ReactNode
  footer?: ReactNode
  modal?: boolean
  closeLabel?: string
  focusContent?: boolean
  onEscapeKeyDown?: (event: KeyboardEvent) => void
  description?: ReactNode
  initialFocusRef?: RefObject<HTMLElement | null>
  closeOnOverlayClick?: boolean
  closeDisabled?: boolean
  preventCloseWhenDirty?: boolean
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  size = 'default',
  side = 'right',
  breadcrumb,
  headerActions,
  headerClassName,
  beforeBody,
  footer,
  modal = true,
  closeLabel,
  focusContent = false,
  onEscapeKeyDown,
  description,
  initialFocusRef,
  closeOnOverlayClick = true,
  closeDisabled = false,
  preventCloseWhenDirty = true,
}: DrawerProps) {
  const { t } = useUIStrings()
  const [footerTarget, setFooterTarget] = useState<HTMLDivElement | null>(null)
  const [saveBarTarget, setSaveBarTarget] = useState<HTMLDivElement | null>(null)
  const { context: saveBar, hasDirtySaveBar, nudgeIfDirty } = useModalSaveBar(saveBarTarget, preventCloseWhenDirty)
  const reducedMotion = Boolean(useReducedMotion())
  const { key, contentRef, setContent, setOverlay, rememberFocus, onCloseAutoFocus, exitFrame, clearExit } =
    useModalLifecycle(open, reducedMotion)
  const { onOverlayPointerDown, isDismissingPopover } = useModalPopoverDismissal(contentRef)
  const kind = side === 'left' ? 'drawerLeft' : 'drawer'

  const portal = open ? (
    <DialogPrimitive.Portal key={key}>
      {modal && <DialogPrimitive.Overlay asChild>
        <motion.div
          ref={setOverlay}
          onPointerDownCapture={onOverlayPointerDown}
          onMouseDown={event => {
            if (hasDirtySaveBar()) event.preventDefault()
          }}
          data-slot="drawer-overlay"
          className="fixed inset-0 z-(--ui-z-modal) bg-black/50 backdrop-blur-[2px]"
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
          variants={MOTION_VARIANTS.overlay}
          transition={motionTransition('overlay', reducedMotion)}
        />
      </DialogPrimitive.Overlay>}
      <DialogPrimitive.Content
        asChild
        aria-modal={modal || undefined}
        {...(description === undefined ? { 'aria-describedby': undefined } : {})}
        onOpenAutoFocus={(event) => {
          rememberFocus()
          event.preventDefault()
          if (focusContent) contentRef.current?.focus({ preventScroll: true })
          else focusModalContent(contentRef.current, initialFocusRef)
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={event => {
          if (closeDisabled) {
            event.preventDefault()
            return
          }
          onEscapeKeyDown?.(event)
          if (!event.defaultPrevented && nudgeIfDirty()) event.preventDefault()
        }}
        onInteractOutside={event => {
          if (!modal || isToastTarget(event)) event.preventDefault()
        }}
        onFocusOutside={preventToastDismissal}
        onPointerDownOutside={(event) => {
          if (isToastTarget(event) || closeDisabled || !closeOnOverlayClick || isDismissingPopover(event.detail.originalEvent)) {
            event.preventDefault()
          } else if (nudgeIfDirty()) {
            event.detail.originalEvent.preventDefault()
            event.preventDefault()
          }
        }}
      >
        <div
          ref={setContent}
          data-slot="drawer-content"
          data-side={side}
          tabIndex={-1}
          data-modal={modal}
          className={cn(
            'fixed top-0 z-(--ui-z-modal) flex h-full max-w-full flex-col focus:outline-none',
            side === 'left' ? 'left-0' : 'right-0',
            { default: 'w-[480px]', medium: 'w-[600px]', wide: 'w-[720px]' }[size],
          )}
        >
          <ModalSaveBarContext.Provider value={saveBar}>
            <motion.div
              data-slot="drawer-panel"
              className="relative z-0 flex min-h-0 flex-1 flex-col bg-panel shadow-[var(--elevation-3)]"
              initial={reducedMotion ? false : 'hidden'}
              animate="visible"
              variants={MOTION_VARIANTS[kind]}
              transition={motionTransition('drawer', reducedMotion)}
            >
              <div
                data-slot="drawer-header"
                className={cn('sticky top-0 z-10 flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel px-4 py-1', headerClassName)}
              >
                <div className="min-w-0">
                  {breadcrumb}
                  <DialogPrimitive.Title data-slot="modal-title" className="break-words text-sm font-semibold text-text">
                    {title}
                  </DialogPrimitive.Title>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                  {headerActions}
                  <DialogPrimitive.Close asChild>
                    <IconButton
                      data-modal-close
                      disabled={closeDisabled}
                      label={closeLabel ?? t('close')}
                      icon={<X aria-hidden="true" className="size-4" />}
                    />
                  </DialogPrimitive.Close>
                </div>
              </div>
              {description !== undefined && (
                <DialogPrimitive.Description className="sr-only">
                  {description}
                </DialogPrimitive.Description>
              )}
              <DrawerFooterContext.Provider value={footerTarget}>
                {beforeBody}
                {/* Keep the scroll offset while an open Select makes this panel inert. */}
                <div data-slot="drawer-body" className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable px-4 pt-4 pb-[var(--ui-modal-body-pb,1rem)] inert:overflow-y-hidden">{children}</div>
              </DrawerFooterContext.Provider>
              <div ref={setFooterTarget} data-slot="drawer-footer" className="shrink-0 border-t border-line bg-panel p-4 empty:hidden">
                {footer}
              </div>
            </motion.div>
          </ModalSaveBarContext.Provider>
          <div ref={setSaveBarTarget} data-slot="modal-save-bar" />
          {modal && <ModalToastTarget />}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ) : null

  return (
    <DialogPrimitive.Root
      modal={modal}
      open={open}
      onOpenChange={(nextOpen) => {
        if (open && !nextOpen && !closeDisabled && !nudgeIfDirty()) onClose()
      }}
    >
      {portal}
      <ModalExit frame={exitFrame} kind={kind} onComplete={clearExit} />
    </DialogPrimitive.Root>
  )
}


const DrawerFooterContext = createContext<HTMLDivElement | null>(null)

/** Pin actions from an editor embedded inside the current drawer. */
export function DrawerFooter({ children }: { children: ReactNode }) {
  const target = useContext(DrawerFooterContext)
  return target === null ? children : createPortal(children, target)
}
