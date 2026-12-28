import { useEffect, useRef } from 'react'

// For the shared dialogs: Escape closes, the page behind stops scrolling,
// focus moves into the dialog, stays inside it on Tab, and returns to where
// it was on close. Dialogs can stack (Ctrl+K over a smart-list editor):
// only the top one answers keys, and scrolling comes back once all are shut.
const stack = []
/** Whether one of these is open: a realm's own dialog under it leaves Tab alone. */
export const featureDialogOpen = () => stack.length > 0
let savedOverflow = ''

export function useFeatureDialog(open, onClose) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    if (!open) return undefined
    const token = {}
    if (!stack.length) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    stack.push(token)
    const before = document.activeElement
    const focusables = () => [...(ref.current?.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe, [tabindex]:not([tabindex="-1"])') || [])]
      .filter(el => el.offsetParent !== null || el === document.activeElement)
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus]') || focusables()[0]
      el?.focus({ preventScroll: true })
    }, 30)
    const onKey = e => {
      if (stack[stack.length - 1] !== token) return
      if (e.key === 'Escape') {
        // An open dropdown (PopSelect) inside the dialog closes first, by itself
        if (e.target?.closest?.('[data-yf-pop-open]')) return
        e.stopImmediatePropagation(); closeRef.current?.()
      }
      if (e.key === 'Tab' && ref.current) {
        const list = focusables()
        if (!list.length) { e.preventDefault(); return }
        const first = list[0]
        const last = list[list.length - 1]
        const active = document.activeElement
        // Focus may have fallen to the page (the focused button was removed)
        const outside = !ref.current.contains(active)
        if (e.shiftKey && (outside || active === first || !list.includes(active))) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && (outside || active === last)) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      const i = stack.indexOf(token)
      if (i >= 0) stack.splice(i, 1)
      if (!stack.length) document.body.style.overflow = savedOverflow
      if (before && typeof before.focus === 'function' && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [open])

  return ref
}
