// client/src/pages/Valhalla/mylist/MangaCards.jsx
// The phone list card and the cover-grid card.
import { memo } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from '../theme'
import CoverImg from '../CoverImg'
import { Filigree } from '../ornaments'
import { infoPath } from '../links'
import { RelTime, PendingSyncMark } from '../ui'
import { myScoreHint } from '../uiShared'
import { TagLine } from '../../../components/Tags'
import { BehindChip } from '../quickActions'
import { progressParts, formatDate } from './listModel'
import { FEATURE_VARS, scoreColor, placeholder } from './styleBits'
import { StarIcon, RereadIcon, CalendarIcon } from './icons'
import { EditButton, StatusChip, PosterBadge } from './pieces'

// ── Mobile card ───────────────────────────────────────────────────────────────
export const MobileMangaCard = memo(function MobileMangaCard({ manga, onEdit, behind, onTag }) {
  const sc = STATUS_COLOR[manga.status] || C.textMuted
  const tc = TYPE_COLOR[manga.type] || C.primary
  const canNavigate = !!manga.anilistId
  const reads = manga.rereadCount || 0
  const rc = manga.rating ? scoreColor(manga.rating) : C.textDim
  const prog = progressParts(manga)

  // With an Info page: a real link laid over the card, and the Edit button
  // above it as a sibling (never a button inside a link). Without one, the
  // card is not itself a button (it holds one): a tap anywhere opens the
  // edit form, and the Edit button is the control for keyboard and screen
  // readers.
  return (
    <div
      className="val-ml-card"
      {...(canNavigate ? {} : { onClick: e => { if (!e.target.closest('a, button')) onEdit(manga) } })}
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 12, padding: '10px 12px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(38,26,19,0.62) 38%, rgba(26,18,14,0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
      {canNavigate && (
        <Link
          to={infoPath(manga.anilistId)}
          className="val-ml-card-link"
          aria-label={manga.title}
          style={{ position: 'absolute', inset: 0, zIndex: 1, borderRadius: 14, WebkitTapHighlightColor: 'transparent' }}
        />
      )}

      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {manga.coverImage
          ? <CoverImg src={manga.coverImage} sizes="72px" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {manga.type && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.5), transparent 35%)' }} />
            <PosterBadge color={tc} style={{ top: 5, left: 5 }}>{manga.type}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{manga.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {manga.rating ? (
            <span title={myScoreHint(manga.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} /><span aria-hidden="true">{manga.rating}</span><span className="val-sr">My score: {myScoreHint(manga.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {manga.format && <span style={{ fontSize: 11, color: C.textMuted, letterSpacing: '0.06em' }}>{manga.format}</span>}
          {manga.year && <span style={{ fontSize: 11, color: C.textDim }}>{manga.year}</span>}
          {reads > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.primary }}>
              <RereadIcon size={12} />{reads}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT.display, minWidth: 0 }}>
          <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary }}>CH</span>
          <span style={{ fontSize: 12, color: prog ? C.text : C.textDim, fontWeight: 700, whiteSpace: 'nowrap' }}>
            {prog ? <>{prog.cur}<span style={{ color: C.textDim, fontWeight: 400 }}> / {prog.total ?? '?'}</span></> : '—'}
          </span>
          {prog?.pct != null && (
            <span aria-hidden="true" style={{ flex: '0 1 64px', minWidth: 24, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: `${prog.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
            </span>
          )}
        </div>
        {behind != null && <BehindChip behind={behind} small />}

        {manga.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(manga.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 12.5, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
            Edit only — no AniList link
          </span>
        )}

        {manga.customTags?.length > 0 && (
          <span style={{ ...FEATURE_VARS, position: 'relative', zIndex: 2, display: 'flex', minWidth: 0 }}>
            <TagLine tags={manga.customTags} max={3} onTagClick={onTag} />
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          <StatusChip status={manga.status} small />
          {manga.pendingSync
            ? <PendingSyncMark entry={manga} small />
            : <RelTime date={manga.createdAt} prefix="Added " style={{ fontSize: 11.5, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }} />}
        </div>
      </div>

      <div style={{ alignSelf: 'center', flexShrink: 0, position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <EditButton title={manga.title} onEdit={() => onEdit(manga)} size={44} />
      </div>
    </div>
  )
})

export const GridCard = memo(function GridCard({ manga, onEdit, onTag, behind, isCompact }) {
  const sc = STATUS_COLOR[manga.status] || C.textMuted
  const tc = TYPE_COLOR[manga.type] || C.primary
  const canNavigate = !!manga.anilistId
  const prog = progressParts(manga)
  const rc = manga.rating ? scoreColor(manga.rating) : C.textDim
  // Like a row: with an Info page the card is a link (cover + title);
  // without one a click opens the edit form, and Edit is the control.
  return (
    <div
      className="val-x-lcard"
      {...(canNavigate ? {} : { onClick: e => { if (!e.target.closest('a, button')) onEdit(manga) } })}
      style={{ '--sc': sc }}
    >
      <div className="val-x-poster" style={{ aspectRatio: '2 / 3' }}>
        {manga.coverImage
          ? <CoverImg src={manga.coverImage} sizes={isCompact ? '45vw' : '180px'} alt="" loading="lazy" />
          : placeholder(28)}
        <span className="val-x-shade" aria-hidden="true" />
        {/* Hover, as on the Dashboard cards: a status-coloured glow from below and the filigree corners */}
        <span className="val-mlg-tint" aria-hidden="true" style={{ background: `linear-gradient(to top, ${sc}40, transparent 55%)` }} />
        <span className="val-mlg-corners" aria-hidden="true"><Filigree color={sc} size={isCompact ? 10 : 13} opacity={0.9} /></span>
        {manga.type && <PosterBadge color={tc} style={{ top: 8, left: 8 }}>{manga.type}</PosterBadge>}
        {manga.rating ? (
          <span title={myScoreHint(manga.rating)} style={{ position: 'absolute', bottom: 8, right: 8, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${rc}66`, color: rc, fontFamily: FONT.display, fontSize: 11, fontWeight: 700 }}>
            <StarIcon size={10} color={rc} /><span aria-hidden="true">{manga.rating}</span><span className="val-sr">My score: {myScoreHint(manga.rating)}</span>
          </span>
        ) : null}
        <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, background: 'rgba(255,255,255,0.08)' }}>
          {prog?.pct != null && <span style={{ display: 'block', height: '100%', width: `${prog.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />}
        </span>
      </div>
      <div style={{ marginTop: 9, padding: '0 2px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        {canNavigate ? (
          <Link to={infoPath(manga.anilistId)} className="val-x-lcard-link val-x-card-title" style={{ fontSize: isCompact ? 13 : 14, textDecoration: 'none' }}>
            {manga.title}
          </Link>
        ) : (
          <span className="val-x-card-title" style={{ fontSize: isCompact ? 13 : 14 }}>{manga.title}</span>
        )}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontFamily: FONT.display, fontSize: 11, color: C.textMuted }}>
          <span style={{ color: C.primary, fontSize: 9.5, letterSpacing: '0.16em' }}>CH</span>
          {prog ? <span><span style={{ color: C.text, fontWeight: 700 }}>{prog.cur}</span><span style={{ color: C.textDim }}> / {prog.total ?? '?'}</span></span> : <span style={{ color: C.textDim }}>—</span>}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
          <StatusChip status={manga.status} small />
          {behind != null && <BehindChip behind={behind} small />}
          <PendingSyncMark entry={manga} small />
        </span>
        {!canNavigate && (
          <span style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>Edit only — no AniList link</span>
        )}
        {manga.customTags?.length > 0 && (
          <span style={{ ...FEATURE_VARS, display: 'flex', minWidth: 0, position: 'relative', zIndex: 2 }}>
            <TagLine tags={manga.customTags} max={2} onTagClick={onTag} />
          </span>
        )}
      </div>
      <span style={{ position: 'absolute', top: 6, right: 6, zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <EditButton title={manga.title} onEdit={() => onEdit(manga)} size={isCompact ? 44 : 36} />
      </span>
    </div>
  )
})
