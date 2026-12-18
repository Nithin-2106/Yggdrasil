// client/src/pages/Valhalla/BrowsePage.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { anilistFetchCached } from '../../utils/anilistClient'
import { detectMangaType as detectType } from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { ShieldEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { infoPath, apiPosterProps } from './links'
import { useUrlParams, pick } from './urlState'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useAuth } from '../../context/AuthContext'
import { useMangaList } from './listCache'
import { useListEntry } from './listIndex'
import { InListChip, QuickMenu } from './quickActions'

// Browse pages are kept in memory for 15 minutes, so flipping between sort
// tabs and formats doesn't spend AniList's ~30-a-minute budget again.
const BROWSE_TTL = 15 * 60 * 1000

// A tab not opened yet this visit waits this long before asking AniList, so
// flicking through tabs doesn't queue requests for ones the reader skips.
const SETTLE_MS = 250
const loadedTabs = new Set()

const PER_PAGE  = 25
const PAGE_SIZE = 24

// How far down each sort + realm the reader had revealed, for the tab's
// lifetime, so Back from an Info page renders that many cards again and the
// scroll restore can reach the spot. More pages are fetched on return when
// the first two don't cover it (up to MAX_RESTORE_PAGES).
const visibleMemory = new Map()
const MAX_RESTORE_PAGES = 12
const RADIUS    = 12

