// client/src/pages/Alfheim/SearchPage.jsx
import { useState, useEffect, useRef, useMemo } from 'react'
import { Link, useNavigationType } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  searchAnimePage,
  detectAnimeFormat,
  getTitle,
  getYear,
  getCardCover,
  formatScore,
} from '../../utils/anilistAnimeSearch'
import { C, FONT, FORMAT_COLOR } from './theme'
import { ElvenStar, Filigree, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { infoTo, linkReset } from './infoLink'
import QuickMenu, { InListChip } from './QuickMenu'
import { useListStatus } from './listStore'
import { RecentMenu } from './RecentSearches'
import { useRecentMenu } from './useRecentMenu'
import { anilistPosterProps } from '../../utils/display'
import { PeopleResults, SearchDiscover } from './SearchExtras'

const FILTERS = [
  { label: 'All',     display: 'All',     color: C.primary },
  { label: 'Series',  display: 'Series',  color: FORMAT_COLOR.Series },
  { label: 'Movie',   display: 'Movie',   color: FORMAT_COLOR.Movie },
  { label: 'OVA',     display: 'OVA',     color: FORMAT_COLOR.OVA },
  { label: 'Special', display: 'Special', color: FORMAT_COLOR.Special },
]

const RADIUS = 12
const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
const EASE = 'cubic-bezier(.16,1,.3,1)'

function formatColor(format) { return FORMAT_COLOR[format] || C.primary }

// The last few searches stay in memory for the tab's lifetime (like
// Browse's lists), so Back from a title finds the same results, the pages
// already loaded and the format filter, and the page is tall enough for
// the scroll position to come back.
const memory = new Map() // normalized query -> { query, results, page, hasNext, activeFilter }
const MEMORY_LIMIT = 6
const memoryKey = q => (q || '').trim().toLowerCase().replace(/\s+/g, ' ')

function recall(q) {
  return q ? memory.get(memoryKey(q)) || null : null
}

function remember(entry) {
  const key = memoryKey(entry.query)
  memory.delete(key)
  memory.set(key, entry)
  if (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value)
}

// ── Icons ─────────────────────────────────────────────────────────────────────
function SearchIcon({ size = 16, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}

function StarIcon({ size = 10, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  )
}

// Small dark-glass badge that sits on posters (mirrors the Dashboard's).
function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.14em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      display: 'inline-flex', alignItems: 'center', gap: 4,
      ...style,
    }}>{children}</div>
  )
}

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

// ── Skeleton card ─────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ width: '100%', aspectRatio: POSTER_RATIO, borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', borderRadius: 4, ...shimmerBg }} />
      <div style={{ height: 10, width: '45%', borderRadius: 4, ...shimmerBg }} />
    </div>
  )
}

// ── Filter pill ───────────────────────────────────────────────────────────────
function FilterPill({ label, count, active, color, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = color || C.primary
  const lit = active || hovered
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}, ${count} result${count !== 1 ? 's' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        fontFamily: FONT.display, fontSize: isCompact ? 10 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: lit ? c : C.textMuted,
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(10,17,32,0.7)',
        border: `1px solid ${active ? c : hovered ? `${c}66` : 'rgba(255,255,255,0.08)'}`,
        boxShadow: active ? `0 0 18px ${c}2e, inset 0 1px 0 rgba(255,255,255,0.06)` : 'none',
        borderRadius: 999,
        padding: isCompact ? '0 8px 0 16px' : '0 7px 0 16px',
        minHeight: isCompact ? 44 : 38,
        cursor: 'pointer',
        opacity: count === 0 && !active ? 0.55 : 1,
        transform: hovered && !active ? 'translateY(-1px)' : 'none',
        transition: `transform .25s ${EASE}, opacity .2s`,
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', background: c,
        opacity: lit ? 1 : 0.45, boxShadow: active ? `0 0 8px ${c}` : 'none',
      }} />
      {label}
      <span style={{
        minWidth: 22, height: 22, padding: '0 6px', boxSizing: 'border-box', borderRadius: 999,
        display: 'inline-grid', placeItems: 'center',
        fontSize: 10, letterSpacing: '0.04em', fontWeight: 700,
        color: active ? C.bg : lit ? c : C.textDim,
        background: active ? c : 'rgba(255,255,255,0.06)',
      }}>
        {count}
      </span>
    </button>
  )
}

