// Focus handling shared by Alfheim's dialogs and sheets (same approach as
// EntryModal): on open, focus moves into the dialog and the page behind stops
// scrolling; Escape closes it; on close, focus returns to whatever opened it.
import { useEffect, useRef } from 'react'

// ref:          the dialog element (give it tabIndex={-1} as a fallback target)
// onClose:      called on Escape
// initialFocus: optional CSS selector for the element to focus first
export function useDialog(ref, onClose, initialFocus) {
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    const prevFocus    = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const el = ref.current
    const target = (initialFocus && el?.querySelector(initialFocus)) || el
    target?.focus({ preventScroll: true })

    const onKey = e => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      closeRef.current?.()
    }
    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true })
      }
    }
  }, [ref, initialFocus])
}
