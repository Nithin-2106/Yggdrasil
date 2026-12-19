// Rankings (?page=Rankings): numbered charts of the realm's dramas and films.
//   tab=top       Top rated (TMDB score, with a vote minimum)
//   tab=popular   Most popular (TMDB popularity)
//   tab=trending  Trending this week (TMDB's weekly chart, realm titles only)
// plus Series / Films (kind=movie), origin (origin=Kdrama|Cdrama|Jdrama) and
// genre (genre=<id>), all kept in the URL so Back and shared links restore
// the view. "Show more" loads the next places on request.
//
// The discover charts are asked per original language (Korean, Chinese,
// Cantonese, Japanese) and merged: a title only gets a rank once no language
// still to be paged in could outrank it, so the order stays true as pages
// arrive.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { withCache } from '../../utils/apiCache'
import { mapLimit } from '../../utils/tmdbSearch'
import { tmdbPosterProps } from '../../utils/display'
import { C, FONT, TYPE_COLOR, STATUS_COLOR, RANK_COLOR } from './theme'
import { SerpentEmblem, RuneStone, KnotRule } from './ornaments'
import InfoLink from './InfoLink'
import KindToggle from './KindToggle'
import { itemTitle, itemDate, STATUS_CONFIG, typeLabel } from './entryShared'
import { useMyList } from './myListStore'
import { QuickMenu } from './QuickActions'
import { Notice, Spinner } from './MidRail'
import { ORIGINS, ORIGIN_KEYS, GENRES, WITHOUT_BLOCKED, isRealmItem, realmType, tmdbGet, isAbort, MINUTE } from './midgardData'
import { segGroup, segStyle, srOnly, tinyLabel, shimmerBg } from './midStyles'

const TABS = [
  { key: 'top',      label: 'Top rated',          short: 'Top rated', rune: 'ᛏ' },
  { key: 'popular',  label: 'Most popular',       short: 'Popular',   rune: 'ᛊ' },
  { key: 'trending', label: 'Trending this week', short: 'Trending',  rune: 'ᛚ' },
]
const TAB_KEYS = new Set(TABS.map(t => t.key))
const STEP = 20
const MAX_REQUESTS_PER_LOAD = 6
const PAGE_TTL = 15 * MINUTE
const ALL_LANGS = ['ko', 'zh', 'cn', 'ja']

// Vote minimum for "Top rated" (a title rated 10 by three people isn't top)
const MIN_VOTES = { tv: 100, movie: 150 }

const sortValue = (tab, item) => (tab === 'top' ? (item.vote_average || 0) + Math.min(item.vote_count || 0, 1e6) / 1e9 : item.popularity || 0)

function discoverPage({ kind, tab, lang, genre, page }, signal) {
  const params = {
    with_original_language: lang,
    sort_by: tab === 'top' ? 'vote_average.desc' : 'popularity.desc',
    'vote_count.gte': tab === 'top' ? MIN_VOTES[kind] : 10,
    without_genres: WITHOUT_BLOCKED,
    with_genres: genre || '',
    include_adult: 'false',
    page,
  }
  const key = `tmdb:rank:${kind}:${new URLSearchParams(params)}`
  return withCache(key, PAGE_TTL, () => tmdbGet(`discover/${kind}`, params, signal))
}

function trendingPage({ kind, page }, signal) {
  return withCache(`tmdb:rank:trending:${kind}:${page}`, PAGE_TTL, () => tmdbGet(`trending/${kind}/week`, { page }, signal))
}

const matches = (item, view) => {
  if (!isRealmItem(item)) return false
  if (view.origin && realmType(item) !== view.origin) return false
  if (view.genre && !(item.genre_ids || []).includes(view.genre)) return false
  return true
}

/**
 * Loads until `target` ranked titles are known (or the charts run out).
 * `prev`: { sources: { [lang]: { page, done, last } }, pool: [], seen: [] }
 * for discover tabs, or { page, done, pool, seen } for trending.
 * Resolves { ...state, ranked, failed }.
 */
