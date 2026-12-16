import { useEffect, useRef } from 'react'

// Keyboard support for card-like elements that act on click. `role` is
// 'link' for things that go somewhere and 'button' for actions (opening a
// picker, choosing a result).
export function clickable(onActivate, enabled = true, role = 'link') {
  if (!enabled) return {}
  return {
    role,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Keeps Tab and Shift+Tab inside `dialogRef` while it is mounted: past the
 * last control focus wraps to the first, and back again.
 */
export function useFocusTrap(dialogRef) {
  useEffect(() => {
    const onKey = e => {
      const box = dialogRef.current
      if (e.key !== 'Tab' || !box) return
      const items = [...box.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length > 0)
      if (!items.length) { e.preventDefault(); box.focus({ preventScroll: true }); return }
      const first = items[0]
      const last  = items[items.length - 1]
      const active = document.activeElement
      const outside = !box.contains(active) || active === box
      if (e.shiftKey && (outside || active === first)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (outside || active === last)) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialogRef])
}

/**
 * Dialog behaviour shared by every Valhalla sheet and modal (same approach
 * as EntryModal): focus moves into the dialog on open (to `initialFocus()`
 * if it returns an element, else the dialog itself, which needs
 * tabIndex={-1}), Tab stays inside it, Escape calls `onClose`, the page
 * behind stops scrolling, and focus returns to whatever opened the dialog
 * when it closes.
 */
export function useDialog(dialogRef, onClose, initialFocus) {
  const closeRef = useRef(onClose)
  const initialRef = useRef(initialFocus)
  useEffect(() => { closeRef.current = onClose; initialRef.current = initialFocus })
  useFocusTrap(dialogRef)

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
