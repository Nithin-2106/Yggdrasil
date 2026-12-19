// client/src/pages/Midgard/browse/BrowseCards.jsx
// A title's poster card, and its loading placeholder
import { useState } from 'react'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import InfoLink from '../InfoLink'
import { itemTitle, itemDate, cardLabel } from '../entryShared'
import { tmdbPosterProps } from '../../../utils/display'
import { useMyList } from '../myListStore'
import { ListStatusChip, QuickMenu } from '../QuickActions'
import { RADIUS, EASE, getDramaType, typeColor, typeLabel } from './browseConfig'

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
export function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.14em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

export function SkeletonCard() {
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ aspectRatio: '2 / 3', borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', background: C.surface, borderRadius: 4, marginTop: 2 }} />
      <div style={{ height: 10, width: '45%', background: C.surface, borderRadius: 4 }} />
    </div>
  )
}

export function DramaCard({ item, kind, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const myList = useMyList()
  const entry  = myList.find(kind, item.id)
  const type   = getDramaType(item) || 'Kdrama'
  const tColor = typeColor(type)
  const title  = itemTitle(item)
  const year   = itemDate(item) ? itemDate(item).split('-')[0] : null
  const rating = item.vote_average   ? item.vote_average.toFixed(1) : null
  const hasRating = rating && parseFloat(rating) > 0

  // The quick menu is the link's sibling (never inside it), over the poster
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
      }}
    >
    <InfoLink
      id={item.id}
      kind={kind}
      aria-label={cardLabel(title, entry)}
      style={{
        minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column',
      }}
    >
      <div style={{ position: 'relative' }}>
        {/* hover glow: a separate layer so only its opacity animates */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .3s ease',
        }} />
        <div style={{
          position: 'relative', aspectRatio: '2 / 3', background: C.surface, borderRadius: RADIUS,
          border: `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          <img
            {...tmdbPosterProps(item.poster_path, '(max-width: 1023px) 31vw, 210px')}
            alt="" loading="lazy" decoding="async"
            style={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
            }}
          />
          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%, transparent 62%, rgba(6,12,16,0.7))' }} />
          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type)}</PosterBadge>
          <ListStatusChip entry={entry} compact={isCompact} style={{ bottom: 8, left: 8, maxWidth: hasRating ? '58%' : 'calc(100% - 16px)' }} />
          {hasRating && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              ★ {rating}
            </PosterBadge>
          )}
          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${tColor}40, transparent 55%)`,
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
          color: hovered ? C.text : C.textMuted, lineHeight: 1.35,
          overflow: 'hidden', overflowWrap: 'anywhere', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, minWidth: 0 }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && item.vote_count > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim, flexShrink: 0 }} />}
          {item.vote_count > 0 && (
            <span style={{
              fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {item.vote_count.toLocaleString()} votes
            </span>
          )}
        </div>
      </div>
    </InfoLink>
    <QuickMenu item={item} kind={kind} disc={isCompact ? 26 : 28} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}
