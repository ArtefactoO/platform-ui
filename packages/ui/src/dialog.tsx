import { Drawer as HeroDrawer } from '@heroui/react/drawer'
import { Modal } from '@heroui/react/modal'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { cn } from './cn'
import { IconButton } from './icon-button'
import { X } from './icons'
import { focusModalContent } from './modal-focus'
import { ModalSaveBarContext, useModalSaveBar } from './modal-save-bar'
import { useModalPopoverDismissal } from './modal-popover-portal'
import { ModalToastTarget, isToastTarget, takeToastOpener } from './modal-toast'

const dialogWidths = {
  compact: 'max-w-sm',
  default: 'max-w-lg',
  wide: 'max-w-4xl',
  'extra-wide': 'max-w-6xl',
} as const

export interface DialogProps {
  role?: 'dialog' | 'alertdialog'
  overlayClassName?: string
  slot?: 'onboarding-dialog'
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
  preventCloseWhenDirty?: boolean
  size?: keyof typeof dialogWidths
  bodyLayout?: 'scroll' | 'contained'
  height?: 'content' | 'viewport'
  side?: 'left' | 'right'
  widthClassName?: string
  headerClassName?: string
  beforeBody?: ReactNode
  closeLabel?: string
  focusContent?: boolean
  onEscapeKeyDown?: (event: KeyboardEvent) => void
}

