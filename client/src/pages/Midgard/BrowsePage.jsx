// client/src/pages/Midgard/BrowsePage.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { withCache } from '../../utils/apiCache'
import { detectDramaType, BLOCKED_GENRES } from '../../utils/tmdbSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { SerpentEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, cardLabel } from './entryShared'
import { tmdbPosterProps } from '../../utils/display'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMyList } from './myListStore'
import { ListStatusChip, QuickMenu } from './QuickActions'
import KindToggle from './KindToggle'

const TMDB_BASE = '/api/tmdb'


// Shared with search: Animation, Reality, Talk Show, News. Soap (10766) is
// allowed — TMDB tags many long-running dramas with it.
// Pages are loaded per origin country: a couple up front, more on scroll.
const INITIAL_PAGES   = 2
const EXPAND_PAGES    = 2
const PAGE_SIZE       = 24
const MAX_TMDB_PAGES  = 500
const RADIUS          = 12
const PAGE_TTL        = 15 * 60 * 1000 // discover pages, in memory only
const SNAPSHOT_TTL    = 15 * 60 * 1000 // what Back restores
// A tab switch waits this long before fetching, so flicking through tabs
// doesn't fire requests for tabs the user has already left
const SWITCH_DELAY    = 180
// Expansions in a row that add no new cards before the list counts as ended
// (TMDB's tail can be pages of titles that are all filtered out)
const MAX_EMPTY_EXPANSIONS = 3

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
  if (!item.poster_path) return false
  const type = getDramaType(item)
  if (!type) return false
  if (typeKey && type !== typeKey) return false
  if ((item.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) return false
  if (sortMode !== 'recent' && (item.vote_count || 0) < 10) return false
  return true
}

