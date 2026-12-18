// "Pick one for me": a random Plan to Read entry in a small card under the
// button, with Open (its Info page) and Pick again (never the same one twice
// in a row). A short shuffle plays first unless the reader prefers reduced
// motion.
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, TYPE_COLOR } from './theme'
import { Filigree, ShieldEmblem } from './ornaments'
import CoverImg from './CoverImg'
import { infoPath } from './links'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function DiceIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

function randomOther(entries, notId) {
  const pool = entries.length > 1 ? entries.filter(e => e._id !== notId) : entries
  return pool[Math.floor(Math.random() * pool.length)] || null
}

export default function PickOne({ entries, compact = false }) {
  const [open, setOpen]       = useState(false)
  const [pickedId, setPicked] = useState(null)
  const [shownId, setShown]   = useState(null) // the title flashing past mid-shuffle
  const [rolling, setRolling] = useState(false)
  const btnRef  = useRef(null)
  const cardRef = useRef(null)
  const timer   = useRef(0)
  const headId  = useId()

  const picked = entries.find(e => e._id === (rolling ? shownId : pickedId)) || null

  const stopShuffle = () => { clearInterval(timer.current); timer.current = 0 }
  useEffect(() => stopShuffle, [])

  const pick = () => {
    const final = randomOther(entries, pickedId)
    if (!final) return
    stopShuffle()
    if (reducedMotion() || entries.length < 3) { setPicked(final._id); setRolling(false); return }
    // A brief shuffle through other titles before it lands
    let n = 0
    let last = pickedId
    setRolling(true)
    timer.current = setInterval(() => {
      n += 1
      if (n >= 7) { stopShuffle(); setPicked(final._id); setRolling(false); return }
      const flash = randomOther(entries, last)
      last = flash?._id
      setShown(last)
    }, 70)
  }

  const close = (refocus = true) => {
    clearInterval(timer.current)
    timer.current = 0
    setRolling(false)
    setOpen(false)
    if (refocus) btnRef.current?.focus({ preventScroll: true })
  }
  const closeRef = useRef(close)
  useEffect(() => { closeRef.current = close })

  const toggle = () => {
    if (open) { close(); return }
    setOpen(true)
    pick()
  }

  // The card: focus moves into it, Escape or a click outside closes it
  useEffect(() => {
    if (!open) return
    cardRef.current?.focus({ preventScroll: true })
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); closeRef.current() } }
    const onDown = e => {
      if (!cardRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) closeRef.current(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  const tc = TYPE_COLOR[picked?.type] || C.primary

  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="val-ml-th"
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: open ? C.aurora : C.textMuted,
          background: open ? C.auroraSoft : 'rgba(16,11,8,0.6)',
          border: `1px solid ${open ? C.aurora + '77' : C.borderAurora}`,
          borderRadius: 999, padding: '0 16px', minHeight: compact ? 44 : 38, cursor: 'pointer',
          whiteSpace: 'nowrap', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
        }}
      >
        <DiceIcon size={14} />
        Pick one for me
      </button>

      {open && (
        <div
          ref={cardRef}
          role="dialog"
          aria-labelledby={headId}
          tabIndex={-1}
          style={{
            position: 'absolute', top: 'calc(100% + 10px)', left: 0, zIndex: 30,
            width: 'min(320px, calc(100vw - 32px))', boxSizing: 'border-box', outline: 'none',
            padding: 14, borderRadius: 16,
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface})`,
            border: `1px solid ${C.borderAurora}`,
            boxShadow: '0 22px 50px rgba(0,0,0,0.6)',
            animation: 'val-qm-in .18s ease-out',
          }}
        >
          <Filigree color={C.aurora} size={11} opacity={0.5} />
          <div id={headId} style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.24em', color: C.aurora, textTransform: 'uppercase', marginBottom: 10 }}>
            The Norns choose
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
            <div style={{ width: 64, height: 92, flexShrink: 0, borderRadius: 8, overflow: 'hidden', background: C.bg, border: '1px solid rgba(255,255,255,0.08)', display: 'grid', placeItems: 'center' }}>
              {picked?.coverImage
                ? <CoverImg key={picked._id} src={picked.coverImage} size="medium" sizes="64px" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: rolling ? 0.6 : 1 }} />
                : <ShieldEmblem size={22} color={C.textDim} strokeWidth={1.2} />}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontSize: 15, fontWeight: 600, color: rolling ? C.textMuted : C.text, lineHeight: 1.3,
                display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere',
              }}>
                {picked?.title || '…'}
              </div>
              {picked?.type && (
                <div style={{ marginTop: 6, fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: tc }}>{picked.type}</div>
              )}
            </div>
          </div>

          {/* Announced once it lands, not for every title flashing past */}
          <span className="val-sr" aria-live="polite">{!rolling && picked ? `Picked: ${picked.title}` : ''}</span>

          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <Link
              to={picked && !rolling ? infoPath(picked.anilistId) : '#'}
              aria-disabled={rolling || !picked || undefined}
              onClick={e => { if (rolling || !picked) e.preventDefault() }}
              style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E2A954)`, borderRadius: 999, textDecoration: 'none',
                opacity: rolling ? 0.6 : 1,
              }}
            >Open</Link>
            <button
              type="button"
              onClick={() => { if (!rolling) pick() }}
              aria-disabled={rolling || undefined}
              style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
                color: C.aurora, background: C.auroraSoft, border: `1px solid ${C.aurora}55`, borderRadius: 999,
                cursor: rolling ? 'wait' : 'pointer', whiteSpace: 'nowrap',
              }}
            ><DiceIcon size={13} />Pick again</button>
          </div>
        </div>
      )}
    </span>
  )
}