async function loadRanking(view, prev, target, signal) {
  const seen = new Set(prev.seen)
  let pool = [...prev.pool]
  let failed = false
  const take = results => {
    for (const it of results || []) {
      if (seen.has(it.id)) continue
      seen.add(it.id)
      if (matches(it, view)) pool.push(it)
    }
  }

  if (view.tab === 'trending') {
    let { page, done } = prev
    for (let n = 0; n < MAX_REQUESTS_PER_LOAD && !done && pool.length < target; n++) {
      try {
        const d = await trendingPage({ kind: view.kind, page }, signal)
        take(d.results)
        done = !d.results?.length || page >= Math.min(Number(d.total_pages) || 1, 50)
        page += 1
      } catch (err) {
        if (isAbort(err)) throw err
        failed = true
        break
      }
    }
    return { page, done, pool, seen: [...seen], ranked: pool, failed }
  }

  const langs = view.origin ? ORIGINS.find(o => o.key === view.origin).langs : ALL_LANGS
  const sources = { ...prev.sources }
  for (const l of langs) if (!sources[l]) sources[l] = { page: 1, done: false, last: null }
  const fetchSource = async lang => {
    const s = sources[lang]
    const d = await discoverPage({ kind: view.kind, tab: view.tab, lang, genre: view.genre, page: s.page }, signal)
    const results = d.results || []
    take(results)
    sources[lang] = {
      page: s.page + 1,
      done: !results.length || s.page >= Math.min(Number(d.total_pages) || 1, 500),
      last: results.length ? sortValue(view.tab, results[results.length - 1]) : s.last,
    }
  }
  const rankedNow = () => {
    pool.sort((a, b) => sortValue(view.tab, b) - sortValue(view.tab, a))
    const active = langs.filter(l => !sources[l].done)
    if (!active.length) return pool
    const bar = Math.max(...active.map(l => sources[l].last ?? Infinity))
    return pool.filter(it => sortValue(view.tab, it) >= bar)
  }

  // First visit to this view: page 1 of every language, two at a time
  const fresh = langs.filter(l => sources[l].last == null && !sources[l].done)
  if (fresh.length) {
    const settled = await mapLimit(fresh, 2, fetchSource)
    if (signal?.aborted) throw Object.assign(new Error('Aborted'), { name: 'AbortError' })
    if (settled.some(r => r.status === 'rejected' && !isAbort(r.reason))) failed = true
  }
  let requests = fresh.length
  while (!failed && rankedNow().length < target && requests < MAX_REQUESTS_PER_LOAD + fresh.length) {
    const active = langs.filter(l => !sources[l].done)
    if (!active.length) break
    // The language holding everyone else back: the one with the highest last value
    const next = active.reduce((a, b) => ((sources[b].last ?? Infinity) > (sources[a].last ?? Infinity) ? b : a))
    try {
      await fetchSource(next)
    } catch (err) {
      if (isAbort(err)) throw err
      failed = true
    }
    requests++
  }
  const ranked = rankedNow()
  return { sources, pool, seen: [...seen], ranked, failed }
}

const EMPTY = { key: '', status: 'loading', data: null, ranked: [], shown: 0, more: 'idle' }

