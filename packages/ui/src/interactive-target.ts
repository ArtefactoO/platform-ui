const controlSelector = [
  'a[href]', 'button', 'input', 'select', 'textarea', 'label', 'summary', '[data-row-click-ignore]',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="switch"]', '[role="menuitem"]', '[role="option"]',
].join(', ')
const interactiveSelector = `${controlSelector}, a, [tabindex]`

export function hasNestedInteractiveTarget(target: EventTarget | null, boundary?: Element | null, listItem?: Element): boolean {
  const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null
  const interactive = element?.closest(interactiveSelector)
  return interactive != null && interactive !== boundary && (!boundary || boundary.contains(interactive)) &&
    (interactive !== listItem || interactive.matches(controlSelector))
}
