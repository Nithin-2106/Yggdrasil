import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SectionHeader, Placeholder, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { C, FONT, TYPE_COLOR, STATUS_COLOR } from '../theme'
import { infoPath } from '../links'
import { RelTime, PendingSyncMark } from '../ui'
import { myScoreColor, myScoreHint } from '../uiShared'
import CoverImg from '../CoverImg'

// ── 7. RECENTLY ADDED ─────────────────────────────────────────────────────────
function RecentlyAddedCard({ manga, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = manga.type || 'Manga'
  const tColor = TYPE_COLOR[type] || C.primary
  const sc     = STATUS_COLOR[manga.status] || C.textMuted
  const canNav = !!manga.anilistId

  const Shell = canNav ? Link : 'div'
  return (
    <Shell
      {...(canNav ? { to: infoPath(manga.anilistId), className: 'val-card' } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        color: 'inherit', textDecoration: 'none',
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(38,26,19,0.6) 40%, transparent)` : 'rgba(26,18,14,0.35)',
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
        {manga.coverImage
          ? <CoverImg src={manga.coverImage} size="medium" sizes={isCompact ? '36px' : '44px'} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Placeholder size={16} />
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', overflow: 'hidden',
          ...(isCompact ? { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.3, overflowWrap: 'anywhere' } : { whiteSpace: 'nowrap', textOverflow: 'ellipsis' }),
        }}>{manga.title}</div>
        <div style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <span style={{ color: tColor, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{type}</span>
          {!isCompact && manga.year && !isCompact && <span>{manga.year}</span>}
          {!isCompact && manga.genres?.[0] && <span>{manga.genres[0]}</span>}
          {manga.pendingSync
            ? <PendingSyncMark entry={manga} small style={{ letterSpacing: 0 }} />
            : <RelTime date={manga.createdAt} prefix="Added " style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 12.5, letterSpacing: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} />}
        </div>
      </div>

      {manga.rating > 0 && (
        <div title={myScoreHint(manga.rating)} style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: myScoreColor(manga.rating),
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${myScoreColor(manga.rating)}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          <span aria-hidden="true">{manga.rating}<span style={{ fontSize: 'max(9px, var(--fs-min))', color: C.textDim, fontWeight: 400 }}>/10</span></span>
          <span className="val-sr">My rating: {myScoreHint(manga.rating)}</span>
        </div>
      )}
      <div style={{
        fontSize: 'max(10px, var(--fs-badge))', fontWeight: 600, letterSpacing: '0.1em', color: sc,
        padding: isCompact ? '4px 7px' : '5px 12px', borderRadius: 999,
        border: `1px solid ${sc}44`, background: `${sc}12`,
        minWidth: isCompact ? 62 : 112, textAlign: 'center', boxSizing: 'border-box',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        flexShrink: 0, fontFamily: FONT.display,
      }}>{manga.status}</div>
    </Shell>
  )
}

export default function RecentlyAddedSection({ manga, isCompact }) {
  // Slice recent 10 from already-fetched manga — no second API call needed
  const recent = [...manga]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} right={<SeeAllLink to="/valhalla?page=My+List" label="See all: your manga list" />} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(m => <RecentlyAddedCard key={m._id} manga={m} isCompact={isCompact} />)}
      </div>
    </section>
  )
}