function dedupeById(items) {
  const seen = new Set()
  return items.filter(item => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

// Films are matched on origin country AND original language (TMDB tags many
// foreign co-productions with an Asian origin country).
const FILM_LANGUAGE = { KR: 'ko', CN: 'zh', TW: 'zh', HK: 'cn', JP: 'ja' }

function getSortParam(sortMode, kind = 'tv') {
  if (sortMode === 'toprated')    return 'vote_average.desc'
  if (sortMode === 'recent')      return kind === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc'
  if (sortMode === 'mostwatched') return 'vote_count.desc'
  return 'popularity.desc'
}

function getExtraParams(sortMode, kind = 'tv') {
  const dateField = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
  if (sortMode === 'recent') {
    // Local dates, not UTC, so today's premieres count from local midnight.
    const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const cutoff = day(new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000))
    const today = day(new Date())
    // No vote minimum here: new dramas have few votes. Upcoming ones are left out.
    return `&${dateField}.gte=${cutoff}&${dateField}.lte=${today}`
  }
  // Skip barely-voted titles that isValidItem would drop anyway, so TMDB's
  // page count ends where the usable titles do
  if (sortMode === 'toprated') return '&vote_count.gte=50'
  return '&vote_count.gte=10'
}

// One discover page, cached in memory for a while (never persisted).
// Rejects on failure so callers can tell an error from an empty page.
// `signal` aborts the request when the user leaves that tab (an aborted
// request rejects and is never cached).
function fetchDiscoverPage(country, sortMode, page, signal, kind = 'tv') {
  const film = kind === 'movie'
  const url =
    `${TMDB_BASE}?path=discover/${film ? 'movie' : 'tv'}` +
    `&with_origin_country=${country}` +
    (film && FILM_LANGUAGE[country] ? `&with_original_language=${FILM_LANGUAGE[country]}` : '') +
    `&sort_by=${getSortParam(sortMode, kind)}` +
    `${getExtraParams(sortMode, kind)}` +
    `&page=${page}`
  return withCache(`tmdb:browse:${url}`, PAGE_TTL, async () => {
    const r = await fetch(url, { signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const d = await r.json()
    return { results: d.results || [], totalPages: d.total_pages || 0 }
  })
}

// Loads `count` pages for one country starting at `startPage`. Stops at the
// first failed page (so a retry resumes there) or at the last page TMDB has.
async function fetchCountryPages(country, sortMode, startPage, count, signal, kind) {
  const last = Math.min(startPage + count - 1, MAX_TMDB_PAGES)
  if (startPage > last) return { items: [], nextPage: startPage, exhausted: true, failed: false }
  const pages = Array.from({ length: last - startPage + 1 }, (_, i) => startPage + i)
  const settled = await Promise.allSettled(pages.map(p => fetchDiscoverPage(country, sortMode, p, signal, kind)))

  const items = []
  let nextPage = startPage, exhausted = false, failed = false
  for (let i = 0; i < settled.length; i++) {
    const res = settled[i]
    if (res.status === 'rejected') { failed = true; break }
    items.push(...res.value.results)
    nextPage = pages[i] + 1
    const lastPage = Math.min(res.value.totalPages || MAX_TMDB_PAGES, MAX_TMDB_PAGES)
    if (!res.value.results.length || pages[i] >= lastPage) { exhausted = true; break }
  }
  return { items, nextPage, exhausted, failed }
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

// The last Browse state, so Back from a drama restores the same list (and
// the scroll position, which needs the same rows) without refetching.
let browseSnapshot = null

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

// ── Load failure with Retry ───────────────────────────────────────────────────
function BrowseError({ text, onRetry, isCompact, compact = false }) {
  return (
    <div role="alert" style={{
      position: 'relative', borderRadius: 16,
      padding: compact ? '22px 20px 40px' : isCompact ? '40px 20px' : '56px 24px', textAlign: 'center',
      background: compact ? 'transparent' : 'linear-gradient(180deg, rgba(21,35,46,0.5), rgba(14,24,32,0.4))',
      border: compact ? 'none' : `1px solid ${C.red}33`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
    }}>
      {!compact && <Filigree color={C.red} size={12} opacity={0.4} />}
      {!compact && <RuneStone rune="ᚺ" color={C.red} size={isCompact ? 34 : 40} />}
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 17 : 19, color: C.textMuted, lineHeight: 1.4 }}>
        {text}
      </div>
      <button type="button" onClick={onRetry} style={{
        fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none', borderRadius: 999,
        padding: '0 28px', minHeight: 44, cursor: 'pointer', boxShadow: `0 0 18px ${C.gold}2e`,
      }}>Retry</button>
    </div>
  )
}

// ── Infinite scroll sentinel ──────────────────────────────────────────────────
function ScrollSentinel({ onVisible }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting) onVisible() },
      { rootMargin: '600px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [onVisible])

  return <div ref={ref} style={{ height: '1px' }} />
}

const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

const dot = { width: 3, height: 3, borderRadius: '50%', background: C.textDim }

// ── Main BrowsePage ───────────────────────────────────────────────────────────
const SORT_KEYS = new Set(SORT_MODES.map(m => m.key))
const TYPE_KEYS = new Set(TYPE_FILTERS.map(f => f.key))

export default function BrowsePage() {
  usePageTitle('Browse · Midgard')
  // Sort and realm live in the URL (?sort=&realm=) so Back restores them
  const [searchParams, setSearchParams] = useSearchParams()
  const sortParam  = searchParams.get('sort')
  const realmParam = searchParams.get('realm')
  const sortMode   = SORT_KEYS.has(sortParam) ? sortParam : 'popularity'
  const typeFilter = TYPE_KEYS.has(realmParam) ? realmParam : 'Kdrama'
  // Series (default) or films (?kind=movie)
  const kind       = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'
  const setParam = useCallback((name, value) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (value == null) next.delete(name)
      else next.set(name, value)
      return next
    }, { replace: true })
  }, [setSearchParams])
  const setSortMode   = mode => setParam('sort', mode)
  const setTypeFilter = type => setParam('realm', type)
  const setKind       = k => setParam('kind', k === 'movie' ? 'movie' : null)
  const isCompact = useIsCompact()

  const pool         = useRef([])
  const nextPageMap   = useRef({})
  const exhaustedMap  = useRef({})
  const currentKey    = useRef('')
  const visibleCountRef = useRef(PAGE_SIZE)
  // Aborts the in-flight requests of a tab the user has left
  const abortRef      = useRef(null)
  const firstLoad     = useRef(true)
  // Expansions in a row that brought no new cards (see MAX_EMPTY_EXPANSIONS)
  const emptyStreak   = useRef(0)

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [loading,      setLoading]      = useState(true)
  const [poolReady,    setPoolReady]    = useState(false)
  const [expanding,    setExpanding]    = useState(false)
  const [poolSize,     setPoolSize]     = useState(0)
  // Errors are tracked apart from "no titles": a failed first load shows an
  // error + Retry; a failed later page keeps what's loaded and offers Retry
  // without marking the list as ended.
  const [loadError,    setLoadError]    = useState(false)
  const [moreError,    setMoreError]    = useState(false)
  const [attempt,      setAttempt]      = useState(0)

  useEffect(() => { visibleCountRef.current = visibleCount }, [visibleCount])

  // Fetches the next `pagesPerCountry` pages for every country that still has
  // some, merges the new titles into the pool. Resolves { failed, added }.
  const loadMore = useCallback(async (pagesPerCountry) => {
    const key = currentKey.current
    const signal = abortRef.current?.signal
    // Capture this filter's maps so late writes can't land in a newer filter's maps
    const exhausted = exhaustedMap.current
    const nextPages = nextPageMap.current
    const filterDef = TYPE_FILTERS.find(f => f.key === typeFilter)
    if (!filterDef) return { failed: false, added: 0 }
    const countries = filterDef.countries.filter(c => !exhausted[c])
    if (!countries.length) return { failed: false, added: 0 }

    const outcomes = await Promise.all(countries.map(country =>
      fetchCountryPages(country, sortMode, nextPages[country] || 1, pagesPerCountry, signal, kind)
    ))
    if (currentKey.current !== key || signal?.aborted) return { failed: false, added: 0 }

    let anyFailed = false
    const newRaw = []
    outcomes.forEach((o, i) => {
      const country = countries[i]
      nextPages[country] = o.nextPage
      if (o.exhausted) exhausted[country] = true
      if (o.failed) anyFailed = true
      newRaw.push(...o.items)
    })

    const existingIds = new Set(pool.current.map(i => i.id))
    const fresh = dedupeById(newRaw.filter(item => isValidItem(item, typeFilter, sortMode)))
      .filter(item => !existingIds.has(item.id))
    if (fresh.length > 0) {
      // Cards already on screen keep their places; the new batch is ranked
      // with the not-yet-shown rest and goes below them. (Re-sorting the
      // whole pool made multi-country realms like Chinese jump around.)
      const shown = Math.min(visibleCountRef.current, pool.current.length)
      pool.current = [
        ...pool.current.slice(0, shown),
        ...sortPool([...pool.current.slice(shown), ...fresh], sortMode),
      ]
      setPoolSize(pool.current.length)
    }
    return { failed: anyFailed, added: fresh.length }
  }, [typeFilter, sortMode, kind])

  // ── Build initial pool (or restore the one Back returns to) ───────────────
  useEffect(() => {
    const key = `${kind}__${typeFilter}__${sortMode}`
    currentKey.current = key
    const controller = new AbortController()
    abortRef.current = controller
    const isFirst = firstLoad.current
    firstLoad.current = false
    emptyStreak.current = 0

    const snap = browseSnapshot
    if (snap && snap.key === key && Date.now() - snap.at < SNAPSHOT_TTL && attempt === 0) {
      pool.current         = snap.pool
      nextPageMap.current  = { ...snap.nextPages }
      exhaustedMap.current = { ...snap.exhausted }
      setVisibleCount(snap.visibleCount)
      setPoolSize(snap.pool.length)
      setPoolReady(true)
      setExpanding(false)
      setLoadError(false)
      setMoreError(false)
      setLoading(false)
      return () => controller.abort()
    }

    pool.current         = []
    nextPageMap.current  = {}
    exhaustedMap.current = {}
    setVisibleCount(PAGE_SIZE)
    setPoolReady(false)
    setPoolSize(0)
    setExpanding(false)
    setLoadError(false)
    setMoreError(false)
    setLoading(true)

    const start = () => loadMore(INITIAL_PAGES)
      .then(({ failed }) => {
        if (currentKey.current !== key || controller.signal.aborted) return
        if (failed && pool.current.length === 0) setLoadError(true)
        else if (failed) setMoreError(true)
        setPoolReady(true)
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error('Browse load error:', err)
        if (currentKey.current === key) setLoadError(true)
      })
      .finally(() => {
        if (currentKey.current === key && !controller.signal.aborted) setLoading(false)
      })

    // The first load starts at once; a tab switch waits a moment, and both
    // the wait and any requests already sent are cancelled if the user moves
    // on to another tab (or leaves Browse) before they finish.
    let timer = 0
    if (isFirst) start()
    else timer = setTimeout(start, SWITCH_DELAY)
    return () => { clearTimeout(timer); controller.abort() }
  }, [sortMode, typeFilter, kind, attempt, loadMore])

  // Remember the list for Back (only once something has loaded)
  useEffect(() => {
    const refs = { pool, nextPageMap, exhaustedMap, currentKey, visibleCountRef }
    return () => {
      if (!refs.pool.current.length) return
      browseSnapshot = {
        key: refs.currentKey.current,
        at: Date.now(),
        pool: refs.pool.current,
        nextPages: { ...refs.nextPageMap.current },
        exhausted: { ...refs.exhaustedMap.current },
        visibleCount: refs.visibleCountRef.current,
      }
    }
  }, [])

  // ── Expand pool in background ─────────────────────────────────────────────
  const expandPool = useCallback(async () => {
    if (expanding || moreError) return
    const key = currentKey.current
    setExpanding(true)
    try {
      const { failed, added } = await loadMore(EXPAND_PAGES)
      if (currentKey.current === key) {
        if (failed) setMoreError(true)
        // Paging through nothing but filtered-out titles: call it the end
        emptyStreak.current = added > 0 || failed ? 0 : emptyStreak.current + 1
        if (emptyStreak.current >= MAX_EMPTY_EXPANSIONS) {
          for (const c of TYPE_FILTERS.find(f => f.key === typeFilter)?.countries || []) exhaustedMap.current[c] = true
        }
      }
    } catch (err) {
      console.error('Pool expansion error:', err)
      if (currentKey.current === key) setMoreError(true)
    } finally {
      if (currentKey.current === key) setExpanding(false)
    }
  }, [expanding, moreError, loadMore, typeFilter])

  const retryMore = () => { setMoreError(false) }
  const retryLoad = () => { browseSnapshot = null; setAttempt(a => a + 1) }

  // ── Infinite scroll ───────────────────────────────────────────────────────
  // Re-created when an expansion finishes, which re-arms the observer: if the
  // sentinel is still on screen it fires again straight away.
  const onSentinelVisible = useCallback(() => {
    if (!poolReady || loading) return
    const total = pool.current.length
    setVisibleCount(prev => Math.min(prev + PAGE_SIZE, total))
    const next = Math.min(visibleCountRef.current + PAGE_SIZE, total)
    if (next >= total - PAGE_SIZE * 2) {
      expandPool()
    }
  }, [poolReady, loading, expandPool])

  const filterDef    = TYPE_FILTERS.find(f => f.key === typeFilter)
  const tColor       = filterDef?.color || C.primary
  const activeMode   = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const displayed    = pool.current.slice(0, visibleCount)
  const allExhausted = filterDef
    ? filterDef.countries.every(c => exhaustedMap.current[c])
    : true
  const hasMore = poolReady && !loadError && (visibleCount < poolSize || !allExhausted)

  return (
    <div className="mid-section" style={{ width: '100%', minWidth: 0 }}>

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        role="group"
        aria-label="Sort dramas"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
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
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isCompact ? 18 : 22, minWidth: 0 }}>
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

      {/* ── Heading + counts, over a knot rule ── */}
      <div style={{ marginBottom: isCompact ? 22 : 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{activeMode.label}</h2>
          </div>
          <div aria-live="polite" style={{
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
          }}>
            {loading ? (
              <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Fetching realm…</span>
            ) : (
              <>
                <span><span style={{ color: tColor, fontWeight: 700 }}>{displayed.length}</span> shown</span>
                <span aria-hidden="true" style={dot} />
                <span><span style={{ color: C.textMuted, fontWeight: 700 }}>{poolSize.toLocaleString()}</span> loaded</span>
                {expanding && (
                  <>
                    <span aria-hidden="true" style={dot} />
                    <span style={{ color: C.gold, opacity: 0.75 }}>expanding…</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
      </div>

      {/* ── Grid ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
        marginBottom: 32,
      }}>
        {loading
          ? Array.from({ length: PAGE_SIZE }).map((_, i) => <SkeletonCard key={i} />)
          : displayed.map(item => (
              <DramaCard key={item.id} item={item} kind={kind} isCompact={isCompact} />
            ))
        }
      </div>

      {/* ── First load failed ── */}
      {!loading && loadError && (
        <BrowseError
          text={`Couldn’t reach TMDB to load these ${kind === 'movie' ? 'films' : 'dramas'}.`}
          onRetry={retryLoad}
          isCompact={isCompact}
        />
      )}

      {/* ── Empty state ── */}
      {!loading && !loadError && !moreError && !hasMore && poolSize === 0 && (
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
            No results found for this combination
          </div>
        </div>
      )}

      {/* ── Infinite scroll sentinel (paused while a page has failed) ── */}
      {!loading && hasMore && !moreError && <ScrollSentinel onVisible={onSentinelVisible} />}

      {/* ── A later page failed: keep what's shown, offer Retry ── */}
      {!loading && moreError && (
        <BrowseError
          text={poolSize > 0 ? 'Couldn’t load more dramas.' : 'Couldn’t reach TMDB to load these dramas.'}
          onRetry={retryMore}
          isCompact={isCompact}
          compact={poolSize > 0}
        />
      )}

      {/* ── End of results ── */}
      {!loading && poolReady && !hasMore && !moreError && poolSize > 0 && (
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
    </div>
  )
}
