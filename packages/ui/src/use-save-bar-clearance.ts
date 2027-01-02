import { useLayoutEffect, type RefObject } from 'react'

const pageBarSelector = '[data-slot="save-bar"][data-placement="floating"]:not([inert], :is([role="dialog"], [role="alertdialog"], dialog) *)'

const activeSaveBars = new WeakMap<HTMLElement, Map<HTMLElement, number>>()

function updateSaveBarHeight(area: HTMLElement, bar: HTMLElement, height: number) {
  let heights = activeSaveBars.get(area)
  if (!heights) {
    heights = new Map()
    activeSaveBars.set(area, heights)
  }
  if (height > 0) heights.set(bar, height)
  else heights.delete(bar)

  const maxHeight = Math.max(0, ...heights.values())
  const isShell = area.dataset.slot === 'app-shell'
  const variable = isShell ? '--ui-save-bar-clearance' : '--ui-save-bar-height'
  if (maxHeight === 0) {
    activeSaveBars.delete(area)
    area.style.removeProperty(variable)
  } else {
    area.style.setProperty(variable, isShell ? `calc(${maxHeight}px + var(--ui-save-bar-bottom) + 1.25rem)` : `${maxHeight}px`)
  }
}

export function useSaveBarClearance(
  barRef: RefObject<HTMLElement | null>,
  diffRef: RefObject<HTMLDivElement | null>,
  visible: boolean,
  expandedDiff: boolean,
  modalTarget: HTMLElement | null | undefined,
  inDrawer: boolean,
) {
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!visible || !bar) return
    const content = bar.closest<HTMLElement>(
      '[data-slot="dialog-content"], [data-slot="drawer-content"], [data-slot="app-shell-main"], [data-slot="dialog-body"], [data-slot="drawer-body"], [data-slot="modal-body"], [data-slot="drawer-dialog"]',
    )
    const dialog = bar.closest<HTMLElement>('[data-slot="dialog-content"], [data-slot="modal-dialog"]')
    const pageBar = bar.matches(pageBarSelector)
    const areas = inDrawer ? [] : [bar.ownerDocument.documentElement]
    if (content) areas.push(content)
    const shell = pageBar ? bar.closest<HTMLElement>('[data-slot="app-shell"]') : null
    if (shell) areas.push(shell)

    const diffPanel = expandedDiff ? diffRef.current : null
    const dialogPanel = diffPanel && dialog
      ? dialog.querySelector<HTMLElement>(':scope > [data-slot="dialog-panel"]') ?? dialog
      : null
    let dialogChrome: HTMLElement[] = []
    const updateClearance = () => {
      const bounds = bar.getBoundingClientRect()
      if (diffPanel) {
        // Use the bar and fixed dialog elements so the diff cannot affect its own limit.
        const chromeHeight = Array.from(dialogChrome).reduce((total, element) => total + element.offsetHeight, 0)
        bar.style.setProperty('--ui-save-bar-fixed-height', `${Math.ceil(bounds.height) + chromeHeight}px`)
      }
      const top = diffPanel ? Math.min(bounds.top, diffPanel.getBoundingClientRect().top) : bounds.top
      const height = Math.ceil(bounds.bottom - top)
      for (const area of areas) updateSaveBarHeight(area, bar, height)
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(updateClearance) : undefined
    observer?.observe(bar, { box: 'border-box' })
    if (diffPanel) observer?.observe(diffPanel, { box: 'border-box' })

    const observeDialogChrome = () => {
      for (const element of dialogChrome) observer?.unobserve(element)
      dialogChrome = Array.from(dialogPanel?.querySelectorAll<HTMLElement>(
        ':scope > :is([data-slot="dialog-header"], [data-slot="dialog-footer"], [data-slot="modal-header"], [data-slot="modal-footer"])',
      ) ?? [])
      for (const element of dialogChrome) observer?.observe(element, { box: 'border-box' })
      updateClearance()
    }
    const mutations = dialogPanel && new MutationObserver(observeDialogChrome)
    if (dialogPanel && mutations) mutations.observe(dialogPanel, { childList: true })
    observeDialogChrome()

    return () => {
      mutations?.disconnect()
      observer?.disconnect()
      if (diffPanel) bar.style.removeProperty('--ui-save-bar-fixed-height')
      for (const area of areas) updateSaveBarHeight(area, bar, 0)
    }
  }, [barRef, diffRef, visible, modalTarget, inDrawer, expandedDiff])
}
