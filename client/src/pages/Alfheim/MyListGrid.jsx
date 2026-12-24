// My List's cover grid: the same entries (after every filter, tag, smart
// list and sort) as poster cards. A card opens the title like a row does,
// or the editor when the entry has no AniList link; its tags sit below it
// and filter the list. The choice between the list and the grid is
// remembered on this device (the switch itself is in the shared My List
// toolbar).
import { memo } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, STATUS_COLOR } from './theme'
import { clickable } from './a11y'
import { infoTo } from './infoLink'
import { episodeProgress, STATUS_CONFIG } from './entryShared'
import { storedAnilistPosterProps, ratingColor, ratingLabel } from '../../utils/display'
import { ImageFallback } from './extrasUi'
import { SyncMarker } from './SyncMarker'
import { TagLine } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'
import { Filigree } from './ornaments'

function PencilIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
}

const GridCard = memo(function GridCard({ anime, onEdit, onTag, isCompact }) {
  const edit = () => onEdit(anime)
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const cfg = STATUS_CONFIG[anime.status] || { rune: 'ᚨ' }
  const canNavigate = !!anime.anilistId
  const ep = episodeProgress(anime.episodes)
  const rc = anime.rating ? (ratingColor(anime.rating) || C.gold) : C.textDim
  const body = (
    <>
      <div className="alf-x-tile-art alf-mlg-art" style={{ width: '100%', aspectRatio: '25 / 36', borderColor: `${sc}44`, '--alf-mlg': sc }}>
        {anime.coverImage ? <img {...storedAnilistPosterProps(anime.coverImage, '170px')} alt="" loading="lazy" /> : <ImageFallback />}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 55%, rgba(7,11,22,0.85))' }} />
        {/* Hover, as on the Dashboard cards: a status-coloured glow from below and the filigree corners */}
        <div className="alf-mlg-tint" aria-hidden="true" style={{ background: `linear-gradient(to top, ${sc}40, transparent 55%)` }} />
        <div className="alf-mlg-corners" aria-hidden="true"><Filigree color={sc} size={isCompact ? 10 : 13} opacity={0.9} /></div>
        {/* On phones the status is its rune alone, so it never runs into the score */}
        <span className="alf-x-badge" title={anime.status} style={{ bottom: 8, left: 7, color: sc, border: `1px solid ${sc}77`, display: 'inline-flex', gap: 5, alignItems: 'center', maxWidth: anime.rating ? '58%' : undefined }}>
          <span aria-hidden="true">{cfg.rune}</span>{isCompact ? '' : anime.status}
        </span>
        {anime.rating ? (
          <span className="alf-x-badge" title={ratingLabel(anime.rating)} style={{ bottom: 8, right: 7, color: rc, border: `1px solid ${rc}77` }}>★ {anime.rating}</span>
        ) : null}
      </div>
      <div className="alf-x-tile-title" style={{ color: C.text }}>{anime.title}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontFamily: FONT.display }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: ep ? C.textMuted : C.textDim, whiteSpace: 'nowrap' }}>
          {ep ? `${ep.current} / ${ep.total ?? '?'}` : '—'}
        </span>
        {ep?.pct != null && (
          <span aria-hidden="true" style={{ flex: 1, height: 3, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${ep.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
          </span>
        )}
      </div>
      {!canNavigate && <div style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', marginTop: 4 }}>Edit only — no AniList link</div>}
      {anime.pendingSync && <div style={{ marginTop: 6 }}><SyncMarker entry={anime} compact /></div>}
    </>
  )
  const label = [anime.title, anime.status, anime.rating ? `rated ${anime.rating}` : null, ep ? `${ep.current} of ${ep.total ?? 'unknown'} episodes` : null].filter(Boolean).join(', ')
  return (
    <div className="alf-x-mlcard">
      {canNavigate ? (
        <Link to={infoTo(anime.anilistId)} className="alf-x-tile alf-x-mlcard-link" aria-label={label}>{body}</Link>
      ) : (
        <div className="alf-x-tile alf-x-mlcard-link" {...clickable(edit, true, { role: 'button' })} aria-label={`Edit ${anime.title}`}>{body}</div>
      )}
      {/* Beside the card's link, not inside it, so a tag filters instead of opening the title */}
      {anime.customTags?.length > 0 && (
        <div style={{ ...themeVars(C), marginTop: 6, minWidth: 0 }}>
          <TagLine tags={anime.customTags} max={2} onTagClick={onTag} />
        </div>
      )}
      <div className="alf-x-mlcard-actions">
        <button
          type="button"
          onClick={edit}
          aria-label={`Edit ${anime.title}`}
          style={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0, cursor: 'pointer', color: C.gold, background: C.veil, border: `1px solid ${C.borderGold}` }}
        ><PencilIcon /></button>
      </div>
    </div>
  )
})

export function ListGrid({ entries, onEdit, onTag, isCompact, empty }) {
  if (!entries.length) return empty
  return (
    <div className="alf-x-mlgrid alf-section">
      {entries.map(a => <GridCard key={a._id} anime={a} onEdit={onEdit} onTag={onTag} isCompact={isCompact} />)}
    </div>
  )
}
