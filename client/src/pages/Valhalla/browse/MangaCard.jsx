// client/src/pages/Valhalla/browse/MangaCard.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { detectMangaType as detectType } from '../../../utils/anilistSearch'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import { infoPath, apiPosterProps } from '../links'
import { useListEntry } from '../listIndex'
import { InListChip, QuickMenu } from '../quickActions'
import { RADIUS, typeColor, getTitle, getCover, formatScore } from './browseQuery'
import { EASE, placeholder, shimmerBg } from './styleBits'

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
function PosterBadge({ color, children, style }) {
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

export function SkeletonCard() {
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ aspectRatio: '2 / 3', borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', background: C.surface, borderRadius: 4, marginTop: 2 }} />
      <div style={{ height: 10, width: '45%', background: C.surface, borderRadius: 4 }} />
    </div>
  )
}

export default function MangaCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type     = detectType(item)
  const tColor   = typeColor(item)
  const title    = getTitle(item)
  const cover    = getCover(item)
  const score    = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0
  const year     = item.startDate?.year || null

  const lift = hovered ? 'translateY(-8px)' : 'none'

  // The link and the ⋯ quick menu are siblings, so the menu never opens
  // the Info page
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        style={{
          color: 'inherit', textDecoration: 'none',
          minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
          display: 'flex', flexDirection: 'column', flex: 1,
          transform: lift,
          transition: `transform .45s ${EASE}`,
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
            {cover
              ? <img {...apiPosterProps(item, '(max-width: 1023px) 30vw, 200px')} alt="" loading="lazy" style={{
                  width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                  transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
                }} />
              : placeholder(isCompact ? 26 : 34)
            }
            {/* soft shade so badges read on bright art */}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 28%, transparent 62%, rgba(12,8,6,0.7))' }} />
            <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
            {entry && <InListChip status={entry.status} isCompact={isCompact} style={{ top: isCompact ? 29 : 33, left: 8 }} />}
            {hasScore && (
              <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
                ★ {score}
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
            {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
                {item.chapters} ch
              </span>
            )}
          </div>
        </div>
      </Link>
      <QuickMenu
        entry={entry} media={item} title={title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: `transform .45s ${EASE}` }}
      />
    </div>
  )
}
