// client/src/pages/Midgard/mylist/cells.jsx
// The small pieces a My List row or card is made of: chips, badges, the
// score and progress displays, the edit button and the table header cell.
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from '../theme'
import { episodeProgress } from '../entryShared'
import { ratingLabel } from '../../../utils/display'
import RelTime from '../RelTime'
import { PencilIcon, StarIcon, RewatchIcon, ArrowIcon, SortBothIcon } from './icons'
import { dirLabel, getCountry, progressText, scoreColor } from './listConfig'

// Explicit edit control on each row/card. Stops the click (and Enter/Space,
// which the row's key handler would otherwise swallow) from reaching the row.
export function EditButton({ drama, onEdit, size }) {
  return (
    <button
      type="button"
      className="mid-ml-edit"
      aria-label={`Edit ${drama.title}`}
      title="Edit entry"
      onClick={e => { e.stopPropagation(); onEdit(drama) }}
      onKeyDown={e => e.stopPropagation()}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%',
        display: 'grid', placeItems: 'center', padding: 0,
        background: 'rgba(9,16,21,0.7)', border: `1px solid ${C.borderGold}`,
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

export function FormatBadge({ format, type }) {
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
  const country = getCountry(drama)
  if (country === '—') return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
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

// Midgard shows rewatches as "N×", and a dash when there are none.
export function RewatchDisplay({ count }) {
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
  const text = progressText(drama)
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

// ── Table header cell ─────────────────────────────────────────────────────────
// A sortable column in the sort chain shows its arrow and, when the list
// is sorted by more than one column, its level (1 = primary). aria-sort
// goes on the primary column only.
export function LevelBadge({ n }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%',
      fontSize: 9.5, fontWeight: 700, letterSpacing: 0, color: C.bg, background: C.gold,
    }}>{n}</span>
  )
}

export function HeaderCell({ col, chain, onSort }) {
  const level = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const sortDir = isActive ? chain[level].dir : null
  const multi = chain.length > 1
  const ariaSort = col.sortable
    ? (level === 0 ? (sortDir === 'asc' ? 'ascending' : 'descending') : isActive ? undefined : 'none')
    : undefined
  const buttonLabel = isActive
    ? `${col.label}: ${multi ? `sort level ${level + 1}, ` : ''}${dirLabel(col.key, sortDir)}. Click to reverse.`
    : `Sort by ${col.label}${chain.length && !(chain.length === 1 && chain[0].key === 'createdAt') ? ' as the next level' : ''}`
  const labelStyle = {
    fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.12em', fontWeight: 700, textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  }

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      style={{
        width: col.width, padding: 0, textAlign: col.align,
        borderBottom: `1px solid ${isActive ? C.gold + '66' : C.borderGold}`,
        background: isActive ? `linear-gradient(180deg, transparent, ${C.goldSoft})` : 'transparent',
      }}
    >
      {col.sortable ? (
        <button
          type="button"
          className="mid-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={buttonLabel}
          title={isActive ? `${dirLabel(col.key, sortDir)} (click to reverse)` : 'Click to sort; click another column to sort within it'}
          style={{
            ...labelStyle,
            width: '100%', minHeight: 50, padding: '0 12px',
            display: 'flex', alignItems: 'center', gap: 6,
            justifyContent: col.align === 'center' ? 'center' : 'flex-start',
            color: isActive ? C.gold : C.textMuted,
            background: 'transparent', border: 'none', cursor: 'pointer',
          }}
        >
          {col.label}
          {isActive && multi && <LevelBadge n={level + 1} />}
          <span className={isActive ? undefined : 'mid-ml-th-hint'} style={{ display: 'inline-flex', color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 12px', lineHeight: '50px', color: C.textMuted }}>{col.label}</span>
      )}
    </th>
  )
}

// "3 days ago", the full date on hover and for screen readers
export function AddedCell({ date }) {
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
