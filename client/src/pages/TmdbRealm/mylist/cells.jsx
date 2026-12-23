// The small pieces a My List row or card is made of: chips, badges, the
// score and progress displays and the edit button.
import { episodeProgress } from '../entryShared'
import { ratingLabel } from '../../../utils/display'
import RelTime from '../RelTime'
import { PencilIcon, StarIcon, RewatchIcon } from './icons'
import { progressLabel } from '../entryShared'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// Explicit edit control on each row/card. Stops the click (and Enter/Space,
// which the row's key handler would otherwise swallow) from reaching the row.
export function EditButton({ drama, onEdit, size }) {
  const { C } = useRealm()
  return (
    <button
      type="button"
      className="mid-ml-edit"
      aria-label={`Edit ${drama.title}`}
      title="Edit entry"
      onClick={e => { e.stopPropagation(); onEdit(drama) }}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%',
        display: 'grid', placeItems: 'center', padding: 0,
        background: `rgba(${C.rgb.glass},0.7)`, border: `1px solid ${C.borderGold}`,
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
  const { C, STATUS_COLOR } = useRealm()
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

export function FormatBadge({ format, type }) {
  const { C, TYPE_COLOR } = useRealm()
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const fc = TYPE_COLOR[type] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: fc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${fc}55`, background: `${fc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
  )
}

export function CountryPill({ drama }) {
  const { C, TYPE_COLOR } = useRealm()
  const country = useRealm().list.countryOf(drama)
  if (!country) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const tc = TYPE_COLOR[drama.type] || C.textMuted
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: tc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${tc}44`, background: `${tc}10`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>
      <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', background: tc }} />
      {country}
    </span>
  )
}

// Small dark-glass badge that sits on posters (as on the Dashboard).
export function PosterBadge({ color, children, style }) {
  const { C } = useRealm()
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
  const { C } = useRealm()
  const { scoreColor } = useRealm().list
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

// Rewatches show as "N×", and a dash when there are none.
export function RewatchDisplay({ count }) {
  const { C } = useRealm()
  if (!count) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.gold,
    }}>
      <span style={{ opacity: 0.75, display: 'inline-flex' }}><RewatchIcon size={13} /></span>
      {count}×
    </span>
  )
}

export function ProgressDisplay({ drama }) {
  const { C } = useRealm()
  const text = progressLabel(drama)
  if (!text) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  const ep = episodeProgress(drama.episodes)
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 13, fontWeight: 600, color: C.textMuted, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{text}</span>
      {ep.pct != null && (
        <span aria-hidden="true" style={{ width: 72, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${ep.pct}%`, borderRadius: 3, background: `linear-gradient(to right, ${C.aurora}, ${C.primary})` }} />
        </span>
      )}
    </span>
  )
}

// "3 days ago", the full date on hover and for screen readers
export function AddedCell({ date }) {
  const { C } = useRealm()
  if (!date || Number.isNaN(new Date(date).getTime())) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  return (
    <RelTime
      date={date}
      short
      style={{ fontSize: 13, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}
    />
  )
}
