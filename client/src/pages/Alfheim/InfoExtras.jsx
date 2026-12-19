// Info page additions: the episode list (AniList's airing schedule joined
// with its streaming episodes) and community recommendations. Both come
// from one request (useInfoExtras), separate from the main title query.
import { useMemo, useState, useId } from 'react'
import { C, FONT } from './theme'
import { InlineError } from './feedback'
import { buildEpisodes, untilText } from './extrasUtil'
import { SectionHead, MediaTile, Rail, TileSkeletons, ChevronIcon } from './extrasUi'

const FIRST = 12

const dateText = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const airText = at => new Date(at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function EpisodeRow({ r, now }) {
  const state = r.next ? 'next' : r.aired === false ? 'upcoming' : ''
  return (
    <li className={`alf-x-ep ${state}`}>
      <div className="alf-x-ep-thumb" aria-hidden="true">
        {r.thumbnail ? <img src={r.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" /> : r.episode}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', color: r.next ? C.primary : C.gold, textTransform: 'uppercase' }}>Episode {r.episode}</span>
          {r.next && <span style={{ fontFamily: FONT.display, fontSize: 9, fontWeight: 700, letterSpacing: '0.16em', color: C.bg, background: C.primary, padding: '2px 8px', borderRadius: 999 }}>NEXT</span>}
        </div>
        {r.title && <div style={{ fontSize: 13.5, color: C.text, fontWeight: 600, marginTop: 3, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>{r.title}</div>}
        <div style={{ fontSize: 11.5, color: C.textDim, marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {r.airingAt && (r.aired
            ? <span>Aired {dateText(r.airingAt)}</span>
            : <span style={{ color: r.next ? C.primary : C.textMuted }}>Airs {airText(r.airingAt)} · {untilText(r.airingAt, now)}</span>)}
          {r.url && (
            <a href={r.url} target="_blank" rel="noopener noreferrer" aria-label={`Watch episode ${r.episode} on ${r.site || 'the streaming site'} (opens a new tab)`} style={{ textDecoration: 'none' }}>
              Watch on {r.site || 'site'} ↗
            </a>
          )}
        </div>
      </div>
    </li>
  )
}

export function EpisodeList({ extras, sectionStyle }) {
  const [open, setOpen] = useState(true)
  const [all, setAll] = useState(false)
  const listId = useId()
  const [now] = useState(() => Date.now())
  const { rows, cut } = useMemo(() => {
    if (!extras.data) return { rows: [], cut: false }
    const built = buildEpisodes({ schedule: extras.data.schedule, streaming: extras.data.streaming, now })
    return { rows: built.rows, cut: extras.data.scheduleCut }
  }, [extras.data, now])

  if (extras.status !== 'ready' || !rows.length) return null

  // Start the short list near the next episode, so it's always in sight
  const nextAt = rows.findIndex(r => r.next)
  const start = !all && nextAt >= FIRST ? Math.max(0, nextAt - (FIRST - 4)) : 0
  const shown = all ? rows : rows.slice(start, start + FIRST)

  return (
    <section className="alf-section" style={sectionStyle} aria-labelledby={`${listId}-h`}>
      <SectionHead
        id={`${listId}-h`} title="Episodes" rune="ᛖ" count={rows.length}
        right={(
          <button type="button" className="alf-x-btn" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={listId}>
            {open ? 'Hide' : 'Show'}
            <span style={{ display: 'inline-flex', transform: `rotate(${open ? -90 : 90}deg)` }}><ChevronIcon size={11} /></span>
          </button>
        )}
      />
      {open && (
        <div id={listId}>
          {start > 0 && !all && <div style={{ fontSize: 12, color: C.textDim, marginBottom: 10, fontFamily: FONT.display, letterSpacing: '0.06em' }}>Episodes {shown[0].episode}–{shown[shown.length - 1].episode} of {rows.length}</div>}
          <ul className="alf-x-eps" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {shown.map(r => <EpisodeRow key={r.episode} r={r} now={now} />)}
          </ul>
          {rows.length > FIRST && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
              <button type="button" className="alf-x-btn" onClick={() => setAll(a => !a)} aria-expanded={all} aria-controls={listId}>
                {all ? 'Show fewer' : `Show all ${rows.length}`}
              </button>
            </div>
          )}
          {cut && all && <div style={{ fontSize: 12, color: C.textDim, marginTop: 10, textAlign: 'center' }}>AniList lists more aired episodes than shown here.</div>}
        </div>
      )}
    </section>
  )
}

export function CommunityRecs({ extras, isCompact, sectionStyle }) {
  const w = isCompact ? 112 : 140
  if (extras.status === 'error') {
    return (
      <section style={sectionStyle}>
        <SectionHead title="Fans Also Like" rune="ᚷ" />
        <InlineError message="Couldn’t load episodes and recommendations from AniList." onRetry={extras.retry} />
      </section>
    )
  }
  const items = extras.data?.recommendations || []
  if (extras.status === 'ready' && !items.length) return null
  return (
    <section className="alf-section" style={sectionStyle} aria-label="Community recommendations">
      <SectionHead title="Fans Also Like" rune="ᚷ" count={items.length} />
      {extras.status !== 'ready'
        ? <TileSkeletons count={isCompact ? 3 : 7} width={w} />
        : (
          <Rail label="Community recommendations">
            {items.map(({ media, rating }) => (
              <MediaTile key={media.id} media={media} width={w} badge={rating > 0 ? `+${rating.toLocaleString()}` : null} badgeColor={C.primary} />
            ))}
          </Rail>
        )}
      {extras.status === 'ready' && <div style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>Recommended by AniList members; the number is how many agreed.</div>}
    </section>
  )
}
