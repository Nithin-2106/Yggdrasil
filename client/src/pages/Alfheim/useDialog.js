// Focus handling shared by Alfheim's dialogs and sheets (EntryModal, the
// Top 10 picker, the Sort sheet): on open, focus moves into the dialog and
// the page behind stops scrolling; Tab and Shift+Tab loop inside it; Escape
// closes it; on close, focus returns to whatever opened it.
import { useEffect, useRef } from 'react'

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])', 'select:not([disabled])',
  'textarea:not([disabled])', 'iframe', '[tabindex]:not([tabindex="-1"])',
].join(', ')

// Keeps Tab inside `el`: from the last control it wraps to the first, and
// Shift+Tab from the first (or the dialog itself) wraps to the last.
function loopFocus(e, el) {
  const items = [...el.querySelectorAll(FOCUSABLE)].filter(n => n.getClientRects().length > 0)
  if (!items.length) { e.preventDefault(); el.focus({ preventScroll: true }); return }
  const first  = items[0]
  const last   = items[items.length - 1]
  const active = document.activeElement
  const inside = el.contains(active)
  if (e.shiftKey && (!inside || active === first || active === el)) {
    e.preventDefault(); last.focus()
  } else if (!e.shiftKey && (!inside || active === last)) {
    e.preventDefault(); first.focus()
  }
}

// ref:          the dialog element (give it tabIndex={-1} as a fallback target)
// onClose:      called on Escape
// initialFocus: optional CSS selector for the element to focus first
// orElse:       optional selector to try when that matches nothing
export function useDialog(ref, onClose, initialFocus, orElse) {
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  useEffect(() => {
    const prevFocus    = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const el = ref.current
    const target = (initialFocus && el?.querySelector(initialFocus)) || (orElse && el?.querySelector(orElse)) || el
    target?.focus({ preventScroll: true })

    const onKey = e => {
      if (e.key === 'Tab') { if (ref.current) loopFocus(e, ref.current); return }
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
  }, [ref, initialFocus, orElse])
}
