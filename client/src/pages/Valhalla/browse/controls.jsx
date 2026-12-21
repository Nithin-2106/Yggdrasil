// client/src/pages/Valhalla/browse/controls.jsx
// Browse's buttons: sort tabs, realm pills, filter chips, Show more and
// Back to top.
import { useState } from 'react'
import { C, FONT } from '../theme'
import { ShieldEmblem, RuneStone } from '../ornaments'
import { EASE } from './styleBits'
import { XIcon, ChevronIcon, ArrowUpIcon } from './icons'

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
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(245,207,120,0.08), rgba(245,207,120,0.02))`,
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

export function TypePill({ filter, active, onClick, isCompact }) {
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

// A filter that's on, shown as a removable chip under the filter row
export function ActiveChip({ label, onRemove }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove filter: ${label}`}
      className="val-br-chip"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 36, padding: '0 12px 0 14px',
        borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap', maxWidth: '100%',
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em',
        color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55`,
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <XIcon />
    </button>
  )
}

export function ShowMoreButton({ onClick, busy, isCompact }) {
  return (
    <button
      type="button"
      // aria-disabled (not disabled) keeps keyboard focus here while it loads
      onClick={busy ? undefined : onClick}
      aria-disabled={busy}
      aria-busy={busy}
      className="val-br-more"
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        width: isCompact ? '100%' : 'auto', maxWidth: 360, minHeight: 50, padding: '0 34px',
        borderRadius: 999, cursor: busy ? 'progress' : 'pointer',
        fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase',
        color: C.gold,
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}22, transparent 65%), linear-gradient(180deg, rgba(38,26,19,0.85), rgba(26,18,14,0.75))`,
        border: `1px solid ${C.gold}66`, boxShadow: `0 0 22px ${C.gold}1a, inset 0 1px 0 rgba(255,255,255,0.06)`,
        opacity: busy ? 0.8 : 1,
      }}
    >
      {busy
        ? <span className="val-br-spin" aria-hidden="true" style={{ display: 'inline-flex' }}><ShieldEmblem size={16} color={C.gold} strokeWidth={1.6} /></span>
        : <ChevronIcon size={14} />}
      {busy ? 'Summoning more…' : 'Show more'}
    </button>
  )
}

export function BackToTop({ onClick, isCompact }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back to top"
      title="Back to top"
      className="val-br-top"
      style={{
        position: 'fixed', zIndex: 80,
        right: 'max(16px, env(safe-area-inset-right, 0px))',
        bottom: isCompact ? 'calc(max(16px, env(safe-area-inset-bottom, 0px)) + 60px)' : 'calc(max(16px, env(safe-area-inset-bottom, 0px)) + 64px)',
        width: 48, height: 48, borderRadius: '50%', padding: 0, display: 'grid', placeItems: 'center',
        color: C.gold, background: 'rgba(16,11,8,0.88)', border: `1px solid ${C.gold}66`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 16px ${C.gold}22`, cursor: 'pointer',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        animation: 'val-rise .3s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <ArrowUpIcon />
    </button>
  )
}
