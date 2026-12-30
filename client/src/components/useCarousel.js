// What the Dashboard's sliding displays share (DashSpotlight.jsx, and Recently
// released in dashboard/DashView.jsx).
//
// They turn every 8 seconds; they wait while hovered, touched or
// keyboard-focused and while the tab is hidden, and never turn on their own with
// reduced motion. By hand they move with a drag (a finger or a mouse) or a
// sideways swipe on a trackpad: until it turns, --drag is how far, in px.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStableCallback } from '../hooks/useStableCallback'

const ROTATE_MS = 8000
const DRAG = 6     // px before a press is a drag
const TURN = 48    // px that turn the slide
const SWIPE = 36   // px of a trackpad's swipe that turn it
const SWIPE_REST = 220 // ms without a wheel event: the swipe is over

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = e => setReduced(e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return visible
}

/**
 * Dragging sideways: what is dragged follows (--drag, in px) and, let go far
 * enough, calls turn(±1). An up or down swipe still scrolls the page
 * (touch-action), and the click that ends a drag opens nothing.
 */
function useDrag(turn) {
  const press = useRef(null), swallow = useRef(false)
  const end = e => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    const el = e.currentTarget
    el.classList.remove('is-dragged')
    el.style.removeProperty('--drag')
    if (!p.moved) return
    // The click, if one comes, comes before the next task
    swallow.current = true
    setTimeout(() => { swallow.current = false })
    const dx = e.clientX - p.x
    if (e.type === 'pointerup' && Math.abs(dx) > TURN) turn(dx < 0 ? 1 : -1)
  }
  return {
    onPointerDown: e => {
      if (e.button !== 0 || !e.isPrimary || e.target.closest('button')) return
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
    },
    onPointerMove: e => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      if (!e.buttons) { end(e); return } // let go outside, before the drag began
      const dx = e.clientX - p.x
      if (!p.moved) {
        if (Math.abs(dx) < DRAG || Math.abs(dx) < Math.abs(e.clientY - p.y)) return
        p.moved = true
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* let go already */ }
        e.currentTarget.classList.add('is-dragged')
      }
      e.currentTarget.style.setProperty('--drag', `${Math.round(dx)}px`)
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture: e => { if (swallow.current) { e.preventDefault(); e.stopPropagation() } },
    onDragStart: e => e.preventDefault(), // the browser's own dragging of links and pictures
  }
}

/**
 * Two fingers sideways on a trackpad: the slide follows them and turns once,
 * however long the swipe glides on; another swipe turns it again. Listened for
 * directly, not through React, whose wheel listener can't keep the browser
 * from taking the swipe for itself.
 */
function useSwipe(el, turn) {
  const onTurn = useStableCallback(turn)
  useEffect(() => {
    if (!el) return undefined
    let x = 0, y = 0, slowest = Infinity, turned = 0, rest = 0
    const end = () => { x = y = turned = 0; slowest = Infinity; el.style.removeProperty('--drag') }
    const onWheel = e => {
      const by = e.deltaMode === 1 ? 20 : 1, dx = e.deltaX * by, now = performance.now()
      x += dx
      y += e.deltaY * by
      clearTimeout(rest)
      rest = setTimeout(end, SWIPE_REST)
      if (!dx || Math.abs(x) <= Math.abs(y)) return // the page's own scrolling
      if (e.cancelable) e.preventDefault()
      if (turned) {
        // Gliding only slows down: faster again is a new swipe
        slowest = Math.min(slowest, Math.abs(dx))
        if (now - turned < 300 || Math.abs(dx) < slowest + 12) return
        end()
        x = dx
      }
      if (Math.abs(x) < SWIPE) { el.style.setProperty('--drag', `${Math.round(-x)}px`); return }
      onTurn(x > 0 ? 1 : -1)
      turned = now
      slowest = Math.abs(dx)
      el.style.removeProperty('--drag')
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => { clearTimeout(rest); el.removeEventListener('wheel', onWheel) }
  }, [el, onTurn])
}

// Keyboard focus only: a mouse click on Next shouldn't stop the rotation.
function keyboardFocus(el) {
  try { return !!el?.matches(':focus-visible') } catch { return true }
}

/**
 * i, dir     the slide shown, and which way it came (1 or -1)
 * go(±1), pick(n), paused
 * props      for the element that is dragged
 */
export function useCarousel(count) {
  const reduced = useReducedMotion()
  const visible = usePageVisible()
  const [{ index, dir }, setAt] = useState({ index: 0, dir: 1 })
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const touching = useRef(false) // a finger is on it (not state: a touch shouldn't draw it again)

  const i = count ? index % count : 0
  const go = useCallback(d => setAt(a => ({ index: count ? (a.index + d + count) % count : 0, dir: d })), [count])
  const pick = n => setAt({ index: n, dir: n < i ? -1 : 1 })
  const paused = hovered || focused || !visible || reduced
  const turn = d => { if (count > 1) go(d) }
  const drag = useDrag(turn)
  const [box, setBox] = useState(null)
  useSwipe(box, turn)

  useEffect(() => {
    if (paused || count < 2) return undefined
    const t = setInterval(() => { if (!touching.current) go(1) }, ROTATE_MS)
    return () => clearInterval(t)
  }, [paused, count, index, go])

  const props = {
    ...drag, ref: setBox,
    // (a tap also counts as the mouse entering, and never leaves)
    onPointerEnter: e => { if (e.pointerType === 'mouse') setHovered(true) },
    onPointerLeave: () => setHovered(false),
    onFocus: e => setFocused(keyboardFocus(e.target)),
    onBlur: e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) },
    onPointerDown: e => { setFocused(false); touching.current = e.pointerType !== 'mouse'; drag.onPointerDown(e) },
    onPointerUp: e => { touching.current = false; drag.onPointerUp(e) },
    onPointerCancel: e => { touching.current = false; drag.onPointerCancel(e) },
  }
  return { i, dir, go, pick, paused, props }
}
