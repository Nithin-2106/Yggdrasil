// client/src/pages/Valhalla/mylist/pieces.jsx
// The small pieces a My List row or card is built from.
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from '../theme'
import { RelTime } from '../ui'
import { myScoreHint } from '../uiShared'
import { progressParts } from './listModel'
import { scoreColor } from './styleBits'
import { PencilIcon, StarIcon, RereadIcon } from './icons'

export function ProgressDisplay({ manga, align = 'center' }) {
  const p = progressParts(manga)
  if (!p) return <span style={{ color: C.textDim, fontFamily: FONT.display, fontSize: 14 }}>—</span>
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: 5 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textMuted, whiteSpace: 'nowrap' }}>
        {p.total && <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary, marginRight: 6 }}>CH</span>}
        <span style={{ color: C.text, fontWeight: 700 }}>{p.cur}</span>
        <span style={{ color: C.textDim }}> / {p.total ?? '?'}</span>
      </span>
      {p.pct != null && (
        <span aria-hidden="true" style={{ width: 72, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${p.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
        </span>
      )}
    </span>
  )
}

// Opens the edit form for one entry. Sits inside a clickable row/card, so
// clicks and key presses must not reach the row (which opens the Info page).
export function EditButton({ title, onEdit, size = 40 }) {
  const stop = e => e.stopPropagation()
  return (
    <button
      type="button"
      className="val-ml-edit"
      aria-label={`Edit ${title}`}
      title="Edit"
      onClick={e => { e.stopPropagation(); onEdit() }}
      onKeyDown={stop}
      onPointerDown={stop}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%',
        display: 'grid', placeItems: 'center', padding: 0,
        background: 'rgba(16,11,8,0.7)', border: `1px solid ${C.borderGold}`,
        color: C.gold, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <PencilIcon size={size >= 44 ? 17 : 15} />
    </button>
  )
}

// ── Small pieces ──────────────────────────────────────────────────────────────
export function StatusChip({ status, small }) {
  const sc = STATUS_COLOR[status] || C.textMuted
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
      fontSize: small ? 9 : 10, fontWeight: 600, letterSpacing: '0.1em', color: sc,
      padding: small ? '3px 9px' : '4px 11px', borderRadius: 999,
      border: `1px solid ${sc}44`, background: `${sc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: sc, boxShadow: `0 0 8px ${sc}` }} />
      {status}
    </span>
  )
}

export function TypeBadge({ type }) {
  if (!type) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const tc = TYPE_COLOR[type] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: tc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${tc}55`, background: `${tc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{type}</span>
  )
}

export function FormatBadge({ format }) {
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: C.textMuted,
      padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.03)',
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
  )
}

// Small dark-glass badge that sits on covers (as on the Dashboard).
export function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '2px 7px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 8, letterSpacing: '0.12em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

// ── Score display ─────────────────────────────────────────────────────────────
export function ScoreDisplay({ rating }) {
  if (!rating) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  const color  = scoreColor(rating)
  const filled = Math.round(rating / 2)
  return (
    <div role="img" title={myScoreHint(rating)} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }} aria-label={myScoreHint(rating)}>
      <div style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: 5 }, (_, i) => <StarIcon key={i} size={12} color={color} filled={i < filled} />)}
      </div>
      <span style={{ fontFamily: FONT.display, fontSize: 15, fontWeight: 700, color, textShadow: `0 0 12px ${color}55`, minWidth: 22, textAlign: 'left' }}>
        {rating}
      </span>
    </div>
  )
}

export function ReadCountDisplay({ count }) {
  const n = count || 0
  // Only real re-reads show a number
  if (n <= 0) return <span style={{ color: C.textDim, fontFamily: FONT.display, fontSize: 14 }}>—</span>
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700,
      color: n > 0 ? C.primary : C.textDim,
    }}>
      {n > 0 && <span style={{ opacity: 0.75, display: 'inline-flex' }}><RereadIcon size={13} /></span>}
      {n}
    </span>
  )
}

// "3 days ago", the full date on hover and for screen readers
export function AddedCell({ at }) {
  const ok = at && !Number.isNaN(new Date(at).getTime())
  if (!ok) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <RelTime date={at} style={{ position: 'relative', whiteSpace: 'nowrap', fontSize: 13, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.03em' }} />
  )
}
