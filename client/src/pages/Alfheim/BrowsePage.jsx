// client/src/pages/Alfheim/BrowsePage.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { anilistFetchCached } from '../../utils/anilistClient'
import { detectAnimeFormat, getCardCover } from '../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../utils/display'
import { C, FONT, FORMAT_COLOR } from './theme'
import { ElvenStar, Filigree, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { infoTo, linkReset } from './infoLink'
import QuickMenu, { InListChip } from './QuickMenu'
import { useListStatus } from './listStore'

// Browse pages are kept in memory for 15 minutes, so flipping between sort
// tabs and formats doesn't spend AniList's ~30-a-minute budget again.
const BROWSE_TTL = 15 * 60 * 1000

const PER_PAGE  = 25
const PAGE_SIZE = 24
const RADIUS    = 12
// Flicking through tabs: a tab only starts loading once it has been open
// this long, so tabs passed on the way don't spend requests
const TAB_SETTLE_MS = 220

// Runes: Wunjo (joy, now showing), Tiwaz (glory), Thurisaz (force of the
// crowd), Naudiz (the waiting need).
const SORT_MODES = [
  { key: 'airing',     label: 'Currently Airing', short: 'Airing',    rune: 'ᚹ', sort: 'POPULARITY_DESC', status: 'RELEASING' },
  { key: 'toprated',   label: 'Top Rated',        short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC',      statusNot: 'NOT_YET_RELEASED' },
  { key: 'popularity', label: 'Most Popular',     short: 'Popular',   rune: 'ᚦ', sort: 'POPULARITY_DESC', statusNot: 'NOT_YET_RELEASED' },
  { key: 'upcoming',   label: 'Upcoming',         short: 'Upcoming',  rune: 'ᚾ', sort: 'POPULARITY_DESC', status: 'NOT_YET_RELEASED' },
]

const FORMAT_FILTERS = [
  { key: 'all',     label: 'All',     color: C.silver,               formats: null },
  { key: 'tv',      label: 'Series',  color: FORMAT_COLOR.Series,    formats: ['TV', 'TV_SHORT', 'ONA'] },
  { key: 'movie',   label: 'Movie',   color: FORMAT_COLOR.Movie,     formats: ['MOVIE'] },
  { key: 'ova',     label: 'OVA',     color: FORMAT_COLOR.OVA,       formats: ['OVA'] },
  { key: 'special', label: 'Special', color: FORMAT_COLOR.Special,   formats: ['SPECIAL'] },
]

const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large }
  format
  status
  averageScore
  popularity
  episodes
  genres
  startDate { year }
`

function buildQuery(sortKey, formatKey, page) {
  const mode    = SORT_MODES.find(m => m.key === sortKey)
  const filter  = FORMAT_FILTERS.find(f => f.key === formatKey)
  const sort    = mode?.sort || 'POPULARITY_DESC'
  const formats = filter?.formats || null
  const formatClause = formats ? `format_in: [${formats.join(',')}]` : ''
  const statusClause = mode?.status
    ? `status: ${mode.status}`
    : mode?.statusNot
      ? `status_not: ${mode.statusNot}`
      : ''

  return {
    query: `
      query ($page: Int) {
        Page(page: $page, perPage: ${PER_PAGE}) {
          pageInfo { hasNextPage }
          media(
            type: ANIME
            format_not_in: [MUSIC]
            sort: [${sort}]
            isAdult: false
            ${statusClause}
            ${formatClause}
          ) { ${MEDIA_FIELDS} }
        }
      }
    `,
    variables: { page },
  }
}

function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

function formatScore(score) {
  if (!score) return null
  return (score / 10).toFixed(1)
}

// ── UI atoms ──────────────────────────────────────────────────────────────────

const EASE = 'cubic-bezier(.16,1,.3,1)'

const placeholder = (size = 30) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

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

function AnimeCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const format   = detectAnimeFormat(item)
  const fColor   = FORMAT_COLOR[format] || C.primary
  const title    = getTitle(item)
  const cover    = getCardCover(item)
  const score    = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0
  const year     = item.startDate?.year || null
  const inList   = useListStatus(item.id)

  // The ⋯ menu is the link's sibling, so using it never opens the title
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column',
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
      }}
    >
    <Link
      to={infoTo(item.id)}
      aria-label={inList ? `${title}, in your list: ${inList}` : title}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        ...linkReset,
        minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column', flex: 1,
      }}
    >
      <div style={{ position: 'relative' }}>
        {/* hover glow: a separate layer so only its opacity animates */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${fColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .3s ease',
        }} />
        <div style={{
          position: 'relative', aspectRatio: '2 / 3', background: C.surface, borderRadius: RADIUS,
          border: `1px solid ${hovered ? fColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {cover
            ? <img {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 140px' : '(max-width: 1100px) 22vw, 200px')} alt="" loading="lazy" style={{
                width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
              }} />
            : placeholder(isCompact ? 26 : 34)
          }
          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 28%, transparent 62%, rgba(7,11,22,0.7))' }} />
          <PosterBadge color={fColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{format}</PosterBadge>
          <InListChip anilistId={item.id} compact={isCompact} style={{ top: isCompact ? 30 : 33, left: 8 }} />
          {hasScore && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              ★ {score}
            </PosterBadge>
          )}
          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${fColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
            <Filigree color={fColor} size={isCompact ? 10 : 13} opacity={0.9} />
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
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && item.episodes > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.episodes > 0 && (
            <span style={{ fontSize: 10, color: fColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
              {item.episodes} ep{item.episodes === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>
    </Link>
    <QuickMenu media={item} style={{ position: 'absolute', top: 0, right: 0 }} />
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
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(242,207,126,0.08), rgba(242,207,126,0.02))`,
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

function FormatPill({ filter, active, onClick, isCompact }) {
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
        minHeight: isCompact ? 44 : 36, padding: isCompact ? '0 16px' : '0 16px',
        borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 10.5, fontWeight: 600,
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

// ── Loading ───────────────────────────────────────────────────────────────────

// Fetches up to `count` pages from `startPage`. Stops at the last page or at
// a failure; anything that arrived before a failure is kept. `isStale` says
// the user has moved to another tab: no further page is requested then.
async function fetchPages(sortKey, formatKey, startPage, count, isStale = () => false) {
  const items = []
  let page = startPage
  let exhausted = false
  let failed = false
  for (let i = 0; i < count; i++) {
    if (isStale()) break
    const { query, variables } = buildQuery(sortKey, formatKey, page)
    const data = await anilistFetchCached(query, variables, { ttl: BROWSE_TTL })
    if (!data) { failed = true; break }
    items.push(...(data.Page?.media || []))
    // Advance even if every item turns out to be a duplicate, or the same
    // page is refetched forever
    page += 1
    if (!(data.Page?.pageInfo?.hasNextPage ?? false)) { exhausted = true; break }
  }
  return { items, nextPage: page, exhausted, failed }
}

// Appends new items with a cover, skipping ids already in the pool.
function mergeItems(pool, items) {
  const seen = new Set(pool.map(i => i.id))
  const fresh = items.filter(i => {
    if (seen.has(i.id) || getCardCover(i) === '') return false
    seen.add(i.id)
    return true
  })
  return fresh.length ? [...pool, ...fresh] : pool
}

// The last few lists browsed stay in memory for the tab's lifetime, so Back
// from a title finds the same items (and page height) straight away.
const memory = new Map()
const MEMORY_LIMIT = 6

function initialState(key) {
  const saved = memory.get(key)
  if (saved) return { ...saved, loading: false, expanding: false, error: false }
  return { key, pool: [], nextPage: 1, exhausted: false, visibleCount: PAGE_SIZE, loading: true, expanding: false, error: false }
}

function remember(st) {
  memory.delete(st.key)
  memory.set(st.key, { key: st.key, pool: st.pool, nextPage: st.nextPage, exhausted: st.exhausted, visibleCount: st.visibleCount })
  if (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value)
}

const validSort   = v => (SORT_MODES.some(m => m.key === v) ? v : 'airing')
const validFormat = v => (FORMAT_FILTERS.some(f => f.key === v) ? v : 'all')

// ── Main ──────────────────────────────────────────────────────────────────────

export default function BrowsePage() {
  usePageTitle('Browse · Alfheim')
  // Sort and format live in the URL (?browse=…&format=…), so Back restores them
  const [searchParams, setSearchParams] = useSearchParams()
  const sortMode     = validSort(searchParams.get('browse'))
  const formatFilter = validFormat(searchParams.get('format'))
  const isCompact = useIsCompact()

  const setParam = (name, value) => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    next.set(name, value)
    return next
  }, { replace: true })
  const setSortMode     = mode => setParam('browse', mode)
  const setFormatFilter = f    => setParam('format', f)

  const key = `${sortMode}__${formatFilter}`
  const [st, setSt] = useState(() => initialState(key))
  // A new sort/format starts from its own (possibly remembered) state
  if (st.key !== key) setSt(initialState(key))

  // Which sort/format is on screen (for requests that outlive their tab),
  // and which one is loading more right now
  const activeKey  = useRef(key)
  const fetching   = useRef(null)
  const firstLoad  = useRef(true)
  useEffect(() => { activeKey.current = key }, [key])

  useEffect(() => {
    if (!st.loading && st.pool.length) remember(st)
  }, [st])

  // First two pages for this sort/format (also re-run by Retry). After the
  // first load it waits a moment, so a tab the user only passes through
  // never sends a request; leaving mid-load stops before the next page.
  useEffect(() => {
    if (!st.loading || st.key !== key) return
    let cancelled = false
    const delay = firstLoad.current ? 0 : TAB_SETTLE_MS
    firstLoad.current = false
    const timer = setTimeout(() => {
      fetchPages(sortMode, formatFilter, 1, 2, () => cancelled).then(res => {
        if (cancelled) return
        setSt(s => (s.key !== key ? s : {
          ...s,
          pool:      mergeItems([], res.items),
          nextPage:  res.nextPage,
          exhausted: res.exhausted,
          loading:   false,
          // Page 1 arrived but page 2 failed: no error yet, the scroll retries it
          error:     res.failed && res.items.length === 0,
        }))
      })
    }, delay)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [st.loading, st.key, key, sortMode, formatFilter])

  const expandPool = useCallback(async (fromPage) => {
    if (fetching.current === key) return
    fetching.current = key
    setSt(s => (s.key !== key ? s : { ...s, expanding: true, error: false }))
    const res = await fetchPages(sortMode, formatFilter, fromPage, 1, () => activeKey.current !== key)
    if (fetching.current === key) fetching.current = null
    // A reply for a tab the user has left is dropped
    setSt(s => (s.key !== key ? s : {
      ...s,
      expanding: false,
      pool:      mergeItems(s.pool, res.items),
      nextPage:  res.failed ? s.nextPage : res.nextPage,
      exhausted: res.exhausted,
      // A failure keeps what's loaded and offers Retry; it never ends the list
      error:     res.failed,
    }))
  }, [sortMode, formatFilter, key])

  const onSentinelVisible = useCallback(() => {
    if (st.loading) return
    if (!st.exhausted && !st.error && st.pool.length - st.visibleCount < 48) expandPool(st.nextPage)
    setSt(s => {
      const v = Math.min(s.visibleCount + PAGE_SIZE, s.pool.length)
      return v === s.visibleCount ? s : { ...s, visibleCount: v }
    })
  }, [st, expandPool])

  const retryFirst = () => setSt(s => ({ ...s, loading: true, error: false }))
  const retryMore  = () => expandPool(st.nextPage)

  const { loading, expanding, error, pool } = st
  const poolSize     = pool.length
  const displayed    = pool.slice(0, st.visibleCount)
  const activeFilter = FORMAT_FILTERS.find(f => f.key === formatFilter)
  const activeColor  = activeFilter?.color || C.primary
  const activeMode   = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const hasMore      = !loading && (st.visibleCount < poolSize || (!st.exhausted && !error))

  return (
    <div className="alf-section" style={{ width: '100%', minWidth: 0 }}>

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        role="group"
        aria-label="Sort anime"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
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

      {/* ── Format filter row — single scrollable line on mobile ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isCompact ? 18 : 22, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Format</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div
          role="group"
          aria-label="Filter by format"
          className={isCompact ? 'hide-scroll' : undefined}
          style={{
            display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, flex: 1,
            flexWrap: isCompact ? 'nowrap' : 'wrap',
            overflowX: isCompact ? 'auto' : 'visible',
            // room so focus rings and glows aren't clipped by the scroller
            padding: isCompact ? '5px 4px' : 0, margin: isCompact ? '-5px -4px' : 0,
          }}
        >
          {FORMAT_FILTERS.map(f => (
            <FormatPill key={f.key} filter={f} active={formatFilter === f.key} onClick={() => setFormatFilter(f.key)} isCompact={isCompact} />
          ))}
        </div>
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
                <span><span style={{ color: activeColor, fontWeight: 700 }}>{displayed.length}</span> shown</span>
                <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />
                <span><span style={{ color: C.textMuted, fontWeight: 700 }}>{poolSize.toLocaleString()}</span> loaded</span>
                {expanding && (
                  <>
                    <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />
                    <span style={{ color: C.gold, opacity: 0.75 }}>expanding…</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        <BusyNote active={loading || expanding} style={{ marginTop: 14 }} />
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
          : displayed.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)
        }
      </div>

      {/* ── Failed before anything loaded ── */}
      {!loading && error && poolSize === 0 && (
        <ErrorNotice
          message="AniList could not be reached. These titles did not load."
          onRetry={retryFirst}
          compact={isCompact}
        />
      )}

      {/* ── Empty state ── */}
      {!loading && !error && poolSize === 0 && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.5), rgba(14,21,38,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <ElvenStar size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No tales shine beneath these stars.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
            No titles found for this combination
          </div>
        </div>
      )}

      {/* ── Infinite scroll sentinel ── */}
      {!loading && hasMore && <ScrollSentinel key={`${poolSize}-${expanding}`} onVisible={onSentinelVisible} />}

      {/* ── Loading more failed: keep what's shown, offer Retry ── */}
      {!loading && error && !hasMore && poolSize > 0 && (
        <InlineError message="Couldn’t load more titles from AniList." onRetry={retryMore} style={{ margin: '0 0 64px' }} />
      )}

      {/* ── End of results ── */}
      {!loading && !error && !hasMore && poolSize > 0 && (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
          padding: '28px 0 64px', textAlign: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
            <ElvenStar size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
          </div>
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
            Here ends the realm.
          </div>
        </div>
      )}
    </div>
  )
}
