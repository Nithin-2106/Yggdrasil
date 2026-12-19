// client/src/pages/Midgard/search/SearchCards.jsx
// Result cards, their loading placeholders and the origin filter pills
import { useState } from 'react'
import { C, FONT } from '../theme'
import { SerpentEmblem, Filigree } from '../ornaments'
import InfoLink from '../InfoLink'
import { itemTitle, itemDate, cardLabel } from '../entryShared'
import { useMyList } from '../myListStore'
import { ListStatusChip, QuickMenu } from '../QuickActions'
import { tmdbPosterProps } from '../../../utils/display'
import { RADIUS, POSTER_RATIO, EASE, detectType, typeLabel } from './searchShared'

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

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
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
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(9,16,21,0.7)',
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

// ── Result card ───────────────────────────────────────────────────────────────
export function ResultCard({ item, kind, isCompact, index }) {
  const [hovered, setHovered] = useState(false)
  const myList = useMyList()
  const entry = myList.find(kind, item.id)
  const type = detectType(item)
  const tColor = type.color
  const title = itemTitle(item)
  const year = itemDate(item) ? itemDate(item).split('-')[0] : null
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null
  const hasRating = rating && parseFloat(rating) > 0
  const country = item.origin_country?.length > 0 ? item.origin_country[0] : null

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  // The quick menu is the link's sibling (never inside it), over the poster
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      onFocus={on}
      onBlur={off}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
        animation: `mid-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
    <InfoLink
      id={item.id}
      kind={kind}
      aria-label={cardLabel(title, entry)}
      style={{
        cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0,
        borderRadius: RADIUS,
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: POSTER_RATIO }}>
        {/* deep hover shadow, faded in by opacity alone */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .35s ease',
        }} />
        <div style={{
          position: 'absolute', inset: 0, background: C.surface, borderRadius: RADIUS,
          border: '1px solid rgba(255,255,255,0.06)',
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {item.poster_path ? (
            <img
              {...tmdbPosterProps(item.poster_path, '(max-width: 1023px) 31vw, 200px')}
              alt="" loading="lazy" decoding="async"
              style={{
                width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                transform: hovered ? 'scale(1.06)' : 'none',
                transition: `transform .6s ${EASE}`,
              }}
            />
          ) : (
            <div style={{
              width: '100%', height: '100%', display: 'grid', placeItems: 'center',
              background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
            }}>
              <SerpentEmblem size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
            </div>
          )}

          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(3,7,10,0.45), transparent 28%, transparent 62%, rgba(3,7,10,0.7))' }} />

          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type.label)}</PosterBadge>
          <ListStatusChip entry={entry} compact={isCompact} style={{ bottom: 8, left: 8, maxWidth: hasRating ? '58%' : 'calc(100% - 16px)' }} />
          {hasRating && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{rating}
            </PosterBadge>
          )}

          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${tColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          {/* coloured rim, faded in rather than transitioning border-color */}
          <div aria-hidden="true" style={{
            position: 'absolute', inset: 0, borderRadius: RADIUS,
            border: `1px solid ${tColor}aa`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
            <Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 10, padding: '0 2px' }}>
        <div style={{
          fontSize: isCompact ? 12 : 13.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          lineHeight: 1.35,
          overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          overflowWrap: 'anywhere',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, flexWrap: 'wrap' }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && country && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {country && (
            <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
              {country}
            </span>
          )}
          {kind === 'movie' && (
            <span style={{ fontSize: 9.5, color: C.gold, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.14em' }}>FILM</span>
          )}
        </div>
      </div>
    </InfoLink>
    <QuickMenu item={item} kind={kind} disc={isCompact ? 26 : 28} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}
