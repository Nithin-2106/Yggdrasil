// Shared behaviour for Midgard's dialogs and sheets (same approach as
// EntryModal): focus moves into the dialog on open and returns to whatever
// opened it on close, Escape closes, and the page behind doesn't scroll.
// Returns a ref for the dialog element (give it tabIndex={-1}).
import { useEffect, useRef } from 'react'

export function useDialog(onClose, { initialFocus = null, lockScroll = true } = {}) {
  const ref = useRef(null)
  // Latest onClose without re-binding the listener on every render
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  // Options are read once, on open
  const opts = useRef({ initialFocus, lockScroll })

  useEffect(() => {
    const opener = document.activeElement
    const { initialFocus: focusRef, lockScroll: lock } = opts.current
    const target = focusRef?.current || ref.current
    target?.focus({ preventScroll: true })

    const onKey = e => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      closeRef.current?.()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    if (lock) document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', onKey)
      if (lock) document.body.style.overflow = prev
      if (opener && opener.isConnected && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])

  return ref
}
