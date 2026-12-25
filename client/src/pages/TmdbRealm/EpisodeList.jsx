// Episode list on a series' Info page: a season switcher (Specials last),
// each season loaded from TMDB only when it's first shown, with every
// episode's number, title, air date ("Upcoming" for future ones), runtime,
// TMDB rating, still and a short overview. Episodes up to your progress are
// marked watched.
import { srOnly } from '../../components/dashboard/dashKit'
import { useEffect, useMemo, useState } from 'react'
import { withCache } from '../../utils/apiCache'
import { tmdbImg } from './entryShared'
import Section from '../../components/info/Section'
import { Notice } from './MidRail'
import { tmdbGet, daysUntil, formatDay, countdownText, HOUR } from './tmdb'
import { useInView } from './useInView'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

const FIRST = 12

const fetchSeason = (tvId, n) =>
  withCache(`tmdb:tv:${tvId}:season:${n}`, HOUR, async () => {
    const d = await tmdbGet(`tv/${tvId}/season/${n}`)
    if (!d || !Array.isArray(d.episodes)) throw new Error(`Failed to load season ${n}`)
    return d
  })

/**
 * How many episodes of season `n` count as watched for this entry: a number,
 * Infinity (all of it) or 0. A tracked season (entry.season.current) counts
 * its own episodes; otherwise episodes.current runs across the whole show.
 */
function watchedIn(n, entry, regular) {
  if (!entry || n === 0) return 0
  const current = Number(entry.episodes?.current) || 0
  const tracked = Number(entry.season?.current) || 0
  if (entry.status === 'Completed') {
    // Seasons that came out after you finished aren't watched
    const finishedUpTo = Math.max(tracked, Number(entry.season?.total) || 0) || Infinity
    return n <= finishedUpTo ? Infinity : 0
  }
  if (tracked > 0) {
    if (n < tracked) return Infinity
    if (n === tracked) return current
    return 0
  }
  const before = regular.filter(s => s.season_number < n).reduce((sum, s) => sum + (Number(s.episode_count) || 0), 0)
  return Math.max(0, current - before)
}

