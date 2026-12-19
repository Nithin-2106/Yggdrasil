// client/src/pages/Midgard/BrowsePage.jsx
//
// Browse TMDB's Asian dramas and films by sort, realm (country), genre and
// year. The first load is light: page 1 for each country of the realm, two
// requests at a time. More titles come only when the user asks for them
// ("Show more"), never from a scroll listener. Everything that defines the
// view lives in the URL, so Back and shared links restore it; the loaded
// titles and scroll position are kept for this tab (sessionStorage), so Back
// from a drama lands where the user was without refetching.
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, useId } from 'react'
import { useSearchParams, useNavigationType } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { withCache } from '../../utils/apiCache'
import { detectDramaType, BLOCKED_GENRES, mapLimit } from '../../utils/tmdbSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { SerpentEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, cardLabel } from './entryShared'
import { tmdbPosterProps } from '../../utils/display'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMyList } from './myListStore'
import { ListStatusChip, QuickMenu } from './QuickActions'
import KindToggle from './KindToggle'
import BrowseShelves from './BrowseShelves'

const TMDB_BASE = '/api/tmdb'

const MAX_TMDB_PAGES  = 500
const RADIUS          = 12
const PAGE_TTL        = 15 * 60 * 1000 // discover pages, in memory only
const SNAPSHOT_TTL    = 30 * 60 * 1000 // what Back restores
const REQUEST_TIMEOUT = 10000
// Requests in flight at once (a realm has up to three countries)
const CONCURRENCY     = 2
// One "Show more" keeps fetching (one page per country per round) until it
// has this many new cards, or MAX_ROUNDS rounds — TMDB pages can be mostly
// filtered out (no poster, too few votes, animation…).
const BATCH_TARGET    = 18
const MAX_ROUNDS      = 3
// A filter change waits this long before fetching, so flicking through
// tabs doesn't fire requests for tabs the user has already left
const SWITCH_DELAY    = 160
// "Back to top" shows after this much scrolling
const TOP_BUTTON_AFTER = 1400
const SNAPSHOT_KEY    = 'mid:browse:v2'

// Runes: Thurisaz (force of the crowd), Tiwaz (glory), Sowilo (the sun that
// everyone turns toward), Jera (the turning year, the new harvest).
const SORT_MODES = [
  { key: 'mostwatched', label: 'Most Watched',      short: 'Watched',   rune: 'ᚦ' },
  { key: 'toprated',    label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ' },
  { key: 'popularity',  label: 'Popularity',        short: 'Popular',   rune: 'ᛊ' },
  { key: 'recent',      label: 'Recently Released', short: 'Recent',    rune: 'ᛃ' },
]

const TYPE_FILTERS = [
  { key: 'Kdrama', label: 'Korean',   color: TYPE_COLOR.Kdrama, countries: ['KR'] },
  { key: 'Cdrama', label: 'Chinese',  color: TYPE_COLOR.Cdrama, countries: ['CN', 'TW', 'HK'] },
  { key: 'Jdrama', label: 'Japanese', color: TYPE_COLOR.Jdrama, countries: ['JP'] },
]

// TMDB's genre lists differ between series and films (series have no
// "Romance"; films have no "Sci-Fi & Fantasy"). Animation, Reality, Talk
// and News are left out: Browse never shows them.
const GENRES = {
  tv: [
    { id: 10759, label: 'Action & Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 9648,  label: 'Mystery' },
    { id: 10765, label: 'Sci-Fi & Fantasy' },
    { id: 10766, label: 'Soap' },
    { id: 10768, label: 'War & Politics' },
  ],
  movie: [
    { id: 28,    label: 'Action' },
    { id: 12,    label: 'Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 14,    label: 'Fantasy' },
    { id: 36,    label: 'History' },
    { id: 27,    label: 'Horror' },
    { id: 10402, label: 'Music' },
    { id: 9648,  label: 'Mystery' },
    { id: 10749, label: 'Romance' },
    { id: 878,   label: 'Science Fiction' },
    { id: 53,    label: 'Thriller' },
    { id: 10752, label: 'War' },
  ],
}

const MIN_YEAR = 1960
const thisYear = () => new Date().getFullYear()

// ── Helpers ───────────────────────────────────────────────────────────────────
// Original language first, origin country as the fallback (co-productions)
function getDramaType(item) {
  const type = detectDramaType(item)
  return type === 'Drama' ? null : type
}

function typeColor(type) {
  return TYPE_COLOR[type] || C.primary
}

function typeLabel(type) {
  if (type === 'Kdrama') return 'Korean'
  if (type === 'Cdrama') return 'Chinese'
  if (type === 'Jdrama') return 'Japanese'
  return type
}

// "Recently Released" keeps brand-new dramas that have few votes yet; the
// other sorts still skip barely-voted titles.
function isValidItem(item, typeKey, sortMode) {
  if (!item || item.id == null || !item.poster_path) return false
  const type = getDramaType(item)
  if (!type) return false
  if (typeKey && type !== typeKey) return false
  if ((item.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) return false
  if (sortMode !== 'recent' && (item.vote_count || 0) < 10) return false
  return true
}

// Films are matched on origin country AND original language (TMDB tags many
// foreign co-productions with an Asian origin country).
const FILM_LANGUAGE = { KR: 'ko', CN: 'zh', TW: 'zh', HK: 'cn', JP: 'ja' }

function getSortParam(sortMode, kind) {
  if (sortMode === 'toprated')    return 'vote_average.desc'
  if (sortMode === 'recent')      return kind === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc'
  if (sortMode === 'mostwatched') return 'vote_count.desc'
  return 'popularity.desc'
}

// Local dates, not UTC, so today's premieres count from local midnight
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function getExtraParams(sortMode, kind, year) {
  const dateField = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
  const out = {}
  if (sortMode === 'recent') {
    // No vote minimum here: new dramas have few votes. Upcoming ones are
    // left out. With a year chosen, that year replaces the last-3-years window.
    if (!year) out[`${dateField}.gte`] = isoDay(new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000))
    out[`${dateField}.lte`] = isoDay(new Date())
  } else {
    // Skip barely-voted titles that isValidItem would drop anyway, so TMDB's
    // page count ends where the usable titles do
    out['vote_count.gte'] = sortMode === 'toprated' ? 50 : 10
  }
  return out
}

function discoverUrl({ country, sortMode, page, kind, genre, year }) {
  const film = kind === 'movie'
  const p = new URLSearchParams({ path: `discover/${film ? 'movie' : 'tv'}`, with_origin_country: country })
  if (film && FILM_LANGUAGE[country]) p.set('with_original_language', FILM_LANGUAGE[country])
  p.set('sort_by', getSortParam(sortMode, kind))
  for (const [k, v] of Object.entries(getExtraParams(sortMode, kind, year))) p.set(k, String(v))
  if (genre) p.set('with_genres', String(genre))
  if (year) p.set(film ? 'primary_release_year' : 'first_air_date_year', String(year))
  p.set('page', String(page))
  return `${TMDB_BASE}?${p}`
}

const abortError = () => {
  const e = new Error('Aborted')
  e.name = 'AbortError'
  return e
}
const isAbort = err => err?.name === 'AbortError'
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms)
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(abortError()) }, { once: true })
})

