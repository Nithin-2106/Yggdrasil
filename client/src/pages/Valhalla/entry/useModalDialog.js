// client/src/pages/Valhalla/entry/useModalDialog.js
import { useEffect, useRef } from 'react'
import { useFocusTrap } from '../a11y'

/**
 * Escape asks to close (through `requestClose`), the page behind is held
 * still, and focus moves into the dialog and back to the opener after.
 * Returns the ref for the dialog element.
 */
export function useModalDialog(requestClose) {
  const dialogRef = useRef(null)
  // The keydown listener is attached once; it always calls the latest
  // requestClose through this ref.
  const requestCloseRef = useRef(requestClose)
  useEffect(() => { requestCloseRef.current = requestClose })

  // Escape asks to close; the page behind doesn't scroll while the form is
  // open; focus moves into the dialog, Tab stays inside it, and focus
  // returns to the opener afterwards.
  useFocusTrap(dialogRef)
  useEffect(() => {
    const opener = document.activeElement
    dialogRef.current?.focus({ preventScroll: true })
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); requestCloseRef.current() } }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
    }
  }, [])

  return dialogRef
}
