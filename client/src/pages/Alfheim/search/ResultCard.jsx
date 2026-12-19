// client/src/pages/Alfheim/search/ResultCard.jsx
// A search result, and its loading skeleton
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  detectAnimeFormat, getTitle, getYear, getCardCover, formatScore,
} from '../../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../../utils/display'
import { C, FONT } from '../theme'
import { ElvenStar, Filigree } from '../ornaments'
import { infoTo, linkReset } from '../infoLink'
import QuickMenu, { InListChip } from '../QuickMenu'
import { useListStatus } from '../listStore'
import { RADIUS, POSTER_RATIO, EASE, formatColor } from './searchUtil'
import { shimmerBg } from './styles'

function StarIcon({ size = 10, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  )
}

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
function PosterBadge({ color, children, style }) {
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

// ── Result card ───────────────────────────────────────────────────────────────
export function ResultCard({ item, isCompact, index }) {
  const [hovered, setHovered] = useState(false)
  const format = detectAnimeFormat(item)
  const fColor = formatColor(format)
  const cover  = getCardCover(item)
  const title  = getTitle(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0

  const inList = useListStatus(item.id)

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  // The ⋯ menu is the link's sibling, so using it never opens the title
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0,
        borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
        animation: `alf-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
    <Link
      to={infoTo(item.id)}
      aria-label={inList ? `${title}, in your list: ${inList}` : title}
      onFocus={on}
      onBlur={off}
      style={{
        ...linkReset,
        cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1,
        borderRadius: RADIUS,
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: POSTER_RATIO }}>
        {/* deep hover shadow, faded in by opacity alone */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${fColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .35s ease',
        }} />
        <div style={{
          position: 'absolute', inset: 0, background: C.surface, borderRadius: RADIUS,
          border: '1px solid rgba(255,255,255,0.06)',
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {cover ? (
            <img
              {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 140px' : '(max-width: 1100px) 22vw, 200px')}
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
              <ElvenStar size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
            </div>
          )}

          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 28%, transparent 62%, rgba(7,11,22,0.7))' }} />

          <PosterBadge color={fColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{format}</PosterBadge>
          <InListChip anilistId={item.id} compact={isCompact} style={{ top: isCompact ? 30 : 33, left: 8 }} />
          {hasScore && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{score}
            </PosterBadge>
          )}

          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${fColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          {/* coloured rim, faded in rather than transitioning border-color */}
          <div aria-hidden="true" style={{
            position: 'absolute', inset: 0, borderRadius: RADIUS,
            border: `1px solid ${fColor}aa`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
            <Filigree color={fColor} size={isCompact ? 10 : 13} opacity={0.9} />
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
          {year && item.episodes > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.episodes > 0 && (
            <span style={{ fontSize: 10, color: fColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
              {item.episodes} {item.episodes === 1 ? 'ep' : 'eps'}
            </span>
          )}
        </div>
      </div>
    </Link>
    <QuickMenu media={item} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}
