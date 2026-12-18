import { useEffect, useRef } from 'react'

// For the shared dialogs: Escape closes, the page behind stops scrolling,
// focus moves into the dialog, stays inside it on Tab, and returns to where
// it was on close.
export function useFeatureDialog(open, onClose) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    if (!open) return undefined
    const before = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusables = () => [...(ref.current?.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') || [])]
      .filter(el => el.offsetParent !== null || el === document.activeElement)
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus]') || focusables()[0]
      el?.focus({ preventScroll: true })
    }, 30)
    const onKey = e => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current?.() }
      if (e.key === 'Tab' && ref.current) {
        const list = focusables()
        if (!list.length) return
        const first = list[0]
        const last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prevOverflow
      if (before && typeof before.focus === 'function') before.focus({ preventScroll: true })
    }
  }, [open])

  return ref
}