export function Dialog({
  role, overlayClassName, slot, open, onClose, title, children, headerActions, footer,
  description, descriptionVisible, initialFocusRef, closeDisabled, hideCloseButton,
  closeOnOverlayClick = true, preventCloseWhenDirty = true,
  size = 'default', bodyLayout = 'scroll', height = 'content',
  side, widthClassName, headerClassName, beforeBody, closeLabel, focusContent, onEscapeKeyDown,
}: DialogProps) {
  const { t } = useUIStrings()
  const descriptionId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const parentDialog = useRef<HTMLElement | null>(null)
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  const activeBeforePortal = open && !target && typeof document !== 'undefined' ? document.activeElement : null
  const { context: saveBar, hasDirtySaveBar, nudgeIfDirty } = useModalSaveBar(target, preventCloseWhenDirty)
  const { onOverlayPointerDown, isDismissingPopover } = useModalPopoverDismissal(panel)
  const Overlay = side ? HeroDrawer.Backdrop : Modal.Backdrop
  const Surface = side ? HeroDrawer.Dialog : Modal.Dialog
  const Header = side ? HeroDrawer.Header : Modal.Header
  const Heading = side ? HeroDrawer.Heading : Modal.Heading
  const Body = side ? HeroDrawer.Body : Modal.Body
  const Footer = side ? HeroDrawer.Footer : Modal.Footer
  const kind = side ? 'drawer' : 'dialog'
  const close = () => {
    if (!closeDisabled && !nudgeIfDirty()) onClose()
  }

  useLayoutEffect(() => {
    if (!activeBeforePortal) return
    opener.current = activeBeforePortal instanceof HTMLElement && activeBeforePortal !== activeBeforePortal.ownerDocument.body
      ? activeBeforePortal
      : null
    parentDialog.current = null
  }, [activeBeforePortal])

  useLayoutEffect(() => {
    if (!open || !target || !panel.current) return
    const doc = target.ownerDocument
    const content = target.parentElement
    const active = doc.activeElement
    const toast = content && takeToastOpener(content)
    if (toast) opener.current = toast.element
    else if (!opener.current && active instanceof HTMLElement && !content?.contains(active)) opener.current = active
    if (toast?.scope instanceof HTMLElement) parentDialog.current = toast.scope
    if (focusContent) content?.focus({ preventScroll: true })
    else focusModalContent(content ?? panel.current, initialFocusRef)
  }, [open, target, initialFocusRef, focusContent])

  useEffect(() => {
    if (open || target) return
    const previous = opener.current
    const parent = parentDialog.current
    const doc = previous?.ownerDocument ?? parent?.ownerDocument
    if (!doc) return
    const timer = setTimeout(() => {
      const active = doc.activeElement
      const fallbackClose = !previous?.isConnected && parent?.contains(active) && active?.matches('[data-modal-close]')
      if (active !== doc.body && active !== null && !fallbackClose) return
      if (previous?.isConnected && !previous.closest('[inert], [aria-hidden="true"]')) {
        previous.focus({ preventScroll: true })
      } else if (parent?.isConnected) {
        focusModalContent(parent)
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [open, target])

  return (
    <Overlay
      isOpen={open}
      onOpenChange={next => { if (!next) close() }}
      restoreFocus={({ defaultTarget }) => opener.current?.isConnected ? opener.current : defaultTarget}
      isDismissable={!closeDisabled && closeOnOverlayClick}
      isKeyboardDismissDisabled
      shouldCloseOnInteractOutside={element => !element.closest('[data-slot="toast-viewport"]') && !isDismissingPopover()}
      onPointerDownCapture={event => {
        onOverlayPointerDown(event)
        if (hasDirtySaveBar() && event.target === event.currentTarget) event.preventDefault()
      }}
      onMouseDown={event => { if (hasDirtySaveBar() && event.target === event.currentTarget) event.preventDefault() }}
      onClick={event => {
        if (isToastTarget(event.nativeEvent) || isDismissingPopover()) event.stopPropagation()
      }}
      className={cn('z-(--ui-z-modal)', overlayClassName)}
      data-slot={(open ? slot : undefined) ?? kind + '-overlay'}
    >
      {({ isExiting }) => {
        const surface = (
          <Surface
            role={role}
            render={props => (
              <section
                {...props}
                role={role ?? props.role}
                inert={isExiting || !open}
                aria-modal="true"
                aria-describedby={description != null ? descriptionId : undefined}
                onKeyDownCapture={event => {
                  if (closeDisabled || event.key !== 'Escape' || event.defaultPrevented || event.isPropagationStopped() ||
                      event.nativeEvent.isComposing || !event.currentTarget.contains(event.target as Node) ||
                      isDismissingPopover() ||
                      (event.target instanceof Element && (event.target.closest('[data-modal-popover]') ||
                        event.target.closest('[data-slot="combo-box"] [role="combobox"][aria-expanded="true"]')))) return
                  event.stopPropagation()
                  onEscapeKeyDown?.(event.nativeEvent)
                  if (!event.repeat && !event.nativeEvent.defaultPrevented) close()
                }} />
            )}
            data-slot={kind + '-content'}
            data-side={side}
            className={cn('relative flex min-h-0 flex-col overflow-visible p-0', side ? 'h-full' : 'max-h-[calc(100dvh-2rem)]', height === 'viewport' && 'h-[min(44rem,calc(100dvh-2rem))]')}
          >
            <ModalSaveBarContext.Provider value={saveBar}>
              <div ref={panel} data-slot={kind + '-panel'} tabIndex={-1} className="flex min-h-0 flex-1 flex-col focus:outline-none">
                <Header data-slot={kind + '-header'} className={cn('min-h-12 shrink-0 flex-row items-center justify-between gap-2 border-b border-line px-4', headerClassName)}>
                  <Heading data-slot="modal-title" className="min-w-0 break-words py-0.5 text-sm font-semibold">{title}</Heading>
                  {(headerActions != null || !hideCloseButton) && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {headerActions}
                      {!hideCloseButton && <IconButton data-modal-close label={closeLabel ?? t('close')} disabled={closeDisabled}
                        onClick={close} icon={<X aria-hidden="true" className="size-4" />} />}
                    </div>
                  )}
                </Header>
                {beforeBody}
                <Body data-slot={kind + '-body'} className={bodyLayout === 'contained'
                  ? 'flex min-h-0 min-w-0 flex-1 overflow-hidden'
                  : 'min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable overscroll-contain px-4 pt-4 pb-[var(--ui-modal-body-pb,1rem)] inert:overflow-y-hidden'}>
                  {description != null && <div id={descriptionId} className={descriptionVisible ? 'mb-3 text-sm text-muted' : 'sr-only'}>{description}</div>}
                  {children}
                </Body>
                {(side || footer != null) && <Footer data-slot={kind + '-footer'} className="block shrink-0 border-t border-line p-4 empty:hidden">{footer}</Footer>}
              </div>
            </ModalSaveBarContext.Provider>
            <div ref={setTarget} data-slot="modal-save-bar" />
            <ModalToastTarget />
          </Surface>
        )
        return side
          ? <HeroDrawer.Content placement={side} className={cn('max-w-full', widthClassName)}>{surface}</HeroDrawer.Content>
          : <Modal.Container className={cn(dialogWidths[size], 'w-[calc(100%-2rem)]')} placement="center" scroll="inside">{surface}</Modal.Container>
      }}
    </Overlay>
  )
}
