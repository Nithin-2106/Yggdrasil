import { useState } from 'react'
import { tmdbPosterProps, ratingLabel } from '../../../utils/display'
import { SectionHeader, Placeholder, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap, srOnly } from '../../../components/dashboard/dashKit'
import { kindOf } from '../entryShared'
import InfoLink from '../InfoLink'
import RelTime from '../RelTime'
import PendingSyncMark from '../PendingSync'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// ── 7. RECENTLY ADDED (my list) ───────────────────────────────────────────────
function RecentlyAddedCard({ drama, onEdit, isCompact }) {
  const { C, STATUS_COLOR, myRatingColor, typeLabel, typeColor, entryType } = useRealm()
  const [hovered, setHovered] = useState(false)
  const type   = entryType(drama) || 'Drama'
  const tColor = typeColor(type)
  const sc     = STATUS_COLOR[drama.status] || C.textMuted
  const canNav = !!drama.tmdbId
  // No TMDB link: open the editor instead of a dead row
  const activate = onEdit ? () => onEdit(drama) : undefined

  return (
    <InfoLink
      id={canNav ? drama.tmdbId : null}
      kind={kindOf(drama)}
      onActivate={activate}
      aria-label={canNav ? undefined : `Edit ${drama.title}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(${C.rgb.raised},0.6) 40%, transparent)` : `rgba(${C.rgb.panel},0.35)`,
        border: `1px solid ${hovered ? sc + '44' : 'rgba(255,255,255,0.04)'}`,
        cursor: canNav || onEdit ? 'pointer' : 'default',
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
        {drama.coverImage
          ? <img {...tmdbPosterProps(drama.coverImage, isCompact ? '36px' : '44px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Placeholder size={16} />
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', overflow: 'hidden',
          ...(isCompact ? { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.3, overflowWrap: 'anywhere' } : { whiteSpace: 'nowrap', textOverflow: 'ellipsis' }),
        }}>{drama.title}</div>
        <div style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center' }}>
          {/* coloured per drama type (Korean/Chinese/Japanese) */}
          <span style={{ color: tColor, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{typeLabel(type, isCompact)}</span>
          {!isCompact && drama.year && <span>{drama.year}</span>}
          {!isCompact && drama.genres?.[0] && <span>{drama.genres[0]}</span>}
          {drama.pendingSync
            ? <PendingSyncMark compact={isCompact} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} />
            : <RelTime date={drama.createdAt} short={isCompact} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }} />}
        </div>
      </div>

      {/* Rating comes before status, fixed width so ratings line up in a
          straight column regardless of the status label's length */}
      {drama.rating > 0 && (
        <div title={ratingLabel(drama.rating)} style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: myRatingColor(drama.rating),
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${myRatingColor(drama.rating)}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          <span style={srOnly}>My rating </span>
          {drama.rating}
          <span style={{ fontSize: 'max(9px, var(--fs-min))', color: C.textDim, fontWeight: 400 }}>/10</span>
          <span style={srOnly}>, {ratingLabel(drama.rating)}</span>
        </div>
      )}
      <div style={{
        fontSize: 'max(10px, var(--fs-badge))', fontWeight: 600, letterSpacing: '0.1em', color: sc,
        padding: isCompact ? '4px 7px' : '5px 12px', borderRadius: 999,
        border: `1px solid ${sc}44`, background: `${sc}12`,
        minWidth: isCompact ? 62 : 112, textAlign: 'center', boxSizing: 'border-box',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        flexShrink: 0, fontFamily: FONT.display,
      }}>{drama.status}</div>
    </InfoLink>
  )
}

// Receives the list fetched once by Dashboard (no separate GET here).
export default function RecentlyAddedSection({ dramas, onEdit, isCompact }) {
  const { path, words } = useRealm()
  const recent = [...dramas]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} right={<SeeAllLink to={`${path}?page=My+List`} label={words.seeList} />} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(d => <RecentlyAddedCard key={d._id} drama={d} onEdit={onEdit} isCompact={isCompact} />)}
      </div>
    </section>
  )
}
