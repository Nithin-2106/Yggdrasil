import { useEffect, useRef } from 'react'

// Keyboard support for card-like elements that navigate on click.
export function clickable(onActivate, enabled = true) {
  if (!enabled) return {}
  return {
    role: 'link',
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}

/**
 * Dialog behaviour shared by every Valhalla sheet and modal (same approach
 * as EntryModal): focus moves into the dialog on open (to `initialFocus()`
 * if it returns an element, else the dialog itself, which needs
 * tabIndex={-1}), Escape calls `onClose`, the page behind stops scrolling,
 * and focus returns to whatever opened the dialog when it closes.
 */
export function useDialog(dialogRef, onClose, initialFocus) {
  const closeRef = useRef(onClose)
  const initialRef = useRef(initialFocus)
  useEffect(() => { closeRef.current = onClose; initialRef.current = initialFocus })

  useEffect(() => {
    const opener = document.activeElement
    const target = initialRef.current?.() || dialogRef.current
    target?.focus({ preventScroll: true })
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); closeRef.current?.() } }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
    }
  }, [dialogRef])
}
