import { useState } from 'react'

export function hasOpenModalPopover(content: HTMLElement | null): boolean {
  return content !== null && content.querySelector('[data-modal-popover][data-state="open"]') !== null
}

export function useModalPopoverPortal() {
  const [trigger, triggerRef] = useState<HTMLButtonElement | null>(null)
  // Dialog scroll lock allows wheel and touch events inside its content.
  const container = trigger?.closest<HTMLElement>('[data-slot="dialog-content"], [data-slot="drawer-content"]')
  return { trigger, triggerRef, container }
}