// One request with a timeout. The caller's `signal` cancels it (rejects
// with an AbortError, which is never shown as an error); a stalled proxy
// rejects with "Request timed out" instead of hanging the page.
async function fetchJson(url, signal) {
  if (signal?.aborted) throw abortError()
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, REQUEST_TIMEOUT)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) {
      const e = new Error(`HTTP ${r.status}`)
      e.status = r.status
      throw e
    }
    return await r.json()
  } catch (err) {
    if (timedOut) throw new Error('Request timed out', { cause: err })
    if (signal?.aborted) throw abortError()
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

// One discover page, cached in memory for a while (never persisted).
// A failed request gets one more try a moment later (a cold proxy or a
// brief TMDB hiccup), unless the device is offline. Rejects on failure so
// callers can tell an error from an empty page.
function fetchDiscoverPage(params, signal) {
  const url = discoverUrl(params)
  return withCache(`tmdb:browse:${url}`, PAGE_TTL, async () => {
    let d
    try {
      d = await fetchJson(url, signal)
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      if (isAbort(err) || offline || err.status === 400 || err.status === 404) throw err
      await wait(700, signal)
      d = await fetchJson(url, signal)
    }
    return {
      results: Array.isArray(d?.results) ? d.results : [],
      totalPages: Math.min(Number(d?.total_pages) || 0, MAX_TMDB_PAGES),
    }
  })
}

function sortPool(items, sortMode) {
  if (sortMode === 'toprated') {
    return [...items].sort((a, b) => {
      const diff = (b.vote_average || 0) - (a.vote_average || 0)
      return diff !== 0 ? diff : (b.vote_count || 0) - (a.vote_count || 0)
    })
  }
  if (sortMode === 'recent') {
    return [...items].sort((a, b) => {
      const diff = itemDate(b).localeCompare(itemDate(a))
      return diff !== 0 ? diff : (b.popularity || 0) - (a.popularity || 0)
    })
  }
  if (sortMode === 'popularity') {
    return [...items].sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
  }
  // mostwatched — sort by vote_count desc, tiebreak by vote_average
  return [...items].sort((a, b) => {
    const diff = (b.vote_count || 0) - (a.vote_count || 0)
    return diff !== 0 ? diff : (b.vote_average || 0) - (a.vote_average || 0)
  })
}

/**
 * Loads the next batch for a view. `cursors` is { [country]: { next, done } }.
 * Each round fetches the next page of every country that has more (at most
 * CONCURRENCY at once); rounds repeat until BATCH_TARGET new titles or
 * MAX_ROUNDS. New titles are deduplicated against what's already shown
 * (a co-production appears under several countries) and ranked among
 * themselves, then go below the cards already on screen, which keep their
 * places. Resolves { items, cursors, failed }; rejects only when aborted.
 */
async function loadBatch(view, prev, signal) {
  const countries = TYPE_FILTERS.find(f => f.key === view.realm)?.countries || []
  const cursors = { ...prev.cursors }
  const seen = new Set(prev.items.map(i => i.id))
  const added = []
  let failed = false

  for (let round = 0; round < MAX_ROUNDS && added.length < BATCH_TARGET; round++) {
    const active = countries.filter(c => !cursors[c]?.done)
    if (!active.length) break
    const settled = await mapLimit(active, CONCURRENCY, c =>
      fetchDiscoverPage({ ...view, country: c, sortMode: view.sort, page: cursors[c]?.next || 1 }, signal))
    if (signal.aborted) throw abortError()

    const raw = []
    settled.forEach((res, i) => {
      const c = active[i]
      if (res.status === 'rejected') {
        if (isAbort(res.reason)) return
        failed = true
        return
      }
      const page = cursors[c]?.next || 1
      const { results, totalPages } = res.value
      cursors[c] = { next: page + 1, done: !results.length || page >= totalPages }
      raw.push(...results)
    })
    for (const item of raw) {
      if (seen.has(item.id) || !isValidItem(item, view.realm, view.sort)) continue
      seen.add(item.id)
      added.push(item)
    }
    // Stop at the first failure: what loaded is kept, Retry resumes from
    // the page that failed
    if (failed) break
  }

  // A whole batch of pages with nothing usable: TMDB's tail is all
  // filtered-out titles, so call it the end
  if (!failed && !added.length) for (const c of countries) cursors[c] = { ...(cursors[c] || { next: 1 }), done: true }

  return { items: [...prev.items, ...sortPool(added, view.sort)], cursors, failed, added: added.length }
}

// ── Back restore (this tab only; public TMDB data, nothing personal) ──────────
const SLIM_FIELDS = [
  'id', 'name', 'title', 'original_name', 'original_title', 'poster_path', 'first_air_date', 'release_date',
  'vote_average', 'vote_count', 'popularity', 'genre_ids', 'origin_country', 'original_language',
]
const slim = item => Object.fromEntries(SLIM_FIELDS.filter(k => item[k] !== undefined).map(k => [k, item[k]]))

let memorySnapshot = null
function readSnapshot(key) {
  let snap = memorySnapshot
  if (!snap) {
    try { snap = JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) || 'null') } catch { snap = null }
  }
  if (!snap || snap.key !== key || Date.now() - snap.at > SNAPSHOT_TTL || !Array.isArray(snap.items) || !snap.items.length) return null
  return snap
}
function writeSnapshot(snap) {
  memorySnapshot = snap
  try {
    sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ ...snap, items: snap.items.map(slim) }))
  } catch { /* storage full or blocked: the in-memory copy still works */ }
}

