// My List's cover grid: the same entries (after every filter, tag, smart
// list and sort) as poster cards. A card opens the title like a row does,
// or the editor when the entry has no AniList link. The choice between the
// list and the grid is remembered on this device.
import { Link } from 'react-router-dom'
import { C, FONT, STATUS_COLOR } from './theme'
import { clickable } from './a11y'
import { infoTo } from './infoLink'
import { episodeProgress, STATUS_CONFIG } from './entryShared'
import QuickMenu from './QuickMenu'
import { storedAnilistPosterProps, ratingColor, ratingLabel } from '../../utils/display'
import { ImageFallback } from './extrasUi'

function ListIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="1" fill="currentColor" /><circle cx="4" cy="12" r="1" fill="currentColor" /><circle cx="4" cy="18" r="1" fill="currentColor" /></svg>
}
function GridIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
}

export function ListViewSwitch({ view, onChange }) {
  return (
    <div className="alf-x-seg" role="group" aria-label="View" style={{ padding: 3 }}>
      <button type="button" aria-pressed={view === 'list'} onClick={() => onChange('list')} aria-label="List view" title="List view" style={{ padding: '0 12px' }}><ListIcon /></button>
      <button type="button" aria-pressed={view === 'grid'} onClick={() => onChange('grid')} aria-label="Cover grid view" title="Cover grid view" style={{ padding: '0 12px' }}><GridIcon /></button>
    </div>
  )
}

function PencilIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
}

function GridCard({ anime, onEdit }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const cfg = STATUS_CONFIG[anime.status] || { rune: 'ᚨ' }
  const canNavigate = !!anime.anilistId
  const ep = episodeProgress(anime.episodes)
  const rc = anime.rating ? (ratingColor(anime.rating) || C.gold) : C.textDim
  const body = (
    <>
      <div className="alf-x-tile-art" style={{ width: '100%', aspectRatio: '25 / 36', borderColor: `${sc}44` }}>
        {anime.coverImage ? <img {...storedAnilistPosterProps(anime.coverImage, '170px')} alt="" loading="lazy" /> : <ImageFallback />}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 55%, rgba(7,11,22,0.85))' }} />
        <span className="alf-x-badge" style={{ bottom: 8, left: 7, color: sc, border: `1px solid ${sc}77`, display: 'inline-flex', gap: 5, alignItems: 'center' }}>
          <span aria-hidden="true">{cfg.rune}</span>{anime.status}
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
    </>
  )
  const label = [anime.title, anime.status, anime.rating ? `rated ${anime.rating}` : null, ep ? `${ep.current} of ${ep.total ?? 'unknown'} episodes` : null].filter(Boolean).join(', ')
  return (
    <div className="alf-x-mlcard">
      {canNavigate ? (
        <Link to={infoTo(anime.anilistId)} className="alf-x-tile alf-x-mlcard-link" aria-label={label}>{body}</Link>
      ) : (
        <div className="alf-x-tile alf-x-mlcard-link" {...clickable(onEdit, true, { role: 'button' })} aria-label={`Edit ${anime.title}`}>{body}</div>
      )}
      <div className="alf-x-mlcard-actions">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${anime.title}`}
          style={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0, cursor: 'pointer', color: C.gold, background: C.veil, border: `1px solid ${C.borderGold}` }}
        ><PencilIcon /></button>
        <QuickMenu entry={anime} visual={36} />
      </div>
    </div>
  )
}

export function ListGrid({ entries, onEdit, empty }) {
  if (!entries.length) return empty
  return (
    <div className="alf-x-mlgrid alf-section">
      {entries.map(a => <GridCard key={a._id} anime={a} onEdit={() => onEdit(a)} />)}
    </div>
  )
}
