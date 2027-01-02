// What the phone bars open over the page: a panel that slides up from the
// foot of the screen (pull it down, tap beside it, press Escape or go Back to
// close it), or with `full` the whole screen. Focus stays inside while it is
// open and returns afterwards; the page behind doesn't scroll.
import { useEffect, useRef } from 'react'
import { useKeyboardRoom } from '../../hooks/useKeyboardRoom'
import { rememberFocus } from '../../utils/rememberFocus'

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** `onClose` removes it; `focusRef` is what gets the focus first (or the panel itself). */
export default function Layer({ id, label, full = false, focusRef, onClose, children }) {
  const box = useRef(null), scrim = useRef(null), closing = useRef(false), done = useRef(onClose)
  useEffect(() => { done.current = onClose })
  useKeyboardRoom(full)

  const shut = () => {
    if (closing.current) return
    closing.current = true
    const el = box.current
    if (full || calm() || !el?.animate) { done.current(); return }
    scrim.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' })
    const slide = el.animate([{ transform: el.style.transform || 'none' }, { transform: 'translateY(105%)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })
    slide.onfinish = () => done.current()
  }
  const shutRef = useRef(shut)
  useEffect(() => { shutRef.current = shut })

  useEffect(() => {
    const el = box.current, before = rememberFocus()
    closing.current = false
    ;(focusRef?.current || el).focus({ preventScroll: true })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const close = () => shutRef.current()
    const onKey = e => {
      // Ctrl+K / Cmd+K opens the command bar over the page
      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k') { done.current(); return }
      if (e.defaultPrevented) return
      if (e.key === 'Escape') { close(); return }
      if (e.key !== 'Tab') return
      const nodes = [...el.querySelectorAll('a[href], button:not([disabled]):not([tabindex="-1"]), input')].filter(n => n.getClientRects().length > 0)
      const first = nodes[0], last = nodes[nodes.length - 1], at = document.activeElement
      if (!nodes.includes(at)) { e.preventDefault(); (e.shiftKey ? last : first)?.focus() }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
    }
    const gone = () => done.current()
    document.addEventListener('keydown', onKey)
    window.addEventListener('ygg:pick', gone)
    window.addEventListener('ygg:command', gone)
    // A phone's Back closes this first, where the browser lets it
    const watcher = window.CloseWatcher && new window.CloseWatcher()
    if (watcher) watcher.onclose = close
    return () => {
      if (watcher) { watcher.onclose = null; watcher.destroy() }
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('ygg:pick', gone)
      window.removeEventListener('ygg:command', gone)
      document.body.style.overflow = overflow
      const at = document.activeElement
      if (!at || at === document.body || el.contains(at)) before.giveBack()
    }
  }, [focusRef])

  // Pulled down far enough it closes, otherwise it springs back
  const pull = useRef(null)
  const drag = full ? {} : {
    onPointerDown: e => { if (e.isPrimary) pull.current = { y: e.clientY, by: 0, on: false } },
    onPointerMove: e => {
      const p = pull.current
      if (!p) return
      // A mouse let go outside the panel
      if (!e.buttons) { pull.current = null; box.current.style.transition = ''; box.current.style.transform = ''; return }
      p.by = Math.max(0, e.clientY - p.y)
      if (!p.on && p.by > 8) { p.on = true; box.current.setPointerCapture(e.pointerId); box.current.style.transition = 'none' }
      if (p.on) box.current.style.transform = `translateY(${p.by}px)`
    },
    onPointerUp: () => {
      const p = pull.current
      if (!p?.on) { pull.current = null; return }
      if (p.by > 70) shut()
      else { box.current.style.transition = ''; box.current.style.transform = '' }
      setTimeout(() => { pull.current = null }, 0) // after the click this ends in
    },
    onPointerCancel: () => { pull.current = null; box.current.style.transition = ''; box.current.style.transform = '' },
    onClickCapture: e => { if (pull.current?.on) { e.preventDefault(); e.stopPropagation() } },
    onDragStart: e => e.preventDefault(),
  }
  return (
    <>
      {!full && <div ref={scrim} className="rn-scrim" onClick={shut} aria-hidden="true" />}
      <div ref={box} id={id} className={full ? 'rn-look' : 'rn-sheet'} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} {...drag}>
        {children}
      </div>
    </>
  )
}
