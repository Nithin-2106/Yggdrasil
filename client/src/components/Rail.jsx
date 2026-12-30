// The one sideways-scrolling row every realm uses: swiped on a touch screen,
// moved with arrows (or a trackpad) on a desktop. Built to stay smooth however
// fast it is flung: React only hears about a scroll when an arrow has to
// appear or go, the place is remembered once the row has come to rest, and its
// pictures are fetched before they slide into view.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRailArrowTop } from './dashboard/railArrows'
import './Rail.css'

const REST_MS = 120
// A touch screen shows no arrows (Rail.css), so there is nothing to place there
const ARROWS = typeof window === 'undefined' || !window.matchMedia?.('(hover: none), (pointer: coarse)').matches

const readSpot = key => {
  try { return Number(sessionStorage.getItem(key)) || 0 } catch { return 0 }
}
const saveSpot = (key, left) => {
  try { sessionStorage.setItem(key, String(Math.round(left))) } catch { /* storage blocked */ }
}

function Arrow({ side, top, onClick, label }) {
  return (
    <button type="button" className={`rail-arrow is-${side}`} style={{ top }} onClick={onClick} aria-label={label}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={side === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}

/**
 * colors: { C, glass } — the realm's palette and the "r,g,b" behind the arrows
 * storeKey: remembers how far it was scrolled under this name, for this tab
 * bleed: on a phone it runs to both edges of the screen (rows that sit straight on the page)
 * style: the row's own gap and padding
 */
export default function Rail({ children, label, colors: { C, glass }, storeKey, style, bleed }) {
  const ref = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const arrowTop = useRailArrowTop(ref, '40%', ARROWS)
  // Reading the row's width makes the browser lay the page out, so it is read
  // when it can have changed and not on every scroll
  const room = useRef(0)
  const waiting = useRef(null) // a remembered spot the row isn't wide enough for yet

  const showEdges = useCallback(() => {
    const el = ref.current
    if (!el || !ARROWS) return
    const at = el.scrollLeft, left = at > 8, right = at < room.current - 8
    setEdges(e => (e.left === left && e.right === right ? e : { left, right }))
  }, [])

  const measure = useCallback(() => {
    const el = ref.current
    if (!el || (!ARROWS && waiting.current === 0)) return
    if (waiting.current === null) waiting.current = storeKey ? readSpot(storeKey) : 0
    // (asking for its width makes the browser lay out the whole page there and then)
    if (!ARROWS && !waiting.current) return
    room.current = el.scrollWidth - el.clientWidth
    if (waiting.current > 0 && room.current >= waiting.current) {
      el.scrollLeft = waiting.current
      waiting.current = 0
    }
    showEdges()
  }, [showEdges, storeKey])

  // Whenever its cards change; React skips the update when nothing did
  useLayoutEffect(() => { measure() }, [children, measure])

  // Before paint, so its clean-up still finds the row on the page
  useLayoutEffect(() => {
    const el = ref.current
    let frame = 0, rest = 0
    const settle = () => {
      rest = 0
      delete el.dataset.moving
      // (a row already taken off the page reads as unscrolled)
      if (storeKey && el.isConnected) saveSpot(storeKey, el.scrollLeft)
    }
    const onScroll = () => {
      // Scrolled by hand: a spot still waiting to be restored is forgotten
      if (waiting.current > 0 && Math.abs(el.scrollLeft - waiting.current) > 2) waiting.current = 0
      if (!rest) el.dataset.moving = ''
      clearTimeout(rest)
      rest = setTimeout(settle, REST_MS)
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; showEdges() })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
      cancelAnimationFrame(frame)
      if (rest) { clearTimeout(rest); settle() }
    }
  }, [measure, showEdges, storeKey])

  // Pictures wait until the row is near the screen, then all load at once:
  // left to themselves they start only as they slide in, and arrive late
  const near = useRef(false)
  const loadPictures = useCallback(() => {
    if (near.current) ref.current?.querySelectorAll('img[loading="lazy"]').forEach(i => { i.fetchPriority = 'low'; i.loading = 'eager' })
  }, [])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      near.current = true
      io.disconnect()
      loadPictures()
    }, { rootMargin: '500px 0px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [loadPictures])
  useEffect(loadPictures, [children, loadPictures])

  const go = dir => {
    const el = ref.current
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: calm ? 'auto' : 'smooth' })
  }

  const row = label || 'row'
  return (
    <div className={`rail${bleed ? ' is-bleed' : ''}`} style={{ '--rl-c': C.gold, '--rl-line': C.borderGold, '--rl-glass': `rgb(${glass})` }}>
      {edges.left && <Arrow side="left" top={arrowTop} onClick={() => go(-1)} label={`Scroll ${row} left`} />}
      <div ref={ref} className="rail-row" role="group" aria-label={label} style={style}>{children}</div>
      {edges.right && <Arrow side="right" top={arrowTop} onClick={() => go(1)} label={`Scroll ${row} right`} />}
    </div>
  )
}