export default function RankingsPage() {
  usePageTitle('Rankings · Midgard')
  const isCompact = useIsCompact()
  const myList = useMyList()
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const tab = TAB_KEYS.has(tabParam) ? tabParam : 'top'
  const kind = params.get('kind') === 'movie' ? 'movie' : 'tv'
  const originParam = params.get('origin')
  const origin = ORIGIN_KEYS.has(originParam) ? originParam : null
  const genreParam = Number(params.get('genre'))
  const genre = GENRES[kind].some(g => g.id === genreParam) ? genreParam : null
  const view = useMemo(() => ({ tab, kind, origin, genre }), [tab, kind, origin, genre])
  const viewKey = `${tab}|${kind}|${origin || ''}|${genre || ''}`

  const update = useCallback(changes => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, String(v))
      }
      return next
    }, { replace: true })
  }, [setParams])

  const [state, setState] = useState(EMPTY)
  const [attempt, setAttempt] = useState(0)
  const ctrlRef = useRef(null)
  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state }, [state])
  const [announce, setAnnounce] = useState('')
  const current = state.key === `${viewKey}#${attempt}` ? state : EMPTY

  // First places of a view
  useEffect(() => {
    const key = `${viewKey}#${attempt}`
    const ctrl = new AbortController()
    ctrlRef.current = ctrl
    const start = view.tab === 'trending' ? { page: 1, done: false, pool: [], seen: [] } : { sources: {}, pool: [], seen: [] }
    const timer = setTimeout(() => {
      loadRanking(view, start, STEP, ctrl.signal)
        .then(res => {
          if (ctrl.signal.aborted) return
          const failedEmpty = res.failed && !res.ranked.length
          setState({ key, status: failedEmpty ? 'error' : 'ready', data: res, ranked: res.ranked, shown: Math.min(STEP, res.ranked.length), more: res.failed && !failedEmpty ? 'error' : 'idle' })
        })
        .catch(err => {
          if (isAbort(err) || ctrl.signal.aborted) return
          console.error('Rankings load error:', err)
          setState({ key, status: 'error', data: null, ranked: [], shown: 0, more: 'idle' })
        })
    }, 120)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [view, viewKey, attempt])

  const showMore = async () => {
    const s = stateRef.current
    if (s.status !== 'ready' || s.more === 'loading') return
    const target = s.shown + STEP
    if (s.ranked.length >= target) {
      setState({ ...s, shown: target })
      setAnnounce(`Showing ${target} places.`)
      return
    }
    setState({ ...s, more: 'loading' })
    try {
      const res = await loadRanking(view, s.data, target, ctrlRef.current?.signal)
      setState(p => (p.key !== s.key ? p : { ...p, data: res, ranked: res.ranked, shown: Math.min(target, res.ranked.length), more: res.failed ? 'error' : 'idle' }))
      setAnnounce(`Showing ${Math.min(target, res.ranked.length)} places.`)
    } catch (err) {
      if (isAbort(err)) return
      setState(p => (p.key !== s.key ? p : { ...p, more: 'error' }))
    }
  }

  const exhausted = (() => {
    const d = current.data
    if (!d) return false
    if (tab === 'trending') return d.done && current.shown >= current.ranked.length
    const langs = origin ? ORIGINS.find(o => o.key === origin).langs : ALL_LANGS
    return langs.every(l => d.sources?.[l]?.done) && current.shown >= current.ranked.length
  })()

  const activeTab = TABS.find(t => t.key === tab)
  const rows = current.ranked.slice(0, current.shown)
  const noun = kind === 'movie' ? 'films' : 'series'
  const genreId = useId()
  const originLabel = origin ? ORIGINS.find(o => o.key === origin).label : 'All'

  return (
    <div className="mid-section" style={{ minWidth: 0 }}>
      {/* Tabs */}
      <div role="group" aria-label="Chart" className="hide-scroll" style={{ ...segGroup, padding: 4, marginBottom: 16, display: isCompact ? 'flex' : 'inline-flex', width: isCompact ? '100%' : 'auto' }}>
        {TABS.map(t => (
          <button key={t.key} type="button" className="mid-tap" aria-pressed={tab === t.key} onClick={() => update({ tab: t.key === 'top' ? null : t.key })}
            style={{ ...segStyle(tab === t.key), minHeight: 42, flex: isCompact ? '1 0 auto' : 'none', padding: isCompact ? '0 12px' : '0 18px' }}>
            <span aria-hidden="true" style={{ fontSize: 14, letterSpacing: 0 }}>{t.rune}</span>
            {isCompact ? t.short : t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 22 }}>
        <KindToggle kind={kind} isCompact={isCompact} label="Rank series or films" onChange={k => {
          const keep = genre != null && GENRES[k].some(g => g.id === genre)
          update({ kind: k === 'movie' ? 'movie' : null, genre: keep ? genre : null })
        }} />
        <div role="group" aria-label="Origin" className="hide-scroll" style={{ ...segGroup }}>
          {[{ key: null, label: 'All' }, ...ORIGINS].map(o => {
            const on = origin === o.key
            const color = o.key ? TYPE_COLOR[o.key] : C.gold
            return (
              <button key={o.key || 'all'} type="button" className="mid-tap" aria-pressed={on} onClick={() => update({ origin: o.key })} style={segStyle(on, color)}>
                {o.label}
              </button>
            )
          })}
        </div>
        <div style={{ position: 'relative', minWidth: 0, flex: isCompact ? '1 1 180px' : 'none' }}>
          <label htmlFor={genreId} style={srOnly}>Genre</label>
          <select id={genreId} className="mid-rank-select" value={genre ?? ''} onChange={e => update({ genre: e.target.value || null })}
            style={{
              appearance: 'none', WebkitAppearance: 'none', width: isCompact ? '100%' : 210, boxSizing: 'border-box',
              height: isCompact ? 44 : 38, padding: '0 36px 0 16px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.08em',
              color: genre ? C.gold : C.textMuted, background: 'rgba(9,16,21,0.75)',
              border: `1px solid ${genre ? C.gold + '77' : C.borderGold}`,
            }}>
            <option value="">All genres</option>
            {GENRES[kind].map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><path d="M6 9l6 6 6-6" /></svg>
        </div>
      </div>
      <style>{`.mid-rank-select option { background: ${C.surface}; color: ${C.text}; }`}</style>

      {/* Heading */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <RuneStone rune={activeTab.rune} color={C.gold} size={isCompact ? 26 : 30} />
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700, letterSpacing: isCompact ? '0.14em' : '0.24em', color: C.text, margin: 0, textTransform: 'uppercase' }}>{activeTab.label}</h2>
            <div style={{ marginTop: 3, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, overflowWrap: 'anywhere' }}>
              {originLabel === 'All' ? 'Korean, Chinese & Japanese' : originLabel} {noun}
              {genre ? ` · ${GENRES[kind].find(g => g.id === genre)?.label}` : ''}
              {tab === 'top' ? ` · at least ${MIN_VOTES[kind]} votes` : ''}
            </div>
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
      </div>

      <div aria-live="polite" style={srOnly}>{announce}</div>

      {current.status === 'loading' && (
        <div role="status" aria-label="Loading rankings" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Array.from({ length: 8 }).map((_, i) => <div key={i} style={{ height: isCompact ? 84 : 92, borderRadius: 14, ...shimmerBg }} />)}
        </div>
      )}

      {current.status === 'error' && (
        <Notice text={`Couldn’t reach TMDB to load these ${noun}.`} onRetry={() => setAttempt(a => a + 1)} />
      )}

      {current.status === 'ready' && rows.length === 0 && current.more !== 'error' && (
        <div style={{ padding: '48px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, border: `1px dashed ${C.borderGold}`, borderRadius: 16 }}>
          <SerpentEmblem size={40} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 18, color: C.textMuted }}>No {noun} on this chart yet.</div>
          {(genre || origin) && (
            <button type="button" onClick={() => update({ genre: null, origin: null })} style={{ ...segStyle(true), minHeight: 44 }}>Clear filters</button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <ol aria-label={`${activeTab.label}: ${noun}`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((item, i) => (
            <RankRow key={item.id} item={item} rank={i + 1} kind={kind} entry={myList.find(kind, item.id)} isCompact={isCompact} />
          ))}
        </ol>
      )}

      {current.status === 'ready' && current.more === 'error' && (
        <div style={{ marginTop: 14 }}><Notice text="Couldn’t load more places." onRetry={showMore} /></div>
      )}

      {current.status === 'ready' && rows.length > 0 && !exhausted && current.more !== 'error' && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 22 }}>
          <button type="button" onClick={showMore} disabled={current.more === 'loading'} aria-busy={current.more === 'loading'}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 48, padding: '0 28px',
              minWidth: isCompact ? '100%' : 260, boxSizing: 'border-box', borderRadius: 999, cursor: current.more === 'loading' ? 'wait' : 'pointer',
              fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
              color: C.gold, background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}24, transparent 65%), rgba(9,16,21,0.75)`,
              border: `1px solid ${C.gold}66`,
            }}>
            {current.more === 'loading' ? <><Spinner /> Loading…</> : 'Show more'}
          </button>
        </div>
      )}
      {current.status === 'ready' && exhausted && rows.length > 0 && (
        <div style={{ ...tinyLabel, textAlign: 'center', marginTop: 24, color: C.textDim }}>End of the chart</div>
      )}
    </div>
  )
}

function RankRow({ item, rank, kind, entry, isCompact }) {
  const title = itemTitle(item)
  const year = itemDate(item).slice(0, 4)
  const type = realmType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const score = item.vote_average > 0 ? item.vote_average.toFixed(1) : null
  const votes = item.vote_count || 0
  const medal = rank <= 3 ? RANK_COLOR[rank - 1] : null
  const cfg = entry ? STATUS_CONFIG[entry.status] : null
  const sColor = entry ? STATUS_COLOR[entry.status] || C.gold : null
  const alt = item.original_name || item.original_title
  return (
    <li style={{ position: 'relative' }}>
      <InfoLink
        id={item.id}
        kind={kind}
        className="mid-hover-row"
        aria-label={`Number ${rank}: ${title}${year ? `, ${year}` : ''}${score ? `, TMDB ${score}` : ''}${entry ? `, in your list: ${entry.status}` : ''}`}
        style={{
          display: 'grid', gridTemplateColumns: `${isCompact ? 30 : 52}px ${isCompact ? 48 : 56}px minmax(0, 1fr)${isCompact ? '' : ' auto'}`,
          alignItems: 'center', gap: isCompact ? 10 : 16, padding: isCompact ? '8px 48px 8px 8px' : '10px 64px 10px 14px',
          borderRadius: 14, background: medal ? `linear-gradient(90deg, ${medal}14, rgba(14,24,32,0.55) 40%)` : 'rgba(14,24,32,0.55)',
          border: `1px solid ${medal ? medal + '44' : 'rgba(255,255,255,0.06)'}`,
        }}
      >
        <span style={{ fontFamily: FONT.deco, fontSize: isCompact ? (rank > 99 ? 13 : 17) : (rank > 99 ? 18 : 24), fontWeight: 700, color: medal || C.textDim, textAlign: 'center', textShadow: medal ? `0 0 16px ${medal}66` : 'none' }}>
          {rank}
        </span>
        <span style={{ width: isCompact ? 48 : 56, aspectRatio: '2 / 3', borderRadius: 8, overflow: 'hidden', background: C.surface, border: `1px solid ${tColor}55` }}>
          <img {...tmdbPosterProps(item.poster_path, '56px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </span>
        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: isCompact ? 14 : 15.5, fontWeight: 600, color: C.text, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{title}</span>
          {alt && alt !== title && !isCompact && (
            <span style={{ fontSize: 14, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', overflowWrap: 'anywhere' }}>{alt}</span>
          )}
          <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', fontSize: 11.5, color: C.textDim }}>
            {type && <span style={{ color: tColor, fontFamily: FONT.display, letterSpacing: '0.1em', fontSize: 10.5 }}>{typeLabel(type)}</span>}
            {year && <span>{year}</span>}
            {isCompact && score && <span style={{ color: C.gold, fontWeight: 700 }}>★ {score}</span>}
            {isCompact && votes > 0 && <span>{votes.toLocaleString()} votes</span>}
            {cfg && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: sColor, fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.08em' }}>
                <span aria-hidden="true">{cfg.rune}</span>{entry.status}
              </span>
            )}
          </span>
        </span>
        {!isCompact && (
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, minWidth: 90 }}>
            <span style={{ fontFamily: FONT.display, fontSize: 20, fontWeight: 700, color: score ? C.gold : C.textDim }}>{score ? `★ ${score}` : '—'}</span>
            <span style={{ fontSize: 11, color: C.textDim, whiteSpace: 'nowrap' }}>{votes.toLocaleString()} votes</span>
          </span>
        )}
      </InfoLink>
      <QuickMenu item={item} kind={kind} disc={isCompact ? 30 : 32} style={{ position: 'absolute', top: '50%', right: isCompact ? 2 : 10, transform: 'translateY(-50%)' }} />
    </li>
  )
}
