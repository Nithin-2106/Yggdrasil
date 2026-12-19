// My List as a cover grid (the other layout beside the table): poster, title,
// origin and format, status, season/episode progress and score. A card opens
// the title's Info page, like a table row; an entry with no TMDB link opens
// the editor instead. The ⋯ quick menu and Edit sit beside the link.
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from './theme'
import { SerpentEmblem } from './ornaments'
import InfoLink from './InfoLink'
import { STATUS_CONFIG, episodeProgress, kindOf, progressLabel, myRatingColor, typeLabel } from './entryShared'
import { tmdbPosterProps, ratingLabel } from '../../utils/display'
import { QuickMenu } from './QuickActions'
import PendingSyncMark from './PendingSync'
import { TagLine } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'
import { segGroup, segStyle } from './midStyles'

export function ListViewToggle({ view, onChange, isCompact }) {
  const opts = [
    {
      key: 'table', label: isCompact ? 'List' : 'Table',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>,
    },
    {
      key: 'grid', label: 'Covers',
      icon: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="10" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="10" rx="1.5" /><rect x="3" y="15.5" width="7.5" height="5.5" rx="1.5" /><rect x="13.5" y="15.5" width="7.5" height="5.5" rx="1.5" /></svg>,
    },
  ]
  return (
    <div role="group" aria-label="Layout" style={segGroup}>
      {opts.map(o => (
        <button key={o.key} type="button" className="mid-tap" aria-pressed={view === o.key} onClick={() => onChange(o.key)} style={{ ...segStyle(view === o.key), minHeight: isCompact ? 44 : 34, padding: '0 12px' }}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  )
}

export default function ListGrid({ entries, onEdit, onTag, isCompact }) {
  return (
    <ul style={{
      listStyle: 'none', margin: 0, padding: 0, marginTop: isCompact ? 14 : 20,
      display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`,
      gap: isCompact ? '18px 10px' : '26px 18px',
    }}>
      {entries.map(d => <GridCard key={d._id} drama={d} onEdit={onEdit} onTag={onTag} isCompact={isCompact} />)}
    </ul>
  )
}

function GridCard({ drama, onEdit, onTag, isCompact }) {
  const sc = STATUS_COLOR[drama.status] || C.textMuted
  const tc = TYPE_COLOR[drama.type] || C.primary
  const cfg = STATUS_CONFIG[drama.status]
  const canNavigate = !!drama.tmdbId
  const prog = progressLabel(drama)
  const ep = episodeProgress(drama.episodes)
  const rc = drama.rating ? myRatingColor(drama.rating) : C.textDim
  const meta = [drama.type ? typeLabel(drama.type) : null, drama.format, drama.year].filter(Boolean).join(' · ')
  return (
    <li className="mid-pcard" style={{ position: 'relative', minWidth: 0, '--pc': sc }}>
      <InfoLink
        id={canNavigate ? drama.tmdbId : null}
        kind={kindOf(drama)}
        onActivate={() => onEdit(drama)}
        aria-label={`${canNavigate ? '' : 'Edit '}${drama.title}, ${drama.status}${prog ? `, ${prog}` : ''}${drama.rating ? `, rated ${drama.rating}` : ''}`}
        style={{ display: 'flex', flexDirection: 'column', minWidth: 0, borderRadius: 12, cursor: 'pointer' }}
      >
        <div className="mid-pcard-art" style={{
          position: 'relative', aspectRatio: '2 / 3', borderRadius: 12, overflow: 'hidden', background: C.surface,
          border: '1px solid rgba(255,255,255,0.07)', boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {drama.coverImage
            ? <img {...tmdbPosterProps(drama.coverImage, isCompact ? '48vw' : '200px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><SerpentEmblem size={30} color={C.textDim} strokeWidth={1.2} /></div>}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.5), transparent 30%, transparent 55%, rgba(6,12,16,0.92))' }} />
          {drama.type && (
            <span aria-hidden="true" style={{ ...badge(tc), top: 8, left: 8 }}>{typeLabel(drama.type, true)}</span>
          )}
          {drama.rating > 0 && (
            <span aria-hidden="true" title={ratingLabel(drama.rating)} style={{ ...badge(rc), bottom: prog ? 30 : 8, right: 8, fontSize: 10.5, fontWeight: 700 }}>★ {drama.rating}</span>
          )}
          <span aria-hidden="true" style={{ ...badge(sc), bottom: prog ? 30 : 8, left: 8, maxWidth: drama.rating ? '58%' : 'calc(100% - 16px)' }}>
            <span style={{ fontSize: 11, marginRight: 4 }}>{cfg?.rune}</span>{isCompact ? '' : drama.status}
          </span>
          {prog && (
            <div aria-hidden="true" style={{ position: 'absolute', left: 8, right: 8, bottom: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: C.text, textShadow: '0 1px 6px rgba(0,0,0,0.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prog}</span>
              {ep.pct != null && (
                <span style={{ height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${ep.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
                </span>
              )}
            </div>
          )}
        </div>
        <div style={{ marginTop: 9, padding: '0 2px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span className="mid-pcard-title" style={{
            fontSize: isCompact ? 13 : 14, fontWeight: 600, color: C.textMuted, lineHeight: 1.3, overflowWrap: 'anywhere',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>{drama.title}</span>
          {meta && <span style={{ fontSize: 11, color: C.textDim, overflowWrap: 'anywhere' }}>{meta}</span>}
          {!canNavigate && <span style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>Edit only — no TMDB link</span>}
          {drama.pendingSync && <PendingSyncMark compact />}
        </div>
      </InfoLink>
      {drama.customTags?.length > 0 && (
        <span style={{ ...themeVars(C), display: 'block', marginTop: 6, minWidth: 0 }}>
          <TagLine tags={drama.customTags} max={2} onTagClick={onTag} />
        </span>
      )}
      <div style={{ position: 'absolute', top: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <QuickMenu entry={drama} disc={isCompact ? 30 : 28} />
        <button
          type="button"
          className="mid-ml-edit"
          aria-label={`Edit ${drama.title}`}
          title="Edit entry"
          onClick={() => onEdit(drama)}
          style={{
            width: 44, height: 44, padding: 0, border: 'none', background: 'none', cursor: 'pointer',
            display: 'grid', placeItems: 'center', color: C.gold, WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          }}
        >
          <span style={{ width: isCompact ? 30 : 28, height: isCompact ? 30 : 28, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(9,16,21,0.82)', border: `1px solid ${C.borderGold}` }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
          </span>
        </button>
      </div>
    </li>
  )
}

const badge = color => ({
  position: 'absolute', display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999,
  background: C.veil, border: `1px solid ${color}77`, color, boxSizing: 'border-box',
  fontFamily: FONT.display, fontSize: 9, fontWeight: 600, letterSpacing: '0.1em', lineHeight: 1.4,
  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 'calc(100% - 16px)',
})