// ── Result card ───────────────────────────────────────────────────────────────
function ResultCard({ item, isCompact, index }) {
  const [hovered, setHovered] = useState(false)
  const format = detectAnimeFormat(item)
  const fColor = formatColor(format)
  const cover  = getCardCover(item)
  const title  = getTitle(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0

  const inList = useListStatus(item.id)

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  // The ⋯ menu is the link's sibling, so using it never opens the title
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', minWidth: 0,
        borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
        animation: `alf-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
    <Link
      to={infoTo(item.id)}
      aria-label={inList ? `${title}, in your list: ${inList}` : title}
      onFocus={on}
      onBlur={off}
      style={{
        ...linkReset,
        cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1,
        borderRadius: RADIUS,
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: POSTER_RATIO }}>
        {/* deep hover shadow, faded in by opacity alone */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${fColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .35s ease',
        }} />
        <div style={{
          position: 'absolute', inset: 0, background: C.surface, borderRadius: RADIUS,
          border: '1px solid rgba(255,255,255,0.06)',
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {cover ? (
            <img
              {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 140px' : '(max-width: 1100px) 22vw, 200px')}
              alt="" loading="lazy" decoding="async"
              style={{
                width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                transform: hovered ? 'scale(1.06)' : 'none',
                transition: `transform .6s ${EASE}`,
              }}
            />
          ) : (
            <div style={{
              width: '100%', height: '100%', display: 'grid', placeItems: 'center',
              background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
            }}>
              <ElvenStar size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
            </div>
          )}

          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 28%, transparent 62%, rgba(7,11,22,0.7))' }} />

          <PosterBadge color={fColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{format}</PosterBadge>
          <InListChip anilistId={item.id} compact={isCompact} style={{ top: isCompact ? 30 : 33, left: 8 }} />
          {hasScore && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{score}
            </PosterBadge>
          )}

          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${fColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          {/* coloured rim, faded in rather than transitioning border-color */}
          <div aria-hidden="true" style={{
            position: 'absolute', inset: 0, borderRadius: RADIUS,
            border: `1px solid ${fColor}aa`,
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
          color: hovered ? C.text : C.textMuted,
          lineHeight: 1.35,
          overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          overflowWrap: 'anywhere',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, flexWrap: 'wrap' }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && item.episodes > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.episodes > 0 && (
            <span style={{ fontSize: 10, color: fColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
              {item.episodes} eps
            </span>
          )}
        </div>
      </div>
    </Link>
    <QuickMenu media={item} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
// query:  the search that ran (not whatever is in the box now)
// format: the active format filter, when the results exist but none match it
const hintBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
  color: C.gold, background: 'rgba(242,207,126,0.06)', textDecoration: 'none',
  border: `1px solid ${C.borderGold}`, borderRadius: 999,
  padding: '0 22px', minHeight: 44, cursor: 'pointer', boxSizing: 'border-box',
}

function EmptyResults({ query, format, hasNext, isCompact, onShowAll }) {
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(21,32,57,0.6), rgba(14,21,38,0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `alf-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <ElvenStar size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune="ᚨ" color={C.gold} size={isCompact ? 34 : 40} />
        <ElvenStar size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        No results found
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {format ? (
          <>No {format} results in what’s loaded{hasNext ? ' — Load more to look further' : ''}</>
        ) : (
          <>No anime found for <span style={{ color: C.primary }}>“{query}”</span>. Check the spelling, or try its English or Japanese title.</>
        )}
      </div>
      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center' }}>
        {format ? (
          <button type="button" onClick={onShowAll} style={hintBtn}>Show all formats</button>
        ) : (
          <Link to="/alfheim?page=Browse" style={hintBtn}>
            <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
            Browse anime
          </Link>
        )}
      </div>
    </div>
  )
}

