import { useState } from 'react'
import { Link } from 'react-router-dom'
import { storedAnilistPosterProps, ratingColor, ratingLabel } from '../../../utils/display'
import { SectionHeader, Placeholder, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap, srOnly } from '../../../components/dashboard/dashKit'
import { C, FONT, STATUS_COLOR } from '../theme'
import { infoTo, linkReset } from '../infoLink'
import RelativeDate from '../RelativeDate'
import { SyncMarker } from '../SyncMarker'

// ── 7. RECENTLY ADDED ─────────────────────────────────────────────────────────
function RecentlyAddedCard({ anime, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const sc     = STATUS_COLOR[anime.status] || C.textMuted
  const canNav = !!anime.anilistId
  // A real link when the entry is tied to AniList; otherwise a plain row
  const Wrap   = canNav ? Link : 'div'

  return (
    <Wrap
      {...(canNav ? { to: infoTo(anime.anilistId) } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...linkReset,
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(21,32,57,0.6) 40%, transparent)` : 'rgba(14,21,38,0.35)',
        border: `1px solid ${hovered ? sc + '44' : 'rgba(255,255,255,0.04)'}`,
        cursor: canNav ? 'pointer' : 'default',
        transition: 'all .25s ease', position: 'relative', overflow: 'hidden', minWidth: 0,
      }}
    >
      {/* status gem on the left edge */}
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '20%', bottom: '20%', width: 2, borderRadius: 2, background: sc, opacity: hovered ? 1 : .5, boxShadow: hovered ? `0 0 10px ${sc}` : 'none', transition: 'all .25s' }} />
      <div style={{
        width: isCompact ? 36 : 44, height: isCompact ? 52 : 62,
        flexShrink: 0, background: C.surface, borderRadius: 6,
        border: `1px solid ${hovered ? sc + '66' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', transition: 'border-color .25s',
      }}>
        {anime.coverImage
          ? <img {...storedAnilistPosterProps(anime.coverImage, isCompact ? '36px' : '44px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Placeholder size={16} />
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', overflow: 'hidden',
          ...(isCompact ? { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.3, overflowWrap: 'anywhere' } : { whiteSpace: 'nowrap', textOverflow: 'ellipsis' }),
        }}>{anime.title}</div>
        <div style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {anime.format && <span style={{ color: C.primary, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{anime.format}</span>}
          {!isCompact && anime.year && <span>{anime.year}</span>}
          {!isCompact && anime.genres?.[0] && <span>{anime.genres[0]}</span>}
          {anime.pendingSync
            ? <SyncMarker entry={anime} compact={isCompact} />
            : <RelativeDate at={anime.createdAt} prefix="" style={{ color: C.textDim, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }} />}
        </div>
      </div>

      {anime.rating > 0 && (
        <div title={ratingLabel(anime.rating)} style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: ratingColor(anime.rating),
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${ratingColor(anime.rating)}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          {anime.rating}
          <span style={{ fontSize: 'max(9px, var(--fs-min))', color: C.textDim, fontWeight: 400 }}>/10</span>
          <span style={srOnly}>, {ratingLabel(anime.rating)}</span>
        </div>
      )}
      <div style={{
        fontSize: 'max(10px, var(--fs-badge))', fontWeight: 600, letterSpacing: '0.1em', color: sc,
        padding: isCompact ? '4px 7px' : '5px 12px', borderRadius: 999,
        border: `1px solid ${sc}44`, background: `${sc}12`,
        minWidth: isCompact ? 62 : 112, textAlign: 'center', boxSizing: 'border-box',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        flexShrink: 0, fontFamily: FONT.display,
      }}>{anime.status}</div>
    </Wrap>
  )
}

export default function RecentlyAddedSection({ anime, isCompact }) {
  const recent = [...anime]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} right={<SeeAllLink to="/alfheim?page=My+List" label="See all: your anime list" />} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(a => <RecentlyAddedCard key={a._id} anime={a} isCompact={isCompact} />)}
      </div>
    </section>
  )
}
