// client/src/pages/Midgard/SearchPage.jsx
import { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { searchDramasWithMeta, searchDramasPage, detectDramaType, normalizeSearchQuery } from '../../utils/tmdbSearch'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { C, FONT, TYPE_COLOR } from './theme'
import { SerpentEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, cardLabel } from './entryShared'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMyList } from './myListStore'
import { ListStatusChip, QuickMenu } from './QuickActions'
import KindToggle from './KindToggle'
import { RecentMenu } from './RecentSearches'
import { useRecentMenu } from './useRecentMenu'
import EmptyHint from './EmptyHint'
import { tmdbPosterProps } from '../../utils/display'
import { SearchPeople, SearchDiscover } from './SearchExtras'

const FILTERS = [
  { label: 'All',    display: 'All',      color: C.primary },
  { label: 'Kdrama', display: 'Korean',   color: TYPE_COLOR.Kdrama },
  { label: 'Cdrama', display: 'Chinese',  color: TYPE_COLOR.Cdrama },
  { label: 'Jdrama', display: 'Japanese', color: TYPE_COLOR.Jdrama },
]

const RADIUS = 12
const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
const EASE = 'cubic-bezier(.16,1,.3,1)'

// The last search's results (with any "Load more" pages) and origin filter,
// keyed by the normalised query, so Back from a drama's Info page restores
// the same list (and the scroll position, which needs the same rows).
const SNAPSHOT_TTL = 15 * 60 * 1000
let searchSnapshot = null

const snapKey = (term, kind) => `${kind}:${normalizeSearchQuery(term)}`

function readSnapshot(term, kind) {
  const snap = searchSnapshot
  if (!term || !snap) return null
  if (snap.key !== snapKey(term, kind) || Date.now() - snap.at > SNAPSHOT_TTL) return null
  return snap
}

function detectType(item) {
  const label = detectDramaType(item)
  return { label, color: TYPE_COLOR[label] || C.textMuted }
}

function typeLabel(type) {
  if (type === 'Kdrama') return 'Korean'
  if (type === 'Cdrama') return 'Chinese'
  if (type === 'Jdrama') return 'Japanese'
  return type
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
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(9,16,21,0.7)',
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
function ResultCard({ item, kind, isCompact, index }) {
  const [hovered, setHovered] = useState(false)
  const myList = useMyList()
  const entry = myList.find(kind, item.id)
  const type = detectType(item)
  const tColor = type.color
  const title = itemTitle(item)
  const year = itemDate(item) ? itemDate(item).split('-')[0] : null
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null
  const hasRating = rating && parseFloat(rating) > 0
  const country = item.origin_country?.length > 0 ? item.origin_country[0] : null

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  // The quick menu is the link's sibling (never inside it), over the poster
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      onFocus={on}
      onBlur={off}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
        animation: `mid-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
    <InfoLink
      id={item.id}
      kind={kind}
      aria-label={cardLabel(title, entry)}
      style={{
        cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0,
        borderRadius: RADIUS,
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: POSTER_RATIO }}>
        {/* deep hover shadow, faded in by opacity alone */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .35s ease',
        }} />
        <div style={{
          position: 'absolute', inset: 0, background: C.surface, borderRadius: RADIUS,
          border: '1px solid rgba(255,255,255,0.06)',
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {item.poster_path ? (
            <img
              {...tmdbPosterProps(item.poster_path, '(max-width: 1023px) 31vw, 200px')}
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
              <SerpentEmblem size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
            </div>
          )}

          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(3,7,10,0.45), transparent 28%, transparent 62%, rgba(3,7,10,0.7))' }} />

          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type.label)}</PosterBadge>
          <ListStatusChip entry={entry} compact={isCompact} style={{ bottom: 8, left: 8, maxWidth: hasRating ? '58%' : 'calc(100% - 16px)' }} />
          {hasRating && (
            <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
              <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{rating}
            </PosterBadge>
          )}

          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${tColor}40, transparent 55%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          {/* coloured rim, faded in rather than transitioning border-color */}
          <div aria-hidden="true" style={{
            position: 'absolute', inset: 0, borderRadius: RADIUS,
            border: `1px solid ${tColor}aa`,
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
          color: hovered ? C.text : C.textMuted,
          lineHeight: 1.35,
          overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          overflowWrap: 'anywhere',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, flexWrap: 'wrap' }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && country && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {country && (
            <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
              {country}
            </span>
          )}
          {kind === 'movie' && (
            <span style={{ fontSize: 9.5, color: C.gold, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.14em' }}>FILM</span>
          )}
        </div>
      </div>
    </InfoLink>
    <QuickMenu item={item} kind={kind} disc={isCompact ? 26 : 28} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyResults({ query, filterLabel, film, isCompact, onShowAll, onSwitchKind }) {
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(21,35,46,0.6), rgba(14,24,32,0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `mid-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <SerpentEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune="ᛗ" color={C.gold} size={isCompact ? 34 : 40} />
        <SerpentEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        {filterLabel ? 'No matches for this filter' : 'No results found'}
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {filterLabel ? (
          <>No {filterLabel} {film ? 'films' : 'dramas'} among the results for <span style={{ color: C.primary }}>“{query}”</span> — try another filter</>
        ) : (
          <>No {film ? 'films' : 'dramas'} found for <span style={{ color: C.primary }}>“{query}”</span>. Check the spelling, or look among the {film ? 'series' : 'films'} instead.</>
        )}
      </div>
      {filterLabel ? (
        <EmptyHint compact style={{ padding: '18px 0 0' }} action={{ label: 'Show all results', onClick: onShowAll }} />
      ) : (
        <EmptyHint
          compact style={{ padding: '18px 0 0' }}
          action={{ label: film ? 'Search series' : 'Search films', onClick: onSwitchKind }}
          secondary={{ label: 'Browse', to: `?page=Browse${film ? '&kind=movie' : ''}` }}
        />
      )}
    </div>
  )
}