// Runes: Thurisaz (the force of the crowd), Tiwaz (glory), Fehu (wealth of
// readers), Naudiz (the newest need).
const SORT_MODES = [
  { key: 'trending', label: 'Trending',          short: 'Trending',  rune: 'ᚦ', sort: 'TRENDING_DESC'   },
  { key: 'toprated', label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC'      },
  { key: 'popular',  label: 'Most Popular',      short: 'Popular',   rune: 'ᚠ', sort: 'POPULARITY_DESC' },
  { key: 'recent',   label: 'Recently Released', short: 'Recent',    rune: 'ᚾ', sort: 'START_DATE_DESC' },
]

const TYPE_FILTERS = [
  { key: 'all',    label: 'All',    color: C.silver,          country: null },
  { key: 'manhwa', label: 'Manhwa', color: TYPE_COLOR.Manhwa, country: 'KR' },
  { key: 'manga',  label: 'Manga',  color: TYPE_COLOR.Manga,  country: 'JP' },
  { key: 'manhua', label: 'Manhua', color: TYPE_COLOR.Manhua, country: 'CN' },
]

const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  popularity
  chapters
  genres
  startDate { year }
`

function buildQuery(sortKey, typeKey, page) {
  const mode    = SORT_MODES.find(m => m.key === sortKey)
  const filter  = TYPE_FILTERS.find(f => f.key === typeKey)
  const sort    = mode?.sort || 'TRENDING_DESC'
  const country = filter?.country || null
  const countryFilter = country ? `countryOfOrigin: "${country}"` : ''
  // Recently Released relies on startDate for both sorting and meaning — titles with
  // no recorded start date must be excluded server-side, otherwise they sort to the
  // top of the list ahead of anything that actually has a date.
  const dateFilter = sortKey === 'recent' ? 'startDate_greater: 10000101' : ''

  return {
    query: `
      query ($page: Int) {
        Page(page: $page, perPage: ${PER_PAGE}) {
          pageInfo { hasNextPage }
          media(
            type: MANGA
            format_not_in: [NOVEL, MUSIC]
            sort: [${sort}]
            status_not: NOT_YET_RELEASED
            isAdult: false
            ${countryFilter}
            ${dateFilter}
          ) { ${MEDIA_FIELDS} }
        }
      }
    `,
    variables: { page },
  }
}

function typeColor(item) {
  return TYPE_COLOR[detectType(item)] || C.primary
}

function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

// Grid posters are 100–200px wide, so AniList's `large` cover (~230px) is
// the default; the srcset only fetches extraLarge on high-density screens.
function getCover(item) {
  return item.coverImage?.large || item.coverImage?.extraLarge || ''
}

function formatScore(score) {
  if (!score) return null
  return (score / 10).toFixed(1)
}

// A title only belongs in "Recently Released" if it actually has a start date —
// this is the client-side backstop for the server-side dateFilter above.
function isValidForSort(item, sortKey) {
  if (sortKey !== 'recent') return true
  return Boolean(item.startDate?.year)
}

// ── UI atoms ──────────────────────────────────────────────────────────────────

const EASE = 'cubic-bezier(.16,1,.3,1)'

const placeholder = (size = 30) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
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

function MangaCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type     = detectType(item)
  const tColor   = typeColor(item)
  const title    = getTitle(item)
  const cover    = getCover(item)
  const score    = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0
  const year     = item.startDate?.year || null

  const lift = hovered ? 'translateY(-8px)' : 'none'

  // The link and the ⋯ quick menu are siblings, so the menu never opens
  // the Info page
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        style={{
          color: 'inherit', textDecoration: 'none',
          minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
          display: 'flex', flexDirection: 'column', flex: 1,
          transform: lift,
          transition: `transform .45s ${EASE}`,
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
            {cover
              ? <img {...apiPosterProps(item, '(max-width: 1023px) 30vw, 200px')} alt="" loading="lazy" style={{
                  width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                  transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
                }} />
              : placeholder(isCompact ? 26 : 34)
            }
            {/* soft shade so badges read on bright art */}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 28%, transparent 62%, rgba(12,8,6,0.7))' }} />
            <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
            {entry && <InListChip status={entry.status} isCompact={isCompact} style={{ top: isCompact ? 29 : 33, left: 8 }} />}
            {hasScore && (
              <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
                ★ {score}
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
            {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
                {item.chapters} ch
              </span>
            )}
          </div>
        </div>
      </Link>
      <QuickMenu
        entry={entry} media={item} title={title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: `transform .45s ${EASE}` }}
      />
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
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(245,207,120,0.08), rgba(245,207,120,0.02))`,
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

// ── Main ──────────────────────────────────────────────────────────────────────

const SORT_KEYS = SORT_MODES.map(m => m.key)
const TYPE_KEYS = TYPE_FILTERS.map(f => f.key)

export default function BrowsePage() {
  usePageTitle('Browse · Valhalla')
  // The reader's list, for the "in my list" chips and the ⋯ menus
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  // Sort and realm live in the URL (?sort=&type=), so Back returns to them
  const [params, updateParams] = useUrlParams()
  const sortMode   = pick(params, 'sort', SORT_KEYS, 'trending')
  const typeFilter = pick(params, 'type', TYPE_KEYS, 'all')
  const setSortMode   = key => updateParams({ sort: key === 'trending' ? null : key })
  const setTypeFilter = key => updateParams({ type: key === 'all' ? null : key })
  const isCompact = useIsCompact()

  const pool       = useRef([])
  const nextPage   = useRef(1)
  const exhausted  = useRef(false)
  const currentKey = useRef('')
  const fetching   = useRef(false)

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [loading,      setLoading]      = useState(true)
  const [poolReady,    setPoolReady]    = useState(false)
  const [expanding,    setExpanding]    = useState(false)
  const [items,        setItems]        = useState([])   // render copy of pool.current
  const [ended,        setEnded]        = useState(false) // render copy of exhausted.current
  const poolSize = items.length
  // A failed first load, and a failed "load more", are kept apart from an
  // empty result or the real end of the list.
  const [loadError,    setLoadError]    = useState(false)
  const [moreError,    setMoreError]    = useState(false)
  const [reloadKey,    setReloadKey]    = useState(0)

  useEffect(() => {
    const key = `${sortMode}__${typeFilter}`
    currentKey.current = key

    pool.current      = []
    nextPage.current  = 1
    exhausted.current = false
    fetching.current  = false
    setEnded(false)
    const want = visibleMemory.get(key) || PAGE_SIZE
    setVisibleCount(want)
    setPoolReady(false)
    setItems([])
    setLoading(true)
    setLoadError(false)
    setMoreError(false)

    // Set when the reader moves to another tab: this run's answers are
    // dropped and it asks AniList for nothing more.
    let cancelled = false
    let settleTimer = 0
    const stale = () => cancelled || currentKey.current !== key

    const run = async () => {
      if (!loadedTabs.has(key)) {
        await new Promise(resolve => { settleTimer = setTimeout(resolve, SETTLE_MS) })
        if (stale()) return
      }
      const results = []
      let failed = false
      // Two pages, or as many as it takes to refill the cards shown last time
      for (let p = 1; p <= 2 || (results.length < want && p <= MAX_RESTORE_PAGES); p++) {
        if (stale()) return
        const { query, variables } = buildQuery(sortMode, typeFilter, p)
        const data = await anilistFetchCached(query, variables, { ttl: BROWSE_TTL })
        // Page 2 failing still leaves page 1 to show; the next scroll retries it
        if (!data) { failed = p === 1; break }
        const media   = data.Page?.media || []
        const hasNext = data.Page?.pageInfo?.hasNextPage ?? false
        results.push(...media)
        nextPage.current = p + 1
        if (!hasNext) { exhausted.current = true; setEnded(true); break }
      }

      if (stale()) return

      if (failed) {
        setLoadError(true)
        setLoading(false)
        return
      }

      const seen = new Set()
      pool.current = results.filter(i => {
        if (seen.has(i.id)) return false
        if (getCover(i) === '') return false
        if (!isValidForSort(i, sortMode)) return false
        seen.add(i.id)
        return true
      })

      loadedTabs.add(key)
      setItems(pool.current)
      setPoolReady(true)
      setLoading(false)
    }

    run()
    return () => {
      cancelled = true
      clearTimeout(settleTimer)
    }
  }, [sortMode, typeFilter, reloadKey])

  const expandPool = useCallback(async () => {
    if (fetching.current || exhausted.current) return
    const key = currentKey.current
    fetching.current = true
    setExpanding(true)

    const { query, variables } = buildQuery(sortMode, typeFilter, nextPage.current)
    const data = await anilistFetchCached(query, variables, { ttl: BROWSE_TTL })

    if (currentKey.current !== key) { fetching.current = false; setExpanding(false); return }

    if (!data) {
      // Not the end of the list: keep what's loaded and offer a retry
      setMoreError(true)
    } else {
      const media   = data.Page?.media || []
      const hasNext = data.Page?.pageInfo?.hasNextPage ?? false
      const existingIds = new Set(pool.current.map(i => i.id))
      const fresh = media.filter(i =>
        !existingIds.has(i.id) && getCover(i) !== '' && isValidForSort(i, sortMode)
      )
      // Advance even if every item was a duplicate, or the same page is refetched forever
      nextPage.current += 1
      if (fresh.length > 0) {
        pool.current = [...pool.current, ...fresh]
        setItems(pool.current)
      }
      if (!hasNext) { exhausted.current = true; setEnded(true) }
    }

    fetching.current = false
    setExpanding(false)
  }, [sortMode, typeFilter])

  const onSentinelVisible = useCallback(() => {
    if (!poolReady || loading) return
    // Side effect kept out of the state updater (updaters must be pure)
    if (!moreError && !exhausted.current && pool.current.length - visibleCount < 48) expandPool()
    setVisibleCount(prev => Math.min(prev + PAGE_SIZE, pool.current.length))
  }, [poolReady, loading, expandPool, visibleCount, moreError])

  // Remember how many cards are revealed for this sort + realm
  useEffect(() => {
    if (poolReady) visibleMemory.set(currentKey.current, visibleCount)
  }, [poolReady, visibleCount])

  const retryInitial = () => setReloadKey(k => k + 1)
  const retryMore = () => { setMoreError(false); expandPool() }

  const displayed    = items.slice(0, visibleCount)
  const activeType   = TYPE_FILTERS.find(f => f.key === typeFilter)
  const activeColor  = activeType?.color || C.primary
  const activeMode   = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const hasMore      = poolReady && (visibleCount < poolSize || !ended)
  // Everything loaded is on screen and the next page failed: stop the
  // sentinel and show Retry instead
  const moreStalled  = moreError && visibleCount >= poolSize

  return (
    <div className="val-section" style={{ width: '100%', minWidth: 0 }}>

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        role="group"
        aria-label="Sort manga"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
          background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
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

      {/* ── Realm (type) filter row — single scrollable line on mobile ── */}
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
              <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Consulting the runes…</span>
            ) : loadError ? null : (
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
        {(loading || expanding) && <AniListBusyNote style={{ marginTop: 14 }} />}
      </div>

      {/* ── First load failed ── */}
      {!loading && loadError && (
        <ErrorNotice message="Couldn't load these titles from AniList." onRetry={retryInitial} />
      )}

      {/* ── Grid ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
        marginBottom: 32,
      }}>
        {loading
          ? Array.from({ length: PAGE_SIZE }).map((_, i) => <SkeletonCard key={i} />)
          : displayed.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)
        }
      </div>

      {/* ── Empty state ── */}
      {!loading && !loadError && poolSize === 0 && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(38,26,19,0.5), rgba(26,18,14,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <ShieldEmblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No sagas are sung beneath these rafters.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
            No titles found for this combination
          </div>
        </div>
      )}

      {/* ── Infinite scroll sentinel ── */}
      {!loading && hasMore && !moreStalled && <ScrollSentinel key={`${poolSize}-${expanding}`} onVisible={onSentinelVisible} />}

      {/* ── Loading more failed: keep what's shown, offer a retry ── */}
      {!loading && moreStalled && (
        <ErrorNotice compact message="Couldn't load more titles." onRetry={retryMore} style={{ margin: '0 0 48px' }} />
      )}

      {/* ── End of results ── */}
      {!loading && poolReady && !hasMore && poolSize > 0 && (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
          padding: '28px 0 64px', textAlign: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
            <ShieldEmblem size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
          </div>
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
            Here ends the saga.
          </div>
        </div>
      )}
    </div>
  )
}