// ── UI atoms ──────────────────────────────────────────────────────────────────

const EASE = 'cubic-bezier(.16,1,.3,1)'

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.14em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

function SkeletonCard() {
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ aspectRatio: '2 / 3', borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', background: C.surface, borderRadius: 4, marginTop: 2 }} />
      <div style={{ height: 10, width: '45%', background: C.surface, borderRadius: 4 }} />
    </div>
  )
}

function DramaCard({ item, kind, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const myList = useMyList()
  const entry  = myList.find(kind, item.id)
  const type   = getDramaType(item) || 'Kdrama'
  const tColor = typeColor(type)
  const title  = itemTitle(item)
  const year   = itemDate(item) ? itemDate(item).split('-')[0] : null
  const rating = item.vote_average   ? item.vote_average.toFixed(1) : null
  const hasRating = rating && parseFloat(rating) > 0

  // The quick menu is the link's sibling (never inside it), over the poster
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
      }}
    >
    <InfoLink
      id={item.id}
      kind={kind}
      aria-label={cardLabel(title, entry)}
      style={{
        minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column',
      }}
    >
      <div style={{ position: 'relative' }}>
        {/* hover glow: a separate layer so only its opacity animates */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .3s ease',
        }} />
        <div style={{
          position: 'relative', aspectRatio: '2 / 3', background: C.surface, borderRadius: RADIUS,
          border: `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          <img
            {...tmdbPosterProps(item.poster_path, '(max-width: 1023px) 31vw, 210px')}
            alt="" loading="lazy" decoding="async"
            style={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
            }}
          />
          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%, transparent 62%, rgba(6,12,16,0.7))' }} />
          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type)}</PosterBadge>
          <ListStatusChip entry={entry} compact={isCompact} style={{ bottom: 8, left: 8, maxWidth: hasRating ? '58%' : 'calc(100% - 16px)' }} />
          {hasRating && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              ★ {rating}
            </PosterBadge>
          )}
          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${tColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
            <Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 10, padding: '0 2px' }}>
        <div style={{
          fontSize: isCompact ? 12 : 13.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted, lineHeight: 1.35,
          overflow: 'hidden', overflowWrap: 'anywhere', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, minWidth: 0 }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && item.vote_count > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim, flexShrink: 0 }} />}
          {item.vote_count > 0 && (
            <span style={{
              fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {item.vote_count.toLocaleString()} votes
            </span>
          )}
        </div>
      </div>
    </InfoLink>
    <QuickMenu item={item} kind={kind} disc={isCompact ? 26 : 28} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}

// Rune-marked tab in a segmented control; gold glow + underline when active.
function SortTab({ mode, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: isCompact ? 8 : 10,
        minHeight: 44, padding: isCompact ? '0 12px' : '0 22px 0 16px',
        borderRadius: 999, border: 'none', background: 'transparent', cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11, fontWeight: 600,
        letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: active ? C.gold : hovered ? C.text : C.textMuted,
      }}
    >
      {/* active fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999,
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(238,199,114,0.08), rgba(238,199,114,0.02))`,
        border: `1px solid ${C.gold}55`,
        boxShadow: `0 0 22px ${C.gold}22, inset 0 1px 0 rgba(255,255,255,0.06)`,
        opacity: active ? 1 : 0, transition: 'opacity .3s ease',
      }} />
      {/* hover fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999, background: 'rgba(255,255,255,0.04)',
        opacity: hovered && !active ? 1 : 0, transition: 'opacity .2s ease',
      }} />
      {/* gold underline */}
      <span aria-hidden="true" style={{
        position: 'absolute', left: '26%', right: '26%', bottom: 5, height: 2, borderRadius: 2,
        background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
        boxShadow: `0 0 10px ${C.gold}aa`,
        transform: active ? 'scaleX(1)' : 'scaleX(0)', transformOrigin: 'center',
        transition: `transform .4s ${EASE}`,
      }} />
      <span style={{ position: 'relative', display: 'inline-flex', opacity: active ? 1 : 0.6, transition: 'opacity .3s' }}>
        <RuneStone rune={mode.rune} color={active ? C.gold : C.textMuted} size={isCompact ? 22 : 24} />
      </span>
      <span style={{ position: 'relative' }}>{isCompact ? mode.short : mode.label}</span>
    </button>
  )
}

