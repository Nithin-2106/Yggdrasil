// The Dashboard spotlight: a rotating banner of five trending titles, the
// same in every realm (only the colours, from the realm's theme, differ).
// Each realm turns its own data into slides (see the realm's hero file):
//   { id, title, to, art, artIsCover, poster, score, meta: [], genres: [], synopsis }
// and passes `renderAction(slide, onAdded)` for the "Plan to …" / status
// button; it calls `onAdded()` once the title is in the list, so focus moves
// to the View link rather than dropping to the page when the button is
// replaced by the title's status.
//
// It turns every 8 seconds; it waits while hovered or keyboard-focused and
// while the tab is hidden, stops when paused, and never turns on its own with reduced
// motion. Prev/next, the dots and a sideways swipe move it by hand. The
// banner has a fixed height and every line in it is clamped (DashSpotlight.css),
// so the buttons and controls never move from one slide to the next.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './DashSpotlight.css'

const ROTATE_MS = 8000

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
  const [r, g, b] = rgbOf(C.gold).split(', ').map(Number)
  return {
    '--hero-gold': rgbOf(C.gold),
    '--hero-gold-deep': `rgb(${Math.round(r * 0.94)}, ${Math.round(g * 0.87)}, ${Math.round(b * 0.76)})`,
    '--hero-primary': rgbOf(C.primary),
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

function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

function PauseIcon({ paused }) {
  return paused
    ? <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
    : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1" /><rect x="13.9" y="5" width="3.6" height="14" rx="1" /></svg>
}

/** The plus icon for "Plan to …" buttons. */
export function PlusIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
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

export default function DashSpotlight({ theme, slides, label, renderAction }) {
  const reduced = useReducedMotion()
  const visible = usePageVisible()
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [stopped, setStopped] = useState(false) // the reader pressed Pause
  const touch = useRef(null)
  const [actionsEl, setActionsEl] = useState(null)
  // Only when focus was on the action button (or fell to the page as it
  // unmounted), so a reader who has moved on keeps their place
  const onAdded = useCallback(() => {
    const view = actionsEl?.querySelector('.ygg-hero-view')
    const active = document.activeElement
    const lost = !active || active === document.body || actionsEl?.contains(active)
    if (view?.isConnected && lost) view.focus({ preventScroll: true })
  }, [actionsEl])

  const count = slides.length
  const i = count ? index % count : 0
  const go = useCallback(d => setIndex(n => (count ? (n + d + count) % count : 0)), [count])
  const paused = stopped || hovered || focused || !visible || reduced

  useEffect(() => {
    if (paused || count < 2) return undefined
    const t = setTimeout(() => go(1), ROTATE_MS)
    return () => clearTimeout(t)
  }, [paused, count, index, go])

  if (!count) return null
  const m = slides[i]

  const onTouchStart = e => {
    const t = e.touches[0]
    touch.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = e => {
    const s = touch.current
    touch.current = null
    const t = e.changedTouches[0]
    if (!s || !t || count < 2) return
    const dx = t.clientX - s.x
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - s.y)) go(dx < 0 ? 1 : -1)
  }

  return (
    <section
      className="ygg-hero"
      style={heroVars(theme)}
      aria-roledescription="carousel"
      aria-label={label}
      // (a tap also counts as the mouse entering, and never leaves)
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)}
      onFocus={e => setFocused(keyboardFocus(e.target))}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
      onPointerDown={() => setFocused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className={`ygg-hero-bg${m.artIsCover ? ' cover' : ''}`} aria-hidden="true" key={`bg-${slideKey(m)}`}>
        {m.art && <img src={m.art} alt="" />}
      </div>
      <div className="ygg-hero-shade" aria-hidden="true" />

      <div
        className="ygg-hero-body"
        role="group"
        aria-roledescription="slide"
        aria-label={`${i + 1} of ${count}: ${m.title}`}
        aria-live={paused ? 'polite' : 'off'}
      >
        <Link to={m.to} className="ygg-hero-poster" tabIndex={-1} aria-hidden="true" data-no-preview="">
          {m.poster && <img src={m.poster} alt="" />}
        </Link>
        <div className="ygg-hero-text" key={slideKey(m)}>
          <div className="ygg-hero-eyebrow">Spotlight · #{i + 1} trending</div>
          <h2 className="ygg-hero-title" title={m.title}><Link to={m.to}>{m.title}</Link></h2>
          <div className="ygg-hero-meta">
            {m.score && <span className="ygg-hero-score">★ {m.score}</span>}
            {m.meta.map((x, n) => <span key={n}>{m.score || n > 0 ? '· ' : ''}{x}</span>)}
          </div>
          <div className="ygg-hero-genres">
            {m.genres.map(g => <span key={g} className="ygg-hero-genre">{g}</span>)}
          </div>
          <p className="ygg-hero-syn">{m.synopsis}</p>
          <div className="ygg-hero-actions" ref={setActionsEl}>
            <Link to={m.to} className="ygg-hero-btn solid ygg-hero-view" data-no-preview="" aria-label={`View ${m.title}`}>View</Link>
            {renderAction?.(m, onAdded)}
          </div>
        </div>
      </div>

      {count > 1 && (
        <div className="ygg-hero-ctrl">
          <button type="button" onClick={() => go(-1)} aria-label="Previous title"><Chevron dir={-1} /></button>
          <div className="ygg-hero-dots" role="group" aria-label="Choose a title">
            {slides.map((s, n) => (
              <button key={slideKey(s)} type="button" className="ygg-hero-dot" onClick={() => setIndex(n)} aria-current={n === i ? 'true' : undefined} aria-label={`Show ${s.title}`}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Next title"><Chevron dir={1} /></button>
          {!reduced && (
            <button type="button" onClick={() => setStopped(s => !s)} aria-label={stopped ? 'Resume rotation' : 'Pause rotation'} aria-pressed={stopped}>
              <PauseIcon paused={stopped} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}
