// client/src/pages/Valhalla/search/searchUi.jsx
// Search's small parts: the 18+ switch, icons, poster badge, skeleton
// card and type filter pill.
import { useState } from 'react'
import { C, FONT } from '../theme'
import { RADIUS, POSTER_RATIO, EASE, shimmerBg } from './searchModel'

// Small on/off switch in the realm's pill style.
export function AdultToggle({ on, onChange, isCompact }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0,
        minHeight: 44, padding: '0 14px 0 8px', borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: on ? C.primary : C.textMuted,
        background: on ? C.primarySoft : 'rgba(16,11,8,0.7)',
        border: `1px solid ${on ? C.primary + '77' : 'rgba(255,255,255,0.08)'}`,
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{
        position: 'relative', width: 34, height: 20, borderRadius: 999, flexShrink: 0,
        background: on ? `${C.primary}55` : 'rgba(255,255,255,0.08)',
        border: `1px solid ${on ? C.primary : 'rgba(255,255,255,0.14)'}`,
        transition: 'background .2s, border-color .2s',
      }}>
        <span style={{
          position: 'absolute', top: 2, left: 2, width: 14, height: 14, borderRadius: '50%',
          background: on ? C.primary : C.textDim,
          boxShadow: on ? `0 0 8px ${C.primary}` : 'none',
          transform: on ? 'translateX(14px)' : 'none', transition: `transform .25s ${EASE}, background .2s`,
        }} />
      </span>
      Include 18+ titles
    </button>
  )
}

// ── Icons ─────────────────────────────────────────────────────────────────────
export function SearchIcon({ size = 16, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}

export function StarIcon({ size = 10, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  )
}

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
export function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.14em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      display: 'inline-flex', alignItems: 'center', gap: 4,
      ...style,
    }}>{children}</div>
  )
}

// ── Skeleton card ─────────────────────────────────────────────────────────────
export function SkeletonCard() {
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ width: '100%', aspectRatio: POSTER_RATIO, borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', borderRadius: 4, ...shimmerBg }} />
      <div style={{ height: 10, width: '45%', borderRadius: 4, ...shimmerBg }} />
    </div>
  )
}

// ── Filter pill ───────────────────────────────────────────────────────────────
export function FilterPill({ label, count, active, color, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = color || C.primary
  const lit = active || hovered
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}, ${count} result${count !== 1 ? 's' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        fontFamily: FONT.display, fontSize: isCompact ? 10 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: lit ? c : C.textMuted,
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(16,11,8,0.7)',
        border: `1px solid ${active ? c : hovered ? `${c}66` : 'rgba(255,255,255,0.08)'}`,
        boxShadow: active ? `0 0 18px ${c}2e, inset 0 1px 0 rgba(255,255,255,0.06)` : 'none',
        borderRadius: 999,
        padding: isCompact ? '0 8px 0 16px' : '0 7px 0 16px',
        minHeight: isCompact ? 44 : 38,
        cursor: 'pointer',
        opacity: count === 0 && !active ? 0.55 : 1,
        transform: hovered && !active ? 'translateY(-1px)' : 'none',
        transition: `transform .25s ${EASE}, opacity .2s`,
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', background: c,
        opacity: lit ? 1 : 0.45, boxShadow: active ? `0 0 8px ${c}` : 'none',
      }} />
      {label}
      <span style={{
        minWidth: 22, height: 22, padding: '0 6px', boxSizing: 'border-box', borderRadius: 999,
        display: 'inline-grid', placeItems: 'center',
        fontSize: 10, letterSpacing: '0.04em', fontWeight: 700,
        color: active ? C.bg : lit ? c : C.textDim,
        background: active ? c : 'rgba(255,255,255,0.06)',
      }}>
        {count}
      </span>
    </button>
  )
}
