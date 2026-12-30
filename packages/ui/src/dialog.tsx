// Модальный диалог на Radix: portal, focus trap, inert-фон, scroll lock,
// Escape и возврат фокуса обеспечивает headless-примитив.
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { motion } from 'motion/react'
import { X } from './icons'
import { motionTransition, MOTION_VARIANTS, useReducedMotion } from './motion'
import { cn } from './cn'
import { IconButton } from './icon-button'
import { focusModalContent } from './modal-focus'
import { ModalExit, useModalLifecycle } from './modal-lifecycle'
import { isToastTarget, ModalToastTarget, preventToastDismissal } from './modal-toast'
import { useModalPopoverDismissal } from './modal-popover-portal'
import { ModalSaveBarContext, useModalSaveBar } from './modal-save-bar'

const defaultOverlayClassName = 'bg-black/50 backdrop-blur-[2px]'

const dialogWidths = {
  compact: 'max-w-sm',
  default: 'max-w-lg',
  wide: 'max-w-4xl',
  'extra-wide': 'max-w-6xl',
} as const

export interface DialogProps {
  role?: 'dialog' | 'alertdialog'
  overlayClassName?: string
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  headerActions?: ReactNode
  footer?: ReactNode
  description?: ReactNode
  descriptionVisible?: boolean
  initialFocusRef?: RefObject<HTMLElement | null>
  closeDisabled?: boolean
  hideCloseButton?: boolean
  closeOnOverlayClick?: boolean
  scrollLock?: 'radix' | 'css'
  preventCloseWhenDirty?: boolean
  size?: keyof typeof dialogWidths
  bodyLayout?: 'scroll' | 'contained'
  height?: 'content' | 'viewport'
}

export function Dialog({
  role = 'dialog',
  overlayClassName = defaultOverlayClassName,
  open,
  onClose,
  title,
  children,
  headerActions,
  footer,
  description,
  descriptionVisible = false,
  initialFocusRef,
  closeDisabled = false,
  hideCloseButton = false,
  closeOnOverlayClick = true,
  scrollLock = 'radix',
  preventCloseWhenDirty = true,
  size = 'default',
  bodyLayout = 'scroll',
  height = 'content',
}: DialogProps) {
  const { t } = useUIStrings()
  const [saveBarTarget, setSaveBarTarget] = useState<HTMLDivElement | null>(null)
  const { context: saveBar, hasDirtySaveBar, nudgeIfDirty } = useModalSaveBar(saveBarTarget, preventCloseWhenDirty)
  const reducedMotion = Boolean(useReducedMotion())
  const { key, contentRef, setContent, setOverlay, rememberFocus, onCloseAutoFocus, exitFrame, clearExit } =
    useModalLifecycle(open, reducedMotion)
  const { onOverlayPointerDown, isDismissingPopover } = useModalPopoverDismissal(contentRef)

  const overlay = (
    <motion.div
      ref={setOverlay}
      onPointerDownCapture={onOverlayPointerDown}
      onMouseDown={event => {
        if (hasDirtySaveBar()) event.preventDefault()
      }}
      data-slot="dialog-overlay"
      data-ui-css-scroll-lock={scrollLock === 'css' ? '' : undefined}
      className={cn('fixed inset-0 z-(--ui-z-modal)', overlayClassName)}
      initial={reducedMotion ? false : 'hidden'}
      animate="visible"
      variants={MOTION_VARIANTS.overlay}
      transition={motionTransition('overlay', reducedMotion)}
    />
  )
  const portal = open ? (
    <DialogPrimitive.Portal key={key}>
      {scrollLock === 'radix'
        ? <DialogPrimitive.Overlay asChild>{overlay}</DialogPrimitive.Overlay>
        : overlay}
      <DialogPrimitive.Content
        asChild
        role={role}
        aria-modal="true"
        {...(description == null ? { 'aria-describedby': undefined } : {})}
        onOpenAutoFocus={(event) => {
          rememberFocus()
          event.preventDefault()
          focusModalContent(contentRef.current, initialFocusRef)
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={event => {
          if (closeDisabled || nudgeIfDirty()) event.preventDefault()
        }}
        onInteractOutside={preventToastDismissal}
        onFocusOutside={preventToastDismissal}
        onPointerDownOutside={(event) => {
          // Both Radix layers see this pointer; dismiss the child before its modal.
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
          data-slot="dialog-content"
          tabIndex={-1}
          className={`fixed inset-0 z-(--ui-z-modal) m-auto flex ${height === 'viewport' ? 'h-[min(44rem,calc(100dvh-2rem))]' : 'h-fit'} max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${dialogWidths[size]} flex-col focus:outline-none`}
        >
          <ModalSaveBarContext.Provider value={saveBar}>
            <motion.div
              data-slot="dialog-panel"
              className="relative z-0 flex min-h-0 flex-1 flex-col rounded-lg bg-panel shadow-[var(--highlight-inset),var(--elevation-3)]"
              initial={reducedMotion ? false : 'hidden'}
              animate="visible"
              variants={MOTION_VARIANTS.dialog}
              transition={motionTransition('dialog', reducedMotion)}
            >
              <div data-slot="dialog-header" className={cn('flex min-h-12 shrink-0 items-center justify-between border-b border-line px-4', headerActions != null && 'gap-2')}>
                <DialogPrimitive.Title data-slot="modal-title" className={headerActions == null
                  ? 'min-w-0 break-words py-0.5 text-sm font-semibold text-text'
                  : 'min-w-0 truncate text-sm font-semibold text-text'}>
                  {title}
                </DialogPrimitive.Title>
                <div className="flex shrink-0 items-center gap-1.5">
                  {headerActions}
                  {!hideCloseButton && (
                    <DialogPrimitive.Close asChild>
                      <IconButton
                        data-modal-close
                        disabled={closeDisabled}
                        label={t('close')}
                        icon={<X aria-hidden="true" className="size-4" />}
                      />
                    </DialogPrimitive.Close>
                  )}
                </div>
              </div>
              {description != null && !descriptionVisible && (
                <DialogPrimitive.Description asChild>
                  <div className="sr-only">{description}</div>
                </DialogPrimitive.Description>
              )}
              <div
                data-slot="dialog-body"
                className={bodyLayout === 'contained'
                  ? 'flex min-h-0 min-w-0 flex-1 overflow-hidden'
                  : 'min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable overscroll-contain p-4'}
              >
                {description != null && descriptionVisible && (
                  <DialogPrimitive.Description asChild>
                    <div className="mb-3 text-sm text-muted [overflow-wrap:anywhere]">{description}</div>
                  </DialogPrimitive.Description>
                )}
                {children}
              </div>
              {footer !== undefined && (
                <div
                  data-slot="dialog-footer"
                  className={`shrink-0 rounded-b-lg border-t border-line bg-panel ${bodyLayout === 'contained' ? 'p-3 md:p-4 [@media(max-height:650px)]:p-3' : 'p-4'}`}
                >
                  {footer}
                </div>
              )}
            </motion.div>
          </ModalSaveBarContext.Provider>
          <div ref={setSaveBarTarget} data-slot="modal-save-bar" />
          <ModalToastTarget />
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ) : null

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (open && !nextOpen && !closeDisabled && !nudgeIfDirty()) onClose()
      }}
    >
      {portal}
      <ModalExit frame={exitFrame} kind="dialog" overlayClassName={overlayClassName} onComplete={clearExit} />
    </DialogPrimitive.Root>
  )
}
