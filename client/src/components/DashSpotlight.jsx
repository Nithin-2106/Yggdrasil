// The Dashboard spotlight: a sliding banner of five trending titles,
// the same in every realm (only the colours, from the realm's theme, differ).
// Slides are { id, title, rank, to, art (a wide picture, or ''), poster, score,
// meta: [], genres: [], synopsis }.
//
// It turns every 8 seconds; it waits while hovered or keyboard-focused and
// while the tab is hidden, and never turns on its own with reduced motion.
// By hand it moves with a drag (a finger or a mouse), a sideways swipe on a
// trackpad, the arrows (not on a phone) and the dots. The banner has a fixed
// height and every line in it is clamped (DashSpotlight.css), so nothing moves
// from one slide to the next.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStableCallback } from '../hooks/useStableCallback'
import './DashSpotlight.css'

const ROTATE_MS = 8000
const DRAG = 6     // px before a press is a drag
const TURN = 48    // px that turn the slide
const SWIPE = 36   // px of a trackpad's swipe that turn it
const SWIPE_REST = 220 // ms without a wheel event: the swipe is over

// '#F2CF7E' -> '242, 207, 126'
function rgbOf(hex) {
  const h = String(hex || '').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(n)) return '255, 255, 255'
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

// The realm's palette as the custom properties DashSpotlight.css reads
function heroVars(C) {
  return {
    '--hero-gold': rgbOf(C.gold),
    '--hero-bg': rgbOf(C.bg),
    '--hero-text': C.text,
    '--hero-muted': C.textMuted,
    '--hero-surface': C.surface,
  }
}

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

function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// Keyboard focus only: a mouse click on Next shouldn't stop the rotation.
function keyboardFocus(el) {
  try { return !!el?.matches(':focus-visible') } catch { return true }
}

/** The banner's place while its data loads: same size, so nothing jumps. */
export function SpotlightSkeleton({ theme }) {
  return <div className="ygg-hero ygg-hero-skeleton" aria-hidden="true" style={heroVars(theme)} />
}

// A film and a series can share a TMDB id
const slideKey = s => `${s.kind || ''}:${s.id}`

export default function DashSpotlight({ theme, slides, label }) {
  const reduced = useReducedMotion()
  const visible = usePageVisible()
  const [{ index, dir }, setAt] = useState({ index: 0, dir: 1 })
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [touched, setTouched] = useState(false) // a finger is on it

  const count = slides.length
  const i = count ? index % count : 0
  const go = useCallback(d => setAt(a => ({ index: count ? (a.index + d + count) % count : 0, dir: d })), [count])
  const paused = hovered || focused || touched || !visible || reduced
  const turn = d => { if (count > 1) go(d) }
  const drag = useDrag(turn)
  const [box, setBox] = useState(null)
  useSwipe(box, turn)

  useEffect(() => {
    if (paused || count < 2) return undefined
    const t = setTimeout(() => go(1), ROTATE_MS)
    return () => clearTimeout(t)
  }, [paused, count, index, go])

  if (!count) return null
  const m = slides[i]

  return (
    <section
      ref={setBox}
      className="ygg-hero"
      style={{ ...heroVars(theme), '--dir': dir }}
      aria-roledescription="carousel"
      aria-label={label}
      // (a tap also counts as the mouse entering, and never leaves)
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)}
      onFocus={e => setFocused(keyboardFocus(e.target))}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
      {...drag}
      onPointerDown={e => { setFocused(false); if (e.pointerType !== 'mouse') setTouched(true); drag.onPointerDown(e) }}
      onPointerUp={e => { setTouched(false); drag.onPointerUp(e) }}
      onPointerCancel={e => { setTouched(false); drag.onPointerCancel(e) }}
    >
      <div className="ygg-hero-bg" aria-hidden="true" key={`bg-${slideKey(m)}`}>
        {m.art && <img src={m.art} alt="" draggable="false" />}
      </div>
      <div className="ygg-hero-shade" aria-hidden="true" />
      {/* Said when the title changes by hand, not as they turn by themselves */}
      <p className="ip-sr" aria-live="polite">{paused ? `${i + 1} of ${count}: ${m.title}` : ''}</p>

      <div
        className="ygg-hero-body"
        role="group"
        aria-roledescription="slide"
        aria-label={`${i + 1} of ${count}: ${m.title}`}
        key={slideKey(m)}
      >
        <Link to={m.to} className="ygg-hero-poster" tabIndex={-1} aria-hidden="true" data-no-preview="">
          {m.poster && <img src={m.poster} alt="" draggable="false" />}
        </Link>
        <div className="ygg-hero-text">
          <div className="ygg-hero-eyebrow">#{m.rank} trending</div>
          <h2 className="ygg-hero-title" title={m.title}><Link to={m.to} data-no-preview="">{m.title}</Link></h2>
          <div className="ygg-hero-meta">
            {m.score && <span className="ygg-hero-score">★ {m.score}</span>}
            {m.meta.map((x, n) => <span key={n}>{m.score || n > 0 ? '· ' : ''}{x}</span>)}
          </div>
          <div className="ygg-hero-genres">
            {m.genres.map(g => <span key={g} className="ygg-hero-genre">{g}</span>)}
          </div>
        </div>
        <p className="ygg-hero-syn">{m.synopsis}</p>
      </div>

      {count > 1 && (
        <div className="ygg-hero-ctrl">
          <button type="button" onClick={() => go(-1)} aria-label="Previous title"><Chevron dir={-1} /></button>
          <div className="ygg-hero-dots" role="group" aria-label="Choose a title">
            {slides.map((s, n) => (
              <button key={slideKey(s)} type="button" className="ygg-hero-dot" onClick={() => setAt({ index: n, dir: n < i ? -1 : 1 })} aria-current={n === i ? 'true' : undefined} aria-label={`Show ${s.title}`}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Next title"><Chevron dir={1} /></button>
        </div>
      )}
    </section>
  )
}
