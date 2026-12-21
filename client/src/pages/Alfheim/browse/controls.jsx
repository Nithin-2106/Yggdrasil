// client/src/pages/Alfheim/browse/controls.jsx
// Browse's sort tabs, format pills, genre / year pickers and Back to top
import { useState, useEffect, useId } from 'react'
import { C, FONT } from '../theme'
import { ElvenStar, RuneStone } from '../ornaments'
import { EASE } from './browseConfig'
import { visuallyHidden } from './styles'

// Rune-marked tab in a segmented control; gold glow + underline when active.
export function SortTab({ mode, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: isCompact ? 8 : 10,
        minHeight: 44, padding: isCompact ? '0 12px' : '0 22px 0 16px',
        borderRadius: 999, border: 'none', background: 'transparent', cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11, fontWeight: 600,
        letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: active ? C.gold : hovered ? C.text : C.textMuted,
      }}
    >
      {/* active fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999,
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(242,207,126,0.08), rgba(242,207,126,0.02))`,
        border: `1px solid ${C.gold}55`,
        boxShadow: `0 0 22px ${C.gold}22, inset 0 1px 0 rgba(255,255,255,0.06)`,
        opacity: active ? 1 : 0, transition: 'opacity .3s ease',
      }} />
      {/* hover fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999, background: 'rgba(255,255,255,0.04)',
        opacity: hovered && !active ? 1 : 0, transition: 'opacity .2s ease',
      }} />
      {/* gold underline */}
      <span aria-hidden="true" style={{
        position: 'absolute', left: '26%', right: '26%', bottom: 5, height: 2, borderRadius: 2,
        background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
        boxShadow: `0 0 10px ${C.gold}aa`,
        transform: active ? 'scaleX(1)' : 'scaleX(0)', transformOrigin: 'center',
        transition: `transform .4s ${EASE}`,
      }} />
      <span style={{ position: 'relative', display: 'inline-flex', opacity: active ? 1 : 0.6, transition: 'opacity .3s' }}>
        <RuneStone rune={mode.rune} color={active ? C.gold : C.textMuted} size={isCompact ? 22 : 24} />
      </span>
      <span style={{ position: 'relative' }}>{isCompact ? mode.short : <><span className="browse-tab-long">{mode.label}</span><span className="browse-tab-short">{mode.short}</span></>}</span>
    </button>
  )
}

export function FormatPill({ filter, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = filter.color
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
        minHeight: isCompact ? 44 : 36, padding: isCompact ? '0 16px' : '0 16px',
        borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase',
        color: active ? C.bg : c,
        background: active ? `linear-gradient(135deg, ${c}, ${c}cc)` : hovered ? `${c}1e` : `${c}0d`,
        border: `1px solid ${active ? c : hovered ? c + '88' : c + '40'}`,
        boxShadow: active ? `0 0 16px ${c}55` : 'none',
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
        background: active ? C.bg : c, opacity: active ? 0.7 : 0.9,
      }} />
      {filter.label}
    </button>
  )
}

// Genre / year picker: a native select dressed as one of the realm's pills
export function FilterSelect({ label, value, onChange, children, isCompact }) {
  const id = useId()
  const active = !!value
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0, flex: isCompact ? '1 1 0' : '0 0 auto' }}>
      <label htmlFor={id} style={visuallyHidden}>{label}</label>
      <select
        id={id}
        className="alf-br-select"
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
          width: '100%', minWidth: isCompact ? 0 : 150, boxSizing: 'border-box',
          minHeight: 44, padding: isCompact ? '0 34px 0 16px' : '0 40px 0 18px', borderRadius: 999, cursor: 'pointer',
          // Phones: 16px or iOS zooms the page when the picker opens
          ...(isCompact
            ? { fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, fontWeight: 600 }
            : { fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase' }),
          color: active ? C.gold : C.textMuted,
          background: active ? C.goldSoft : 'rgba(10,17,32,0.7)',
          border: `1px solid ${active ? C.gold + '88' : C.borderGold}`,
          textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden',
        }}
      >
        {children}
      </select>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={active ? C.gold : C.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        style={{ position: 'absolute', right: isCompact ? 14 : 16, pointerEvents: 'none' }}>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  )
}

function ArrowUpIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

export function Spinner({ size = 14 }) {
  return (
    <span className="alf-busy-spin" style={{ display: 'inline-flex' }}>
      <ElvenStar size={size} color="currentColor" strokeWidth={1.8} />
    </span>
  )
}

// ── Back to top ───────────────────────────────────────────────────────────────
export function BackToTop({ onTop }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      setShown(window.scrollY > Math.max(1200, window.innerHeight * 1.5))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    window.addEventListener('scroll', onScroll, { passive: true })
    check()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])
  return (
    <button
      type="button"
      className="alf-br-top"
      onClick={onTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      style={{
        position: 'fixed', zIndex: 60,
        right: 'max(16px, env(safe-area-inset-right))',
        bottom: 'calc(max(20px, env(safe-area-inset-bottom) + 12px) + 64px)',
        width: 48, height: 48, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center', cursor: 'pointer',
        color: C.gold, background: 'rgba(10,17,32,0.9)',
        border: `1px solid ${C.gold}77`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 18px ${C.gold}22`,
        opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(12px)',
        pointerEvents: shown ? 'auto' : 'none',
        transition: 'opacity .25s ease, transform .35s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <ArrowUpIcon />
    </button>
  )
}
