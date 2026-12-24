import { useState } from 'react'
import { tmdbPosterProps, fade } from '../../../utils/display'
import { PosterBadge, Placeholder } from '../../../components/dashboard/DashUI'
import { CARD_W, CARD_H, RADIUS } from '../../../components/dashboard/dashKit'
import { itemTitle, itemDate, cardLabel } from '../entryShared'
import { itemKind } from '../../../utils/tmdbRules'
import InfoLink from '../InfoLink'
import { useMyList } from '../myListStore'
import { ListStatusChip } from '../ListChips'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// ── Drama card (shared by Trending / Recently Released / Explore / Because…) ─
// `kind` 'movie' for films; `because` names the liked title a pick came from.
export default function DramaCard({ item, kind = itemKind(item), because, isCompact }) {
  const { C, Filigree, words, typeLabel, detectType, typeColor, hasOrigin } = useRealm()
  const [hovered, setHovered] = useState(false)
  const myList  = useMyList()
  const entry   = myList.find(kind, item.id)
  const type    = detectType(item)
  const tColor  = typeColor(type)
  const date    = itemDate(item)
  const year    = date ? date.split('-')[0] : null
  const rating  = item.vote_average   ? item.vote_average.toFixed(1)       : null
  const title   = itemTitle(item)
  const country = item.origin_country?.[0]
  const hasRating = rating && parseFloat(rating) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0, width: w, borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
    <InfoLink
      id={item.id}
      kind={kind}
      aria-label={because ? `${cardLabel(title, entry)}, because you liked ${because}` : cardLabel(title, entry)}
      style={{ width: w, cursor: 'pointer', borderRadius: RADIUS }}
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
        {item.poster_path
          ? <img {...tmdbPosterProps(item.poster_path, `${w}px`)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
          : <Placeholder size={isCompact ? 26 : 34} />
        }
        {/* soft shade so badges read on bright art */}
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${C.rgb.shade},0.45), transparent 28%, transparent 62%, rgba(${C.rgb.shade},0.7))` }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: 'max(9px, var(--fs-badge))' }}>{typeLabel(type, isCompact)}</PosterBadge>
        <ListStatusChip entry={entry} compact={isCompact} style={isCompact ? { top: 30, left: 8 } : { bottom: 8, left: 8, maxWidth: hasRating ? '58%' : 'calc(100% - 16px)' }} />
        {hasRating && (
          <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: 'max(10px, var(--fs-badge))', fontWeight: 700 }}>
            ★ {rating}
          </PosterBadge>
        )}
        <div style={{
          position: 'absolute', inset: 0,
          background: `linear-gradient(to top, ${tColor}40, transparent 55%)`,
          ...fade(hovered),
        }} />
        <div style={fade(hovered)}>
          <Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} />
        </div>
      </div>
      <div style={{ marginTop: 10, padding: '0 2px' }}>
        <div style={{
          fontSize: isCompact ? 13 : 13.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', lineHeight: 1.35,
          overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
          {year && <span style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim }}>{year}</span>}
          {year && country && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {country && (
            <span style={{ fontSize: 'max(10px, var(--fs-min))', color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{country}</span>
          )}
          {hasOrigin && kind === 'movie' && (
            <span style={{ fontSize: 'max(9.5px, var(--fs-badge))', color: C.gold, opacity: .85, fontFamily: FONT.display, letterSpacing: 'min(0.14em, var(--ls-max))' }}>{words.film.toUpperCase()}</span>
          )}
        </div>
        {because && (
          <div style={{
            marginTop: 4, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 12.5 : 14, lineHeight: 1.3,
            color: C.textDim, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            overflowWrap: 'anywhere',
          }}>
            because you liked <span style={{ color: C.crystal }}>{because}</span>
          </div>
        )}
      </div>
    </InfoLink>
    </div>
  )
}