export default function EpisodeList({ tvId, seasons, entry, isCompact }) {
  const { C, look } = useRealm()
  const { segGroup, segStyle, shimmerBg } = useRealm().styles
  const list = useMemo(() => {
    const regular = (seasons || []).filter(s => s.season_number > 0 && (s.episode_count > 0 || s.air_date)).sort((a, b) => a.season_number - b.season_number)
    const specials = (seasons || []).filter(s => s.season_number === 0 && s.episode_count > 0)
    return { regular, all: [...regular, ...specials] }
  }, [seasons])
  const tracked = Number(entry?.season?.current) || 0
  const initial = list.regular.some(s => s.season_number === tracked) ? tracked : list.all[0]?.season_number
  // Until one is picked, the tracked season (your list may load after this)
  const [picked, setPicked] = useState(null)
  const season = picked ?? initial
  const [loads, setLoads] = useState({}) // { [n]: { status: 'ready' | 'error', data } }
  const [attempt, setAttempt] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const [ref, inView] = useInView('400px')

  const current = loads[season]
  useEffect(() => {
    if (!inView || season == null) return undefined
    if (current?.status === 'ready') return undefined
    let live = true
    fetchSeason(tvId, season)
      .then(d => { if (live) setLoads(m => ({ ...m, [season]: { status: 'ready', data: d } })) })
      .catch(err => {
        if (!live) return
        console.error('Season load error:', err)
        setLoads(m => ({ ...m, [season]: { status: 'error' } }))
      })
    return () => { live = false }
  }, [tvId, season, inView, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!list.all.length) return null

  const pick = n => { setPicked(n); setShowAll(false) }
  const retry = () => { setLoads(m => { const next = { ...m }; delete next[season]; return next }); setAttempt(a => a + 1) }
  const episodes = current?.status === 'ready' ? current.data.episodes || [] : []
  const shown = showAll ? episodes : episodes.slice(0, FIRST)
  const upTo = watchedIn(season, entry, list.regular)
  // TMDB leaves some old episodes undated: those count as out once you've passed them
  const isFuture = e => (e.air_date ? daysUntil(e.air_date) > 0 : e.episode_number > upTo)
  const watchedCount = upTo === Infinity ? episodes.filter(e => !isFuture(e)).length : Math.min(upTo, episodes.length)
  const seasonName = s => (s.season_number === 0 ? 'Specials' : `Season ${s.season_number}`)

  return (
    <Section ref={ref} look={look} title="Episodes" rune="ᛖ" right={entry && watchedCount > 0 && season !== 0 ? `${watchedCount} watched this season` : null}>
      {list.all.length > 1 && (
        <div role="group" aria-label="Season" className="hide-scroll" style={{ ...segGroup, display: 'flex', width: 'fit-content', marginBottom: 16 }}>
          {list.all.map(s => (
            <button key={s.season_number} type="button" className="mid-tap" aria-pressed={season === s.season_number} onClick={() => pick(s.season_number)} style={segStyle(season === s.season_number)}>
              {isCompact && s.season_number > 0 ? `S${s.season_number}` : seasonName(s)}
            </button>
          ))}
        </div>
      )}

      {!current && (
        <div role="status" aria-label="Loading episodes" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Array.from({ length: 3 }).map((_, i) => <div key={i} style={{ height: isCompact ? 96 : 118, borderRadius: 14, ...shimmerBg }} />)}
        </div>
      )}
      {current?.status === 'error' && <Notice text="Couldn’t load this season’s episodes." onRetry={retry} />}
      {current?.status === 'ready' && !episodes.length && <Notice tone="info" text="TMDB lists no episodes for this season yet." />}

      {shown.length > 0 && (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {shown.map(ep => {
            const future = isFuture(ep)
            const watched = !future && ep.episode_number <= upTo
            return <EpisodeRow key={ep.id ?? ep.episode_number} ep={ep} future={future} watched={watched} isCompact={isCompact} />
          })}
        </ol>
      )}
      {episodes.length > FIRST && (
        <div style={{ marginTop: 14 }}>
          <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll}
            style={{ fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 24px', minHeight: 44, cursor: 'pointer' }}>
            {showAll ? 'SHOW FEWER' : `SHOW ALL ${episodes.length} EPISODES`}
          </button>
        </div>
      )}
    </Section>
  )
}

function EpisodeRow({ ep, future, watched, isCompact }) {
  const { C } = useRealm()
  const [open, setOpen] = useState(false)
  const overview = (ep.overview || '').trim()
  const long = overview.length > (isCompact ? 110 : 200)
  const rating = ep.vote_count > 0 && ep.vote_average > 0 ? ep.vote_average.toFixed(1) : null
  const overviewId = `mid-ep-${ep.id ?? ep.episode_number}`
  return (
    <li style={{
      display: 'grid', gridTemplateColumns: `${isCompact ? 112 : 200}px minmax(0, 1fr)`, gap: isCompact ? 12 : 18, alignItems: 'start',
      padding: isCompact ? 10 : 12, borderRadius: 14,
      background: watched ? `linear-gradient(90deg, ${C.gold}10, rgba(${C.rgb.panel},0.55) 40%)` : `rgba(${C.rgb.panel},0.55)`,
      border: `1px solid ${watched ? C.gold + '33' : 'rgba(255,255,255,0.06)'}`,
    }}>
      <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.06)' }}>
        {ep.still_path
          ? <img src={tmdbImg(ep.still_path, 'w300')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: future ? 0.6 : 1 }} />
          : <div aria-hidden="true" style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontFamily: FONT.display, fontSize: 22, color: C.textDim }}>{ep.episode_number}</div>}
        {watched && (
          <span aria-hidden="true" style={{ position: 'absolute', top: 6, left: 6, width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', background: C.gold, color: C.bg, boxShadow: `0 0 12px ${C.gold}88` }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
        )}
      </div>
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          <span style={{ fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.14em, var(--ls-max))', color: C.gold, flexShrink: 0 }}>E{ep.episode_number}</span>
          <span style={{ fontSize: isCompact ? 14 : 15, fontWeight: 600, color: C.text, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{ep.name || `Episode ${ep.episode_number}`}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px 12px', flexWrap: 'wrap', fontSize: 'max(11.5px, var(--fs-min))', color: C.textDim }}>
          {ep.air_date && <span>{formatDay(ep.air_date)}</span>}
          {future && (
            <span style={{ fontFamily: FONT.display, fontSize: 'max(9.5px, var(--fs-badge))', fontWeight: 600, letterSpacing: 'min(0.14em, var(--ls-max))', textTransform: 'uppercase', color: C.primary, padding: '2px 8px', borderRadius: 999, border: `1px solid ${C.primary}55`, background: C.primarySoft }}>
              Upcoming{ep.air_date ? ` · ${countdownText(ep.air_date)}` : ''}
            </span>
          )}
          {ep.runtime > 0 && <span>{ep.runtime} min</span>}
          {rating && <span style={{ color: C.gold, fontWeight: 700 }}>★ {rating}</span>}
          {watched && <span style={isCompact ? srOnly : { color: C.gold, fontFamily: FONT.display, letterSpacing: '0.1em', fontSize: 10 }}>WATCHED</span>}
        </div>
        {overview && (
          <p id={overviewId} style={{
            margin: 0, fontSize: 13.5, lineHeight: 1.6, color: C.textMuted, overflowWrap: 'anywhere',
            ...(long && !open ? { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
          }}>{overview}</p>
        )}
        {long && (
          <button type="button" className="mid-tap" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={overviewId}
            style={{ alignSelf: 'flex-start', fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.18em, var(--ls-max))', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0' }}>
            {open ? 'LESS' : 'MORE'}
          </button>
        )}
      </div>
    </li>
  )
}
