// client/src/pages/Alfheim/mylist/cells.jsx
// The small pieces a My List row or card is built from
import { C, FONT, FORMAT_COLOR, STATUS_COLOR } from '../theme'
import { ratingLabel } from '../../../utils/display'
import RelativeDate from '../RelativeDate'
import { scoreColor, progressText } from './listConfig'
import { PencilIcon, RewatchIcon, StarIcon } from './icons'

// Opens the edit modal. Clicks and keys stop here so the row/card behind it
// (which opens the Info page) doesn't also fire.
export function EditButton({ title, onEdit, size = 36, iconSize = 15 }) {
  return (
    <button
      type="button"
      className="alf-ml-edit"
      aria-label={`Edit ${title}`}
      title="Edit entry"
      onClick={(e) => { e.stopPropagation(); onEdit() }}
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center',
        background: 'rgba(10,17,32,0.7)', border: `1px solid ${C.borderGold}`,
        color: C.gold, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <PencilIcon size={iconSize} />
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

export function FormatBadge({ format }) {
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const fc = FORMAT_COLOR[format] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: fc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${fc}55`, background: `${fc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
  )
}

// Small dark-glass badge that sits on posters (as on the Dashboard).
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
  const label  = ratingLabel(rating)
  return (
    <div role="img" title={label} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }} aria-label={`${rating} out of 10, ${label}`}>
      <div style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: 5 }, (_, i) => <StarIcon key={i} size={12} color={color} filled={i < filled} />)}
      </div>
      <span style={{ fontFamily: FONT.display, fontSize: 15, fontWeight: 700, color, textShadow: `0 0 12px ${color}55`, minWidth: 22, textAlign: 'left' }}>
        {rating}
      </span>
    </div>
  )
}

// Rewatches only show once there are any; 0 reads as a dash
export function WatchCountDisplay({ count }) {
  const n = count || 0
  if (!n) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <span aria-label={`Rewatched ${n} time${n === 1 ? '' : 's'}`} style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.primary,
    }}>
      <span style={{ opacity: 0.75, display: 'inline-flex' }}><RewatchIcon size={13} /></span>
      {n}
    </span>
  )
}

export function ProgressBar({ pct, width = '100%' }) {
  return (
    <span aria-hidden="true" style={{ display: 'block', height: 3, width, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
      <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
    </span>
  )
}

export function ProgressCell({ episodes }) {
  const p = progressText(episodes)
  if (!p) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 64 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, whiteSpace: 'nowrap' }}>{p.text}</span>
      {p.pct != null && <ProgressBar pct={p.pct} width={64} />}
    </div>
  )
}

// Small numbered gem: which sort level a column is (1 = sorted first)
export function LevelBadge({ n, inverted = false }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%',
      fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: 0, lineHeight: 1,
      color: inverted ? C.primary : C.bg, background: inverted ? C.bg : C.gold,
    }}>{n}</span>
  )
}

// "3 days ago", the full date on hover and for screen readers
export function AddedCell({ at }) {
  if (!at || Number.isNaN(new Date(at).getTime())) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  return (
    <RelativeDate
      at={at}
      prefix=""
      style={{ fontSize: 13, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.03em' }}
    />
  )
}