// ── Error state (request failed — not the same as "no results") ─────────────
function SearchError({ query, onRetry, isCompact }) {
  return (
    <div role="alert" style={{
      gridColumn: '1 / -1', position: 'relative', overflow: 'hidden',
      padding: isCompact ? '40px 20px' : '56px 32px', textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.red}12, transparent 65%), linear-gradient(180deg, rgba(21,35,46,0.6), rgba(14,24,32,0.5))`,
      border: `1px solid ${C.red}33`,
      animation: `mid-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.red} size={isCompact ? 11 : 14} opacity={0.4} />
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <RuneStone rune="ᚺ" color={C.red} size={isCompact ? 34 : 40} />
      </div>
      <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700, letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text, textTransform: 'uppercase', marginBottom: 10 }}>
        Search failed
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere', marginBottom: 18 }}>
        Couldn’t reach TMDB for <span style={{ color: C.primary }}>“{query}”</span>. Check your connection and try again.
      </div>
      <button type="button" onClick={onRetry} style={{
        fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none', borderRadius: 999,
        padding: '0 28px', minHeight: 44, cursor: 'pointer', boxShadow: `0 0 18px ${C.gold}2e`,
      }}>Retry</button>
    </div>
  )
}

// ── Main SearchPage ───────────────────────────────────────────────────────────
// Midgard keys this component on the URL query (?q=), so a new query remounts
// it with fresh state; the URL is the source of truth for the active search.
export default function SearchPage({ query: initialQuery, onSearch, recent }) {
  const initialTerm = (initialQuery || '').trim()
  usePageTitle(initialTerm ? `Search: ${initialTerm} · Midgard` : 'Search · Midgard')
  // Series or films (?kind=movie), kept in the URL so Back restores it
  const [searchParams, setSearchParams] = useSearchParams()
  const kind = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'
  // Back to this query: start from what was on screen instead of refetching
  const [restored]                      = useState(() => readSnapshot(initialTerm, kind))
  const [query, setQuery]               = useState(initialQuery || '')
  const [results, setResults]           = useState(restored?.results ?? [])
  // Seeded from the URL query so the mount search needs no synchronous setState
  const [loading, setLoading]           = useState(!!initialTerm && !restored)
  const [searched, setSearched]         = useState(initialTerm) // last searched term ('' = none yet)
  const [failed, setFailed]             = useState(false) // last search errored (vs. genuinely empty)
  const [activeFilter, setActiveFilter] = useState(restored?.activeFilter ?? 'All')
  const [focused, setFocused]           = useState(false)
  const [btnHover, setBtnHover]         = useState(false)
  // "Load more": the next TMDB page to fetch (null = no more), its state
  const [nextPage, setNextPage]         = useState(restored?.nextPage ?? null)
  const [moreLoading, setMoreLoading]   = useState(false)
  const [moreFailed, setMoreFailed]     = useState(false)
  const searchReq = useRef(0)
  const isCompact = useIsCompact()

  // Async part of a search; responses from superseded requests are ignored.
  const fetchResults = async (q, k = kind) => {
    const reqId = ++searchReq.current
    try {
      const res = await searchDramasWithMeta(q, k)
      if (reqId === searchReq.current) { setResults(res.results); setNextPage(res.nextPage); setFailed(false) }
    } catch {
      if (reqId === searchReq.current) { setResults([]); setNextPage(null); setFailed(true) }
    } finally {
      if (reqId === searchReq.current) setLoading(false)
    }
  }

  const runSearch = (q, k = kind) => {
    if (!q.trim()) return
    recent?.remember(q.trim())
    setLoading(true)
    setSearched(q.trim())
    setFailed(false)
    setNextPage(null)
    setMoreFailed(false)
    // A "Load more" still in flight belongs to the old search: never leave
    // the button stuck disabled
    setMoreLoading(false)
    setActiveFilter('All')
    fetchResults(q, k)
  }

  // Series ⇄ Films: same term, the other catalogue
  const setKind = k => {
    if (k === kind) return
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (k === 'movie') next.set('kind', 'movie')
      else next.delete('kind')
      return next
    }, { replace: true })
    if (searched) runSearch(searched, k)
  }

  // Appends the next TMDB page (ranked within itself, after what's shown).
  // A page with no valid dramas moves straight on to the next one.
  const loadMore = async () => {
    if (!nextPage || moreLoading) return
    const reqId = searchReq.current
    const term = searched
    setMoreLoading(true)
    setMoreFailed(false)
    try {
      let page = nextPage, added = []
      let res
      for (let tries = 0; tries < 3 && page; tries++) {
        res = await searchDramasPage(term, page, kind)
        if (reqId !== searchReq.current) return
        added = res.results
        page = res.nextPage
        if (added.length) break
      }
      setResults(prev => {
        const seen = new Set(prev.map(i => i.id))
        return [...prev, ...added.filter(i => !seen.has(i.id))]
      })
      setNextPage(page)
    } catch {
      if (reqId === searchReq.current) setMoreFailed(true)
    } finally {
      if (reqId === searchReq.current) setMoreLoading(false)
    }
  }

  // Run the search for the URL query (navbar or in-page submit) on mount;
  // loading/searched state is already seeded from it above.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialTerm && !restored) fetchResults(initialQuery) }, [])

  // Keep the snapshot Back restores in step with what's on screen
  useEffect(() => {
    if (loading || failed || !searched || !results.length) return
    searchSnapshot = { key: snapKey(searched, kind), at: Date.now(), results, nextPage, activeFilter }
  }, [loading, failed, searched, results, nextPage, activeFilter, kind])

  const filtered = useMemo(() => (
    activeFilter === 'All'
      ? results
      : results.filter(item => detectType(item).label === activeFilter)
  ), [results, activeFilter])

  // Per-origin counts for the filter pill chips
  const counts = useMemo(() => {
    const out = { All: results.length }
    for (const item of results) {
      const t = detectType(item).label
      out[t] = (out[t] || 0) + 1
    }
    return out
  }, [results])

  // Push the term into the URL (?q=) so Back/refresh and the page header stay
  // in sync; re-submitting the current term just re-runs the search.
  const submitSearch = (term = query) => {
    const q = term.trim()
    if (!q) return
    if (onSearch && q !== (initialQuery || '').trim()) onSearch(q)
    else runSearch(q)
  }

  // Recent searches under the field while it's empty (picks keep the kind)
  const menu = useRecentMenu({
    recent: recent?.recent || [],
    query,
    onPick: q => { setQuery(q); submitSearch(q) },
  })

  const handleKeyDown = (e) => {
    menu.onInputKeyDown(e)
    if (e.key === 'Enter') submitSearch()
  }

  const fieldH = isCompact ? 50 : 52

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <div className="mid-section" role="search" style={{ display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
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
            aria-label={kind === 'movie' ? 'Search films' : 'Search dramas'}
            enterKeyHint="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-controls={menu.open ? menu.listId : undefined}
            autoComplete="off"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={kind === 'movie' ? 'Search films…' : 'Search dramas…'}
            style={{
              width: '100%', height: fieldH,
              padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
              borderRadius: 999,
              background: focused ? 'rgba(14,24,32,0.95)' : 'rgba(9,16,21,0.78)',
              border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
              boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
              color: C.text,
              fontSize: isCompact ? 16 : 17,
              fontFamily: FONT.story, fontStyle: 'italic',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {recent && <RecentMenu menu={menu} recent={recent.recent} forget={recent.forget} clear={recent.clear} minWidth={0} />}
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
            background: `linear-gradient(135deg, ${C.gold}, #D39A55)`,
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
          {!isCompact && <SerpentEmblem size={13} color={C.bg} strokeWidth={2.4} />}
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      {/* Results header */}
      {searched && (
        <div className="mid-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune="ᛚ" color={C.gold} size={isCompact ? 26 : 30} />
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
                {filtered.length} result{filtered.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <KindToggle kind={kind} onChange={setKind} isCompact={isCompact} label="Search series or films" />
          </div>
          <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        </div>
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && results.length > 0 && (
        <div
          role="group"
          aria-label="Filter by origin"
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

      {/* Actors and directors matching the search */}
      {searched && <SearchPeople query={searched} isCompact={isCompact} />}

      {/* Results grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 100 : 156}px, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
      }}>
        {loading && Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}

        {!loading && searched && failed && (
          <SearchError query={searched} onRetry={() => runSearch(searched)} isCompact={isCompact} />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults
            query={searched}
            filterLabel={results.length > 0 ? FILTERS.find(f => f.label === activeFilter)?.display : null}
            film={kind === 'movie'}
            isCompact={isCompact}
            onShowAll={() => setActiveFilter('All')}
            onSwitchKind={() => setKind(kind === 'movie' ? 'tv' : 'movie')}
          />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} kind={kind} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* Load more: further TMDB pages until total_pages is reached */}
      {searched && !loading && !failed && results.length > 0 && (nextPage || moreFailed) && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: isCompact ? 26 : 36 }}>
          {moreFailed && (
            <div role="alert" style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted }}>
              Couldn’t load more results.
            </div>
          )}
          <button
            type="button"
            onClick={loadMore}
            disabled={moreLoading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 9,
              fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
              color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999,
              padding: '0 28px', minHeight: 44, cursor: moreLoading ? 'wait' : 'pointer',
              opacity: moreLoading ? 0.7 : 1,
            }}
          >
            <SerpentEmblem size={13} color={C.gold} strokeWidth={2} />
            {moreLoading ? 'Casting nets…' : moreFailed ? 'Retry' : 'Load more'}
          </button>
        </div>
      )}

      {/* Pre-search prompt, then what's trending and genre shortcuts */}
      {!searched && (
        <>
        <div className="mid-section" style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          gap: 14, padding: isCompact ? '4px 16px 30px' : '8px 16px 40px',
        }}>
          <SerpentEmblem size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
          <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
            Search the sagas of mortals
          </div>
          <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim }}>Titles, actors and directors</div>
        </div>
        <SearchDiscover kind={kind} isCompact={isCompact} />
        </>
      )}
    </div>
  )
}
