import { useEffect, type RefObject } from 'react'

const property = '--ui-toast-top'
const owners = new Set<{ offset: number }>()
let original: { value: string; priority: string } | undefined

function applyOffset(style: CSSStyleDeclaration) {
  if (owners.size) {
    const offset = Math.max(...Array.from(owners, owner => owner.offset))
    const value = offset > 0 ? `max(1rem, ${offset}px)` : '1rem'
    if (style.getPropertyValue(property) !== value) style.setProperty(property, value)
  } else {
    if (original?.value) style.setProperty(property, original.value, original.priority)
    else style.removeProperty(property)
    original = undefined
  }
}

/** Set the document's top toast offset below the lowest visible header. */
export function useToastTopOffset(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const header = ref.current
    if (!enabled || !header) return

    const style = document.documentElement.style
    if (!owners.size) {
      original = { value: style.getPropertyValue(property), priority: style.getPropertyPriority(property) }
    }
    const owner = { offset: 0 }
    owners.add(owner)

    const update = () => {
      const { bottom, height } = header.getBoundingClientRect()
      owner.offset = height > 0 && bottom > 0 ? Math.ceil(bottom + 8) : 0
      applyOffset(style)
    }

    update()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined
    observer?.observe(header)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, { capture: true, passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      owners.delete(owner)
      applyOffset(style)
    }
  }, [ref, enabled])
}
