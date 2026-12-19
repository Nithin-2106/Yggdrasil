import { useState } from 'react'
import { Link } from 'react-router-dom'
import { detectMangaType, getTitle, getYear, formatScore } from '../../../utils/anilistSearch'
import { PosterBadge, Placeholder } from '../../../components/dashboard/DashUI'
import { CARD_W, CARD_H, RADIUS } from '../../../components/dashboard/dashKit'
import { C, FONT, TYPE_COLOR } from '../theme'
import { Filigree } from '../ornaments'
import { infoPath, cardCover, apiPosterProps } from '../links'
import { InListChip, QuickMenu } from '../quickActions'
import { useListEntry } from '../listIndex'

// ── Manga card (shared by Trending / Recently Released / Explore) ─────────────
// The link and the ⋯ quick menu are siblings inside one wrapper, so the
// menu never opens the Info page. Titles already in the list wear their
// status chip. `because` adds a "because you liked …" line.
export default function MangaCard({ item, isCompact, because }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type   = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const cover  = cardCover(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const title  = getTitle(item)
  const hasScore = score && parseFloat(score) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full
  const lift = hovered ? 'translateY(-8px)' : 'none'

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start' }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        style={{
          display: 'block', color: 'inherit', textDecoration: 'none',
          width: w, cursor: 'pointer', borderRadius: RADIUS,
          transform: lift,
          transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
        }}
      >
        <div style={{
          width: w, height: h, background: C.surface, borderRadius: RADIUS,
          border: `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden', position: 'relative',
          boxShadow: hovered
            ? `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`
            : '0 8px 22px rgba(0,0,0,0.45)',
          transition: 'border-color .3s ease, box-shadow .3s ease',
        }}>
          {cover
            ? <img {...apiPosterProps(item, `${w}px`)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
            : <Placeholder size={isCompact ? 26 : 34} />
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
        <div style={{ marginTop: 10, padding: '0 2px' }}>
          <div style={{
            fontSize: isCompact ? 12 : 13.5, fontWeight: 600,
            color: hovered ? C.text : C.textMuted,
            transition: 'color .25s', lineHeight: 1.35,
            overflow: 'hidden', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>{title}</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
            {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>{item.chapters} ch</span>
            )}
          </div>
          {because && (
            <div style={{
              marginTop: 5, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 12 : 13,
              color: C.textDim, lineHeight: 1.3,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              overflowWrap: 'anywhere',
            }}>
              because you liked <span style={{ color: C.gold }}>{because}</span>
            </div>
          )}
        </div>
      </Link>
      <QuickMenu
        entry={entry} media={item} title={title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: 'transform .45s cubic-bezier(.16,1,.3,1)' }}
      />
    </div>
  )
}
