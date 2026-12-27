import { useEffect, useState } from 'react'

export function usePointerFocusVisibility() {
  const [pointer, setPointer] = useState(false)

  useEffect(() => {
    if (!pointer) return
    // Radix may restore focus without the browser updating :focus-visible.
    function showKeyboardFocus(event: KeyboardEvent) {
      if (!event.metaKey && !event.altKey && !event.ctrlKey) setPointer(false)
    }
    document.addEventListener('keydown', showKeyboardFocus, true)
    return () => document.removeEventListener('keydown', showKeyboardFocus, true)
  }, [pointer])

  return {
    'data-ui-pointer-focus': pointer ? '' : undefined,
    onPointerDownCapture: () => setPointer(true),
  }
}