// ── Main SearchPage ───────────────────────────────────────────────────────────
export default function SearchPage({ query: initialQuery, onSearch, recents }) {
  usePageTitle(initialQuery ? `Search: ${initialQuery} · Alfheim` : 'Search · Alfheim')
  // Back/Forward to a search seen earlier picks up where it was left
  const navType = useNavigationType()
  const [restored] = useState(() => (navType === 'POP' ? recall(initialQuery) : null))
  const [query, setQuery]               = useState(initialQuery || '')
  const [prevInitial, setPrevInitial]   = useState(initialQuery)
  const [results, setResults]           = useState(() => restored?.results ?? [])
  const [loading, setLoading]           = useState(false)
  const [searched, setSearched]         = useState(!!restored)
  const [failed, setFailed]             = useState(false)
  const [activeFilter, setActiveFilter] = useState(() => restored?.activeFilter ?? 'All')
  const [focused, setFocused]           = useState(false)
  const [btnHover, setBtnHover]         = useState(false)
  // Further pages of the same search ("Load more")
  const [more, setMore] = useState(() => (restored
    ? { query: restored.query, page: restored.page, hasNext: restored.hasNext, loading: false, failed: false }
    : { query: '', page: 1, hasNext: false, loading: false, failed: false }))
  const requestId = useRef(0)
  // The ?q= last searched (or restored), so it isn't searched again
  const lastSearched = useRef(restored ? initialQuery : null)
  const isCompact = useIsCompact()

  const runSearch = async (q) => {
    if (!q.trim()) return
    recents?.remember(q.trim())
    const id = ++requestId.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    setActiveFilter('All')
    setMore({ query: q, page: 1, hasNext: false, loading: false, failed: false })
    try {
      const res = await searchAnimePage(q, 1)
      if (id !== requestId.current) return
      setResults(res.items)
      setMore(m => ({ ...m, hasNext: res.hasNextPage }))
    } catch {
      // AniList couldn't be reached: an error with Retry, not "No results"
      if (id !== requestId.current) return
      setResults([])
      setFailed(true)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }

  // Next page of the current search, appended (a new search drops it)
  const loadMore = async () => {
    if (more.loading || !more.hasNext) return
    const id = requestId.current
    const nextPage = more.page + 1
    setMore(m => ({ ...m, loading: true, failed: false }))
    try {
      const res = await searchAnimePage(more.query, nextPage)
      if (id !== requestId.current) return
      setResults(prev => {
        const seen = new Set(prev.map(i => i.id))
        return [...prev, ...res.items.filter(i => !seen.has(i.id))]
      })
      setMore(m => ({ ...m, page: nextPage, hasNext: res.hasNextPage, loading: false }))
    } catch {
      if (id !== requestId.current) return
      setMore(m => ({ ...m, loading: false, failed: true }))
    }
  }

  // Keep the input in sync when ?q= changes (navbar search, Back/Forward)
  if (initialQuery !== prevInitial) {
    setPrevInitial(initialQuery)
    if (initialQuery) setQuery(initialQuery)
  }

  // The URL (?q=) is the source of truth — search whenever it changes
  useEffect(() => {
    if (!initialQuery || initialQuery === lastSearched.current) return
    lastSearched.current = initialQuery
    runSearch(initialQuery)
  }, [initialQuery])

  // Keep the finished search (all pages loaded, and the filter) for Back
  useEffect(() => {
    if (loading || failed || more.loading || !more.query || !results.length) return
    remember({ query: more.query, results, page: more.page, hasNext: more.hasNext, activeFilter })
  }, [loading, failed, results, more, activeFilter])

  const filtered = useMemo(
    () => activeFilter === 'All'
      ? results
      : results.filter(item => detectAnimeFormat(item) === activeFilter),
    [results, activeFilter],
  )

  // Per-format counts for the filter pill chips
  const counts = useMemo(() => {
    const out = { All: results.length }
    for (const item of results) {
      const f = detectAnimeFormat(item)
      out[f] = (out[f] || 0) + 1
    }
    return out
  }, [results])

  // Push the query into the URL; the effect above runs the actual search.
  // Re-submitting the same query won't change the URL, so search directly.
  const submitSearch = (typed = query) => {
    const q = typed.trim()
    if (!q) return
    if (q === initialQuery || !onSearch) runSearch(q)
    else onSearch(q)
  }

  // Recent searches under the box while it's focused and empty
  const noRecents = { recent: [], remember() {}, forget() {}, clear() {} }
  const menu = useRecentMenu({ recents: recents || noRecents, query, onPick: q => { setQuery(q); submitSearch(q) } })

  const handleKeyDown = (e) => {
    if (menu.onKeyDown(e)) return
    if (e.key === 'Enter') submitSearch()
  }

  const fieldH = isCompact ? 50 : 52

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <div className="alf-section" role="search" style={{ position: 'relative', zIndex: 5, display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
        <div {...menu.wrapProps} style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          <span style={{
            position: 'absolute', left: isCompact ? 16 : 18, top: '50%',
            transform: 'translateY(-50%)', display: 'grid', placeItems: 'center',
            pointerEvents: 'none',
          }}>
            <SearchIcon size={17} color={focused ? C.primary : C.textMuted} />
          </span>
          <input
            type="search"
            aria-label="Search anime title"
            enterKeyHint="search"
            autoComplete="off"
            {...menu.inputProps}
            value={query}
            onChange={e => { setQuery(e.target.value); menu.onType() }}
            onKeyDown={handleKeyDown}
            onFocus={() => { setFocused(true); menu.onFocus() }}
            onBlur={() => setFocused(false)}
            placeholder="Seek an anime title…"
            style={{
              width: '100%', height: fieldH,
              padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
              borderRadius: 999,
              background: focused ? 'rgba(14,21,38,0.95)' : 'rgba(10,17,32,0.78)',
              border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
              boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
              color: C.text,
              fontSize: isCompact ? 16 : 17,
              fontFamily: FONT.story, fontStyle: 'italic',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          <RecentMenu menu={menu} />
        </div>
        <button
          type="button"
          onClick={() => submitSearch()}
          disabled={loading}
          onMouseEnter={() => setBtnHover(true)}
          onMouseLeave={() => setBtnHover(false)}
          style={{
            flexShrink: 0,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11.5, fontWeight: 700,
            letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase',
            color: C.bg,
            background: `linear-gradient(135deg, ${C.gold}, #D9A85C)`,
            border: 'none', borderRadius: 999,
            padding: isCompact ? '0 18px' : '0 30px',
            height: fieldH, minWidth: isCompact ? 0 : 140,
            boxShadow: `0 6px 20px rgba(0,0,0,0.45), 0 0 18px ${C.gold}2e, inset 0 1px 0 rgba(255,255,255,0.35)`,
            cursor: loading ? 'wait' : 'pointer',
            whiteSpace: 'nowrap',
            opacity: loading ? 0.65 : 1,
            transform: btnHover && !loading ? 'translateY(-2px)' : 'none',
            transition: `transform .3s ${EASE}, opacity .2s`,
          }}
        >
          {!isCompact && <ElvenStar size={13} color={C.bg} strokeWidth={2.4} />}
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      {/* Characters and people matching the search */}
      {searched && more.query && <PeopleResults query={more.query} isCompact={isCompact} />}

      {/* Results header */}
      {searched && (
        <div className="alf-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune="ᚲ" color={C.gold} size={isCompact ? 26 : 30} />
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap',
            }}>Results</h2>
            {!loading && !failed && (
              <span aria-live="polite" style={{
                fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
                border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
                whiteSpace: 'nowrap',
              }}>
                {filtered.length}{more.hasNext ? '+' : ''} result{filtered.length !== 1 || more.hasNext ? 's' : ''}
              </span>
            )}
          </div>
          <KnotRule color={C.gold} style={{ marginTop: 12 }} />
          <BusyNote active={loading} style={{ marginTop: 14 }} />
        </div>
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && results.length > 0 && (
        <div
          role="group"
          aria-label="Filter by format"
          className={isCompact ? 'hide-scroll' : undefined}
          style={{
            display: 'flex', gap: 8, alignItems: 'center',
            flexWrap: isCompact ? 'nowrap' : 'wrap',
            overflowX: isCompact ? 'auto' : 'visible',
            margin: isCompact ? '0 0 22px' : '0 0 30px',
            padding: isCompact ? '2px 2px 4px' : 0,
            minWidth: 0,
          }}
        >
          {FILTERS.map(f => (
            <FilterPill
              key={f.label}
              label={f.display}
              color={f.color}
              count={counts[f.label] || 0}
              active={activeFilter === f.label}
              onClick={() => setActiveFilter(f.label)}
              isCompact={isCompact}
            />
          ))}
        </div>
      )}

      {/* Results grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 100 : 156}px, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
      }}>
        {loading && Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}

        {!loading && failed && (
          <ErrorNotice
            message="AniList could not be reached. The search did not go through."
            onRetry={() => runSearch(initialQuery || query)}
            compact={isCompact}
          />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults
            query={more.query || initialQuery}
            format={activeFilter !== 'All' && results.length > 0 ? (FILTERS.find(f => f.label === activeFilter)?.display || activeFilter) : null}
            hasNext={more.hasNext}
            isCompact={isCompact}
            onShowAll={() => setActiveFilter('All')}
          />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* More pages of this search */}
      {!loading && !failed && results.length > 0 && more.hasNext && !more.failed && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: isCompact ? '28px 0 8px' : '36px 0 8px' }}>
          <button
            type="button"
            onClick={loadMore}
            disabled={more.loading}
            aria-busy={more.loading || undefined}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase',
              color: C.gold, background: 'rgba(242,207,126,0.06)',
              border: `1px solid ${C.borderGold}`, borderRadius: 999,
              padding: '0 26px', minHeight: 46, cursor: more.loading ? 'wait' : 'pointer',
              opacity: more.loading ? 0.7 : 1,
            }}
          >
            <span className={more.loading ? 'alf-busy-spin' : undefined} style={{ display: 'inline-flex' }}>
              <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />
            </span>
            {more.loading ? 'Seeking more…' : 'Load more'}
          </button>
          <BusyNote active={more.loading} />
        </div>
      )}
      {!loading && more.failed && (
        <InlineError message="Couldn’t load more results from AniList." onRetry={loadMore} style={{ margin: '28px 0 0' }} />
      )}

      {/* Pre-search prompt */}
      {!searched && (
        <div className="alf-section" style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          minHeight: '14vh', gap: 16, padding: '0 16px 28px',
        }}>
          <ElvenStar size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
          <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
            Search the realm of light elves
          </div>
          <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
        </div>
      )}
      {!searched && <SearchDiscover isCompact={isCompact} />}
    </div>
  )
}
