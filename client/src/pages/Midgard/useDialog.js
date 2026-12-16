// Shared behaviour for Midgard's dialogs and sheets (EntryModal, the Top 10
// picker, My List's Sort & Filter sheet, the image viewer): focus moves into
// the dialog on open and returns to whatever opened it on close, Tab and
// Shift+Tab loop inside the dialog instead of escaping to the page behind,
// Escape closes, and the page behind doesn't scroll.
// Returns a ref for the dialog element (give it tabIndex={-1}).
import { useEffect, useRef } from 'react'

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])', 'select:not([disabled])',
  'textarea:not([disabled])', 'iframe', '[tabindex]:not([tabindex="-1"])',
].join(',')

// Tabbable elements inside `root`, in DOM order, skipping hidden ones
function tabbables(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length > 0)
}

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
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const root = ref.current
      if (!root) return
      const items = tabbables(root)
      if (!items.length) { e.preventDefault(); root.focus({ preventScroll: true }); return }
      const first = items[0], last = items[items.length - 1]
      const active = document.activeElement
      const inside = root.contains(active)
      if (e.shiftKey && (!inside || active === first || active === root)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault()
        first.focus()
      }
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
