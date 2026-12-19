// client/src/pages/Valhalla/search/ResultCard.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { detectMangaType, getTitle, getYear, formatScore } from '../../../utils/anilistSearch'
import { anilistPosterProps } from '../../../utils/display'
import { C, FONT } from '../theme'
import { ShieldEmblem, Filigree } from '../ornaments'
import { infoPath, cardCover } from '../links'
import { useListEntry } from '../listIndex'
import { InListChip, QuickMenu } from '../quickActions'
import { RADIUS, POSTER_RATIO, EASE, typeColor } from './searchModel'
import { StarIcon, PosterBadge } from './searchUi'

// ── Result card ───────────────────────────────────────────────────────────────
export default function ResultCard({ item, isCompact, index }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type   = detectMangaType(item)
  const tColor = typeColor(type)
  const cover  = cardCover(item)
  const title  = getTitle(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  const lift = hovered ? 'translateY(-8px)' : 'none'

  // The link and the ⋯ quick menu are siblings, so the menu never opens
  // the Info page
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      style={{
        position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column',
        animation: `val-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        onFocus={on}
        onBlur={off}
        style={{
          color: 'inherit', textDecoration: 'none',
          cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1,
          borderRadius: RADIUS,
          transform: lift,
          transition: `transform .45s ${EASE}`,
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
            {cover ? (
              <img
                {...(item.coverImage?.medium || item.coverImage?.extraLarge
                  ? anilistPosterProps(item.coverImage, '(max-width: 1023px) 30vw, 180px')
                  : { src: cover })}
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
                <ShieldEmblem size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
              </div>
            )}

            {/* soft shade so badges read on bright art */}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,4,3,0.45), transparent 28%, transparent 62%, rgba(7,4,3,0.7))' }} />

            <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
            {entry && <InListChip status={entry.status} isCompact={isCompact} style={{ top: isCompact ? 29 : 33, left: 8 }} />}
            {hasScore && (
              <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
                <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{score}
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
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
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