function TypePill({ filter, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = filter.color
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
        minHeight: isCompact ? 44 : 36, padding: '0 16px',
        borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase',
        color: active ? C.bg : c,
        background: active ? `linear-gradient(135deg, ${c}, ${c}cc)` : hovered ? `${c}1e` : `${c}0d`,
        border: `1px solid ${active ? c : hovered ? c + '88' : c + '40'}`,
        boxShadow: active ? `0 0 16px ${c}55` : 'none',
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
        background: active ? C.bg : c, opacity: active ? 0.7 : 0.9,
      }} />
      {filter.label}
    </button>
  )
}

// Genre / year picker: a native <select> (keyboard and screen-reader
// friendly, the phone's own picker) dressed in the realm's glass.
function FilterSelect({ label, value, onChange, options, anyLabel, isCompact }) {
  const id = useId()
  const on = value != null && value !== ''
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
      <label htmlFor={id} style={srOnly}>{label}</label>
      <select
        id={id}
        className="mid-br-select"
        value={on ? String(value) : ''}
        onChange={e => onChange(e.target.value || null)}
        style={{
          appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
          width: '100%', minWidth: 0, boxSizing: 'border-box',
          height: isCompact ? 44 : 38, padding: '0 38px 0 16px', borderRadius: 999, cursor: 'pointer',
          fontFamily: FONT.display, fontSize: isCompact ? 12 : 11.5, fontWeight: 600, letterSpacing: '0.08em',
          color: on ? C.gold : C.textMuted,
          background: on ? `radial-gradient(120% 140% at 50% 120%, ${C.gold}1f, transparent 65%), rgba(9,16,21,0.78)` : 'rgba(9,16,21,0.7)',
          border: `1px solid ${on ? C.gold + '77' : C.borderGold}`,
          boxShadow: on ? `0 0 14px ${C.gold}1c` : 'none',
          textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}
      >
        <option value="">{anyLabel}</option>
        {options.map(o => <option key={o.value} value={String(o.value)}>{o.label}</option>)}
      </select>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={on ? C.gold : C.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
        style={{ position: 'absolute', right: 15, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  )
}

// ── Load failure with Retry ───────────────────────────────────────────────────
function BrowseError({ text, detail, onRetry, isCompact, compact = false, busy = false }) {
  return (
    <div role="alert" style={{
      position: 'relative', borderRadius: 16,
      padding: compact ? '18px 20px 8px' : isCompact ? '40px 20px' : '56px 24px', textAlign: 'center',
      background: compact ? 'transparent' : 'linear-gradient(180deg, rgba(21,35,46,0.5), rgba(14,24,32,0.4))',
      border: compact ? 'none' : `1px solid ${C.red}33`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
    }}>
      {!compact && <Filigree color={C.red} size={12} opacity={0.4} />}
      {!compact && <RuneStone rune="ᚺ" color={C.red} size={isCompact ? 34 : 40} />}
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 17 : 19, color: C.textMuted, lineHeight: 1.4 }}>
        {text}
      </div>
      {detail && (
        <div style={{ fontSize: 12.5, color: C.textDim, maxWidth: 420, lineHeight: 1.5 }}>{detail}</div>
      )}
      <button type="button" onClick={onRetry} disabled={busy} style={{
        fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none', borderRadius: 999,
        padding: '0 28px', minHeight: 44, cursor: busy ? 'wait' : 'pointer', boxShadow: `0 0 18px ${C.gold}2e`,
        opacity: busy ? 0.7 : 1,
      }}>{busy ? 'Retrying…' : 'Retry'}</button>
    </div>
  )
}

function Spinner({ size = 14 }) {
  return (
    <svg className="mid-br-spin" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.4" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

// "Back to top", once the page has scrolled well down (phones too). Focus
// goes to the top of the page so keyboard users land there as well.
function BackToTop({ targetRef, isCompact }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      if (frame) return
      frame = requestAnimationFrame(() => { frame = 0; setShow(window.scrollY > TOP_BUTTON_AFTER) })
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => { window.removeEventListener('scroll', check); cancelAnimationFrame(frame) }
  }, [])
  const goTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    targetRef.current?.focus({ preventScroll: true })
  }
  const size = isCompact ? 48 : 46
  return (
    <button
      type="button"
      onClick={goTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className="mid-br-top"
      style={{
        position: 'fixed', zIndex: 600,
        left: 'max(16px, env(safe-area-inset-left, 0px))',
        bottom: 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 12px))',
        width: size, height: size, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center', cursor: 'pointer',
        color: C.gold, background: 'rgba(9,16,21,0.88)',
        border: `1px solid ${C.gold}66`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 18px ${C.gold}22`,
        opacity: show ? 1 : 0, transform: show ? 'none' : 'translateY(12px)',
        pointerEvents: show ? 'auto' : 'none',
        transition: 'opacity .25s ease, transform .3s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
      </svg>
    </button>
  )
}

const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

const dot = { width: 3, height: 3, borderRadius: '50%', background: C.textDim }

// ── Main BrowsePage ───────────────────────────────────────────────────────────
const SORT_KEYS = new Set(SORT_MODES.map(m => m.key))
const TYPE_KEYS = new Set(TYPE_FILTERS.map(f => f.key))

const EMPTY_VIEW = { key: '', attempt: -1, items: [], cursors: {}, status: 'loading', more: 'idle' }

export default function BrowsePage() {
  usePageTitle('Browse · Midgard')
  const navType = useNavigationType()
  // Sort, realm, kind, genre and year live in the URL so Back restores them
  const [searchParams, setSearchParams] = useSearchParams()
  const sortParam  = searchParams.get('sort')
  const realmParam = searchParams.get('realm')
  const sortMode   = SORT_KEYS.has(sortParam) ? sortParam : 'popularity'
  const typeFilter = TYPE_KEYS.has(realmParam) ? realmParam : 'Kdrama'
  // Series (default) or films (?kind=movie)
  const kind       = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'
  const genreList  = GENRES[kind]
  const genreParam = Number(searchParams.get('genre'))
  // A genre that doesn't exist for this kind (a series genre on films) is ignored
  const genre      = genreList.some(g => g.id === genreParam) ? genreParam : null
  const yearParam  = Number(searchParams.get('year'))
  const year       = Number.isInteger(yearParam) && yearParam >= MIN_YEAR && yearParam <= thisYear() + 1 ? yearParam : null

  const setParams = useCallback(changes => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, String(v))
      }
      return next
    }, { replace: true })
  }, [setSearchParams])
  const setSortMode   = mode => setParams({ sort: mode === 'popularity' ? null : mode })
  const setTypeFilter = type => setParams({ realm: type === 'Kdrama' ? null : type })
  // Switching kind drops a genre the other kind doesn't have
  const setKind = k => {
    const nextKind = k === 'movie' ? 'movie' : 'tv'
    const keepGenre = genre != null && GENRES[nextKind].some(g => g.id === genre)
    setParams({ kind: nextKind === 'movie' ? 'movie' : null, genre: keepGenre ? genre : null })
  }
  const setGenre = v => setParams({ genre: v })
  const setYear  = v => setParams({ year: v })
  const clearFilters = () => setParams({ genre: null, year: null })
  const filtersOn = genre != null || year != null
  // A shelf's "See all": the matching view in the grid below, scrolled to
  const seeAll = changes => {
    setParams({ ...changes, genre: null, year: null })
    requestAnimationFrame(() => {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      gridHeadRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      gridHeadRef.current?.focus({ preventScroll: true })
    })
  }
  const isCompact = useIsCompact()

  const view = useMemo(() => ({ kind, realm: typeFilter, sort: sortMode, genre, year }), [kind, typeFilter, sortMode, genre, year])
  const viewKey = `${kind}|${typeFilter}|${sortMode}|${genre ?? ''}|${year ?? ''}`

  // A first load that failed is retried by bumping `attempt`
  const [attempt, setAttempt] = useState(0)
  // What's loaded, for one view (key + attempt). A view that doesn't match
  // the current one renders as loading, so a filter change never shows the
  // previous view's titles under the new heading.
  const [state, setState] = useState(() => {
    const snap = readSnapshot(viewKey)
    return snap
      ? { key: viewKey, attempt: 0, items: snap.items, cursors: snap.cursors || {}, status: 'ready', more: 'idle', scrollY: snap.scrollY }
      : EMPTY_VIEW
  })
  const current = state.key === viewKey && state.attempt === attempt ? state : EMPTY_VIEW
  const { items, status, more } = current

  // Bumped whenever a load starts or the view changes: a response that
  // arrives for an older run is dropped instead of landing in the new view
  const runRef = useRef(0)
  const abortRef = useRef(null)
  const stateRef = useRef(state)
  const scrollRef = useRef(0)
  const startedRef = useRef(false)
  const topRef = useRef(null)
  const gridHeadRef = useRef(null)
  const [announce, setAnnounce] = useState('')
  useLayoutEffect(() => { stateRef.current = state }, [state])

  // ── First page(s) of a view ────────────────────────────────────────────────
  useEffect(() => {
    const s = stateRef.current
    // "Show more" for this view uses this controller; leaving the view or
    // the page cancels whatever it has in flight
    const controller = new AbortController()
    abortRef.current = controller
    // Already loaded (restored for Back, or flicked away and back before
    // the other view loaded): nothing to fetch
    if (s.key === viewKey && s.attempt === attempt && s.status !== 'loading') return () => controller.abort()
    const run = ++runRef.current
    let cancelled = false
    const start = async () => {
      startedRef.current = true
      try {
        const res = await loadBatch(view, { items: [], cursors: {} }, controller.signal)
        if (cancelled || run !== runRef.current) return
        const failedEmpty = res.failed && !res.items.length
        setState({
          key: viewKey, attempt, items: res.items, cursors: res.cursors,
          status: failedEmpty ? 'error' : 'ready', more: res.failed && !failedEmpty ? 'error' : 'idle',
        })
      } catch (err) {
        if (isAbort(err) || cancelled || run !== runRef.current) return
        console.error('Browse load error:', err)
        setState({ key: viewKey, attempt, items: [], cursors: {}, status: 'error', more: 'idle' })
      }
    }
    // The first load waits only a tick (React's dev double-mount cancels the
    // throwaway one before it sends anything); a filter change waits a
    // moment so tabs flicked past never fetch.
    const timer = setTimeout(start, startedRef.current ? SWITCH_DELAY : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [view, viewKey, attempt])

  // ── Show more ──────────────────────────────────────────────────────────────
  const busyRef = useRef(false)
  const showMore = useCallback(async () => {
    const s = stateRef.current
    if (busyRef.current || s.key !== viewKey || s.status !== 'ready') return
    busyRef.current = true
    const signal = abortRef.current?.signal || new AbortController().signal
    // Results only land on the exact list they extend: never on another
    // view, a retried load or a list that has changed meanwhile
    const update = fn => setState(p => (p.key === s.key && p.attempt === s.attempt && p.items === s.items ? fn(p) : p))
    update(p => ({ ...p, more: 'loading' }))
    try {
      const res = await loadBatch(view, s, signal)
      update(p => ({ ...p, items: res.items, cursors: res.cursors, more: res.failed ? 'error' : 'idle' }))
      if (!signal.aborted) setAnnounce(res.added ? `Loaded ${res.added} more. Showing ${res.items.length}.` : res.failed ? '' : 'No more titles.')
    } catch (err) {
      if (!isAbort(err)) console.error('Browse show-more error:', err)
      update(p => ({ ...p, more: isAbort(err) ? 'idle' : 'error' }))
    } finally {
      busyRef.current = false
    }
  }, [view, viewKey])

  const retryLoad = () => {
    memorySnapshot = null
    try { sessionStorage.removeItem(SNAPSHOT_KEY) } catch { /* ignore */ }
    setAttempt(a => a + 1)
  }

  // ── Back restore: remember the list and where the page was scrolled ───────
  useEffect(() => {
    const onScroll = () => { scrollRef.current = window.scrollY }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useLayoutEffect(() => () => {
    const s = stateRef.current
    if (s.status !== 'ready' || !s.items.length) return
    writeSnapshot({ key: s.key, at: Date.now(), items: s.items, cursors: s.cursors, scrollY: scrollRef.current })
  }, [])
  // Back to a restored list: put the scroll where it was (the realm's own
  // scroll memory does this too while it remembers the entry; this covers a
  // reload in between)
  const restoredScroll = useRef(state.status === 'ready' ? state.scrollY : null)
  useLayoutEffect(() => {
    const y = restoredScroll.current
    restoredScroll.current = null
    if (navType === 'POP' && y > 0) window.scrollTo({ top: y, behavior: 'instant' })
  }, [navType])

  const filterDef  = TYPE_FILTERS.find(f => f.key === typeFilter)
  const tColor     = filterDef?.color || C.primary
  const activeMode = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const loading    = status === 'loading'
  const allDone    = (filterDef?.countries || []).every(c => current.cursors[c]?.done)
  const canShowMore = status === 'ready' && !allDone
  const noun       = kind === 'movie' ? 'films' : 'dramas'
  const offline    = typeof navigator !== 'undefined' && navigator.onLine === false
  const genreLabel = genre != null ? genreList.find(g => g.id === genre)?.label : null
  const yearOptions = useMemo(() => {
    const out = []
    for (let y = thisYear(); y >= MIN_YEAR; y--) out.push({ value: y, label: String(y) })
    return out
  }, [])

  return (
    <div className="mid-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .mid-br-select option { background: ${C.surface}; color: ${C.text}; }
        .mid-br-select:hover { border-color: ${C.gold}99 !important; }
        .mid-br-spin { animation: mid-br-turn .9s linear infinite; }
        @keyframes mid-br-turn { to { transform: rotate(360deg); } }
        .mid-br-more { transition: transform .25s cubic-bezier(.16,1,.3,1), box-shadow .25s, background .25s; }
        .mid-br-more:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 0 26px ${C.gold}33 !important; }
        .mid-br-top:hover { background: rgba(21,35,46,0.95) !important; }
        @media (prefers-reduced-motion: reduce) {
          .mid-br-spin { animation-duration: 2.4s; }
          .mid-br-more, .mid-br-top { transition: none !important; }
        }
      `}</style>

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        ref={topRef}
        tabIndex={-1}
        role="group"
        aria-label="Sort dramas"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26, outline: 'none',
          background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box', outline: 'none',
          background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {SORT_MODES.map(mode => (
          <SortTab
            key={mode.key} mode={mode}
            active={sortMode === mode.key}
            onClick={() => setSortMode(mode.key)}
            isCompact={isCompact}
          />
        ))}
      </div>

      {/* ── Series / Films ── */}
      {isCompact && (
        <div style={{ marginBottom: 14 }}>
          <KindToggle kind={kind} onChange={setKind} isCompact label="Browse series or films" />
        </div>
      )}

      {/* ── Realm (country) filter row — single scrollable line on mobile ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isCompact ? 14 : 16, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Realm</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div
          role="group"
          aria-label="Filter by realm"
          className={isCompact ? 'hide-scroll' : undefined}
          style={{
            display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, flex: 1,
            flexWrap: isCompact ? 'nowrap' : 'wrap',
            overflowX: isCompact ? 'auto' : 'visible',
            // room so focus rings and glows aren't clipped by the scroller
            padding: isCompact ? '5px 4px' : 0, margin: isCompact ? '-5px -4px' : 0,
          }}
        >
          {TYPE_FILTERS.map(f => (
            <TypePill key={f.key} filter={f} active={typeFilter === f.key} onClick={() => setTypeFilter(f.key)} isCompact={isCompact} />
          ))}
        </div>
        {!isCompact && <KindToggle kind={kind} onChange={setKind} label="Browse series or films" />}
      </div>

      {/* ── Genre + year ── */}
      <div role="group" aria-label="More filters" style={isCompact ? {
        display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 8, marginBottom: 18,
      } : {
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22, flexWrap: 'wrap',
      }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Refine</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div style={isCompact ? { minWidth: 0 } : { width: 210 }}>
          <FilterSelect
            label="Genre" anyLabel="All genres" isCompact={isCompact}
            value={genre} onChange={setGenre}
            options={genreList.map(g => ({ value: g.id, label: g.label }))}
          />
        </div>
        <div style={isCompact ? { minWidth: 0 } : { width: 140 }}>
          <FilterSelect
            label="Year" anyLabel="Any year" isCompact={isCompact}
            value={year} onChange={setYear}
            options={yearOptions}
          />
        </div>
        {filtersOn && (
          <button
            type="button"
            onClick={clearFilters}
            style={{
              gridColumn: isCompact ? '1 / -1' : undefined, justifySelf: isCompact ? 'start' : undefined,
              display: 'inline-flex', alignItems: 'center', gap: 7,
              minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
              color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Clear filters
          </button>
        )}
      </div>

      {/* ── Ready-made shelves (no genre / year chosen) ── */}
      {!filtersOn && <BrowseShelves realm={typeFilter} onSeeAll={seeAll} isCompact={isCompact} />}

      {/* ── Heading + counts, over a knot rule ── */}
      <div ref={gridHeadRef} tabIndex={-1} style={{ marginBottom: isCompact ? 22 : 30, outline: 'none', scrollMarginTop: 'calc(84px + env(safe-area-inset-top, 0px))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
            <div style={{ minWidth: 0 }}>
              <h2 style={{
                fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
                letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
                textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>{activeMode.label}</h2>
              <div style={{ marginTop: 4, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textMuted, overflowWrap: 'anywhere' }}>
                {filterDef?.label} {kind === 'movie' ? 'films' : 'series'}
                {genreLabel ? ` · ${genreLabel}` : ''}
                {year ? ` · ${year}` : ''}
              </div>
            </div>
          </div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
          }}>
            {loading ? (
              <span role="status" style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Fetching realm…</span>
            ) : status === 'ready' && items.length > 0 ? (
              <>
                <span>Showing <span style={{ color: tColor, fontWeight: 700 }}>{items.length.toLocaleString()}</span></span>
                {allDone && (
                  <>
                    <span aria-hidden="true" style={dot} />
                    <span>all loaded</span>
                  </>
                )}
              </>
            ) : null}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
      </div>

      {/* ── Grid ── */}
      {(loading || items.length > 0) && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
          gap: isCompact ? '18px 10px' : '28px 18px',
          marginBottom: 32,
        }}>
          {loading
            ? Array.from({ length: isCompact ? 9 : 18 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map(item => (
                <DramaCard key={item.id} item={item} kind={kind} isCompact={isCompact} />
              ))
          }
        </div>
      )}

      {/* Screen readers hear how many a "Show more" added */}
      <div aria-live="polite" style={srOnly}>{announce}</div>

      {/* ── First load failed ── */}
      {status === 'error' && (
        <BrowseError
          text={offline ? 'You’re offline.' : `Couldn’t reach TMDB to load these ${noun}.`}
          detail={offline ? 'Lists you’ve already browsed on this device still open. Try again once you’re back online.' : null}
          onRetry={retryLoad}
          isCompact={isCompact}
        />
      )}

      {/* ── Empty state ── */}
      {status === 'ready' && items.length === 0 && more !== 'error' && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(21,35,46,0.5), rgba(14,24,32,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <SerpentEmblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No sagas wash ashore from these waters.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em', flexShrink: 1 }}>
            No {noun} match these filters
          </div>
          {filtersOn && (
            <button type="button" onClick={clearFilters} style={{
              fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
              color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}66`, borderRadius: 999,
              padding: '0 24px', minHeight: 44, cursor: 'pointer',
            }}>Clear filters</button>
          )}
        </div>
      )}

      {/* ── A later page failed: keep what's shown, offer Retry ── */}
      {status === 'ready' && items.length > 0 && more === 'error' && (
        <BrowseError
          text={offline ? 'You’re offline — couldn’t load more.' : `Couldn’t load more ${noun}.`}
          onRetry={showMore}
          isCompact={isCompact}
          compact
        />
      )}

      {/* ── Show more ── */}
      {canShowMore && items.length > 0 && more !== 'error' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0 56px' }}>
          <button
            type="button"
            className="mid-br-more"
            onClick={showMore}
            disabled={more === 'loading'}
            aria-busy={more === 'loading'}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              minHeight: 48, minWidth: isCompact ? '100%' : 260, padding: '0 28px', boxSizing: 'border-box',
              borderRadius: 999, cursor: more === 'loading' ? 'wait' : 'pointer',
              fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
              color: C.gold,
              background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}24, transparent 65%), rgba(9,16,21,0.75)`,
              border: `1px solid ${C.gold}66`,
              boxShadow: `0 0 18px ${C.gold}1c, inset 0 1px 0 rgba(255,255,255,0.05)`,
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            {more === 'loading' ? <><Spinner /> Loading…</> : <>Show more {noun}</>}
          </button>
          <span style={{ fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em' }}>
            Showing {items.length.toLocaleString()}
          </span>
        </div>
      )}

      {/* ── End of results ── */}
      {status === 'ready' && allDone && items.length > 0 && more !== 'error' && (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
          padding: '28px 0 64px', textAlign: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
            <SerpentEmblem size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
          </div>
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
            End of the Realm, where the serpent’s sea begins.
          </div>
        </div>
      )}

      <BackToTop targetRef={topRef} isCompact={isCompact} />
    </div>
  )
}
