// "Pick one for me": a random title from Plan to Watch, shown in a small
// popover with its cover, Open (its Info page) and Pick again (never the
// same one twice in a row). A short shuffle plays first, unless the device
// asks for reduced motion.
import { useEffect, useRef, useState, useId } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from './theme'
import { ElvenStar, Filigree } from './ornaments'
import { infoTo, linkReset } from './infoLink'
import { storedAnilistPosterProps } from '../../utils/display'

const SHUFFLE_MS = 650
const SHUFFLE_STEP = 75

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const randomFrom = (pool, notId) => {
  const choices = pool.length > 1 ? pool.filter(e => e._id !== notId) : pool
  return choices[Math.floor(Math.random() * choices.length)]
}

function DiceIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function CloseIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

const pill = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer', whiteSpace: 'nowrap',
  boxSizing: 'border-box', textDecoration: 'none',
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
}

/** pool: Plan to Watch entries (2 or more). onEdit(entry): for an entry with no AniList link. */
export default function PickOne({ pool, onEdit, isCompact }) {
  const [open,      setOpen]      = useState(false)
  const [shown,     setShown]     = useState(null)  // the entry on the card
  const [shuffling, setShuffling] = useState(false)
  const timer   = useRef(null)
  const btnRef  = useRef(null)
  const cardRef = useRef(null)
  const wrapRef = useRef(null)
  const headingId = useId()

  useEffect(() => () => clearInterval(timer.current), [])

  const pick = () => {
    clearInterval(timer.current)
    const final = randomFrom(pool, shown?._id)
    setOpen(true)
    if (reducedMotion() || pool.length < 2) { setShuffling(false); setShown(final); return }
    // A brief flicker through other titles, then the real pick
    setShuffling(true)
    const first = randomFrom(pool, final._id)
    setShown(first)
    const started = Date.now()
    let last = first._id
    timer.current = setInterval(() => {
      if (Date.now() - started >= SHUFFLE_MS) {
        clearInterval(timer.current)
        setShuffling(false)
        setShown(final)
        return
      }
      const e = randomFrom(pool, last)
      last = e._id
      setShown(e)
    }, SHUFFLE_STEP)
  }

  const close = (refocus = true) => {
    clearInterval(timer.current)
    setShuffling(false)
    setOpen(false)
    if (refocus) btnRef.current?.focus()
  }

  // Focus moves into the card when it opens
  const hasEntry = !!shown
  useEffect(() => { if (open && hasEntry) cardRef.current?.focus() }, [open, hasEntry])

  // Escape and taps outside close it
  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') close() }
    const onDown = e => { if (!wrapRef.current?.contains(e.target)) close(false) }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  })

  const entry = shown
  const settled = entry && !shuffling

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? close(false) : pick())}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="alf-pick-btn"
        style={{
          ...pill,
          minHeight: isCompact ? 44 : 36, padding: '0 14px',
          color: C.aurora, background: C.auroraSoft, border: `1px solid ${C.borderAurora}`,
        }}
      >
        <DiceIcon size={14} />
        Pick one for me
      </button>

      {open && entry && (
        <div
          ref={cardRef}
          tabIndex={-1}
          role="dialog"
          aria-labelledby={headingId}
          style={{
            position: 'absolute', top: 'calc(100% + 10px)', zIndex: 30,
            // Phones: the button sits at the left edge, so the card opens rightwards
            ...(isCompact ? { left: 0 } : { right: 0 }),
            width: 'min(340px, calc(100vw - 32px))', boxSizing: 'border-box', outline: 'none',
            padding: 14, borderRadius: 16,
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface})`,
            border: `1px solid ${C.borderAurora}`,
            boxShadow: `0 22px 50px rgba(0,0,0,0.6), 0 0 30px ${C.aurora}1a`,
            animation: 'alf-rise .3s cubic-bezier(.16,1,.3,1)',
          }}
        >
          <Filigree color={C.aurora} size={11} opacity={0.5} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em', color: C.aurora, textTransform: 'uppercase', paddingLeft: 4 }}>
              Tonight’s pick
            </span>
            <button
              type="button"
              onClick={() => close()}
              aria-label="Close"
              style={{
                width: 44, height: 44, margin: '-10px -8px -10px 0', borderRadius: '50%', padding: 0,
                display: 'grid', placeItems: 'center',
                background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer',
              }}
            ><CloseIcon size={14} /></button>
          </div>

          <div aria-busy={shuffling || undefined} style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
            <div style={{
              width: 64, height: 92, flexShrink: 0, borderRadius: 10, overflow: 'hidden',
              background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
            }}>
              {entry.coverImage
                ? <img key={entry._id} {...storedAnilistPosterProps(entry.coverImage, '64px')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><ElvenStar size={20} color={C.textDim} strokeWidth={1.2} /></div>}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: settled ? C.text : C.textMuted,
                overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
              }}>{entry.title}</div>
              {(entry.format || entry.year) && (
                <div style={{ marginTop: 5, fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
                  {[entry.format, entry.year].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          </div>
          {/* Announces only the final pick, not the shuffle */}
          <div aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
            {settled ? `Picked ${entry.title}` : ''}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            {settled && entry.anilistId ? (
              <Link to={infoTo(entry.anilistId)} style={{ ...linkReset, ...pill, flex: 1, color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, border: 'none' }}>
                Open
              </Link>
            ) : (
              <button
                type="button"
                aria-disabled={!settled || undefined}
                onClick={() => { if (settled) { close(false); onEdit(entry) } }}
                style={{ ...pill, flex: 1, color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, border: 'none', opacity: settled ? 1 : 0.6 }}
              >
                {settled ? 'Edit' : 'Open'}
              </button>
            )}
            <button
              type="button"
              // aria-disabled, not disabled, so focus stays on it while it shuffles
              onClick={() => { if (!shuffling) pick() }}
              aria-disabled={shuffling || undefined}
              style={{ ...pill, flex: 1, color: C.aurora, background: C.auroraSoft, border: `1px solid ${C.borderAurora}`, opacity: shuffling ? 0.6 : 1 }}
            >
              <DiceIcon size={14} />
              Pick again
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
