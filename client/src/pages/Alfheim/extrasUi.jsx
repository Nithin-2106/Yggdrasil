// Building blocks for Alfheim's rows: poster tiles (always real links, so the
// app-wide hover preview works on them), horizontal rails and skeletons.
import { useIsCompact } from '../../hooks/useMediaQuery'
import { Link } from 'react-router-dom'
import { C, FORMAT_COLOR } from './theme'
import { ElvenStar, Filigree } from './ornaments'
import { infoTo } from './infoLink'
import { InListChip } from './ListChips'
import SharedRail from '../../components/Rail'
import { anilistPosterProps } from '../../utils/display'
import { detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { titleOf, yearOf, scoreOf } from './extrasUtil'
import './extras.css'

export function ChevronIcon({ dir = 1, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

function ImageFallback({ size = 26 }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
      <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

// What a tile's art shows on hover: a glow from below and the corner
// filigree (opacity from extras.css, so it needs no state)
function TileHover({ color }) {
  return (
    <>
      <span className="alf-x-tile-glow" aria-hidden="true" />
      <span className="alf-x-tile-corners" aria-hidden="true"><Filigree color={color} size={13} opacity={0.9} /></span>
    </>
  )
}

/**
 * A title's poster as a link to its Info page. `sub` is a line under the
 * title (defaults to format · year), `badge` sits on the art (top left,
 * defaults to the format), `corner` bottom right (defaults to the score).
 */
export function MediaTile({ media, width, sub, badge, badgeColor, corner }) {
  const fluid = typeof width !== 'number'
  const isCompact = useIsCompact()
  const title = titleOf(media)
  const format = detectAnimeFormat(media)
  const year = yearOf(media)
  const score = scoreOf(media)
  const line = sub !== undefined ? sub : [format, year].filter(Boolean).join(' · ')
  const bottom = corner !== undefined ? corner : (score ? `★ ${score}` : null)
  const tone = FORMAT_COLOR[format] || C.primary
  const top = badge ?? format, topColor = badgeColor || tone
  return (
    <Link to={infoTo(media.id)} className="alf-x-tile alf-x-lift" style={{ width, '--tc': tone }} aria-label={[title, line].filter(Boolean).join(', ')}>
      <div className="alf-x-tile-art" data-rail-art="" style={{ aspectRatio: '2 / 3' }}>
        {media.coverImage ? <img {...anilistPosterProps(media.coverImage, fluid ? '170px' : `${width}px`)} alt="" loading="lazy" /> : <ImageFallback />}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.4), transparent 28%, transparent 65%, rgba(7,11,22,0.7))' }} />
        <span className="alf-x-badge" style={{ top: 7, left: 7, color: topColor, border: `1px solid ${topColor}66` }}>{top}</span>
        <InListChip anilistId={media.id} compact={isCompact} style={{ top: isCompact ? 30 : 33, left: 7 }} />
        {typeof bottom !== 'string' ? bottom : <span className="alf-x-badge" style={{ bottom: 7, right: 7, color: C.gold, border: `1px solid ${C.gold}66` }}>{bottom}</span>}
        <TileHover color={tone} />
      </div>
      <div className="alf-x-tile-title">{title}</div>
      {line && <div className="alf-x-tile-sub">{line}</div>}
    </Link>
  )
}

/** A horizontal strip that scrolls; arrows on devices with a mouse. */
export function Rail({ children, label, bleed, isCompact }) {
  return <SharedRail bleed={bleed} label={label} colors={{ C, glass: '9,14,28' }} style={{ gap: isCompact ? 10 : 16 }}>{children}</SharedRail>
}

export function TileSkeletons({ count, width, isCompact }) {
  return (
    <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden', padding: '10px 2px 14px' }} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ flexShrink: 0, width }}>
          <div className="alf-x-shimmer" style={{ width, aspectRatio: '2 / 3' }} />
          <div className="alf-x-shimmer" style={{ height: 11, width: '80%', marginTop: 9 }} />
        </div>
      ))}
    </div>
  )
}
