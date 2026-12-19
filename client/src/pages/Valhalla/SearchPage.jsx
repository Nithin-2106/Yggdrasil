import { useState, useEffect, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  searchMangaPage,
  detectMangaType,
  getTitle,
  getYear,
  formatScore,
} from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { ShieldEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { infoPath, cardCover, pagePath } from './links'
import { readAdultPref, writeAdultPref } from './adultPref'
import { useUrlParams, pick } from './urlState'
import { useAuth } from '../../context/AuthContext'
import { useMangaList } from './listCache'
import { useListEntry } from './listIndex'
import { InListChip, QuickMenu } from './quickActions'
import { RecentSearchList } from './ui'
import { useRecentDropdown, hintActionStyle } from './uiShared'
import { anilistPosterProps } from '../../utils/display'
import { PeopleResults, SearchStart } from './SearchExtras'

// "Load more" pages kept in the URL (?pages=), capped so a hand-edited link
// can't fire dozens of requests.
const MAX_RESTORE_PAGES = 10

// Small on/off switch in the realm's pill style.
function AdultToggle({ on, onChange, isCompact }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 10, flexShrink: 0,
        minHeight: 44, padding: '0 14px 0 8px', borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: on ? C.primary : C.textMuted,
        background: on ? C.primarySoft : 'rgba(16,11,8,0.7)',
        border: `1px solid ${on ? C.primary + '77' : 'rgba(255,255,255,0.08)'}`,
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{
        position: 'relative', width: 34, height: 20, borderRadius: 999, flexShrink: 0,
        background: on ? `${C.primary}55` : 'rgba(255,255,255,0.08)',
        border: `1px solid ${on ? C.primary : 'rgba(255,255,255,0.14)'}`,
        transition: 'background .2s, border-color .2s',
      }}>
        <span style={{
          position: 'absolute', top: 2, left: 2, width: 14, height: 14, borderRadius: '50%',
          background: on ? C.primary : C.textDim,
          boxShadow: on ? `0 0 8px ${C.primary}` : 'none',
          transform: on ? 'translateX(14px)' : 'none', transition: `transform .25s ${EASE}, background .2s`,
        }} />
      </span>
      Include 18+ titles
    </button>
  )
}

const FILTERS = [
  { label: 'All',    display: 'All',    color: C.primary },
  { label: 'Manhwa', display: 'Manhwa', color: TYPE_COLOR.Manhwa },
  { label: 'Manga',  display: 'Manga',  color: TYPE_COLOR.Manga },
  { label: 'Manhua', display: 'Manhua', color: TYPE_COLOR.Manhua },
]

const RADIUS = 12
const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
const EASE = 'cubic-bezier(.16,1,.3,1)'

function typeColor(type) { return TYPE_COLOR[type] || C.primary }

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
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(16,11,8,0.7)',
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
  const { entry } = useListEntry(item.id)
  const type   = detectMangaType(item)
  const tColor = typeColor(type)
  const cover  = cardCover(item)
  const title  = getTitle(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0

  const on  = () => setHovered(true)
  const off = () => setHovered(false)

  const lift = hovered ? 'translateY(-8px)' : 'none'

  // The link and the ⋯ quick menu are siblings, so the menu never opens
  // the Info page
  return (
    <div
      onMouseEnter={on}
      onMouseLeave={off}
      style={{
        position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column',
        animation: `val-rise .6s ${EASE} ${Math.min(index, 14) * 35}ms backwards`,
      }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        onFocus={on}
        onBlur={off}
        style={{
          color: 'inherit', textDecoration: 'none',
          cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1,
          borderRadius: RADIUS,
          transform: lift,
          transition: `transform .45s ${EASE}`,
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
            {cover ? (
              <img
                {...(item.coverImage?.medium || item.coverImage?.extraLarge
                  ? anilistPosterProps(item.coverImage, '(max-width: 1023px) 30vw, 180px')
                  : { src: cover })}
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
                <ShieldEmblem size={isCompact ? 26 : 34} color={C.textDim} strokeWidth={1.2} />
              </div>
            )}

            {/* soft shade so badges read on bright art */}
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,4,3,0.45), transparent 28%, transparent 62%, rgba(7,4,3,0.7))' }} />

            <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
            {entry && <InListChip status={entry.status} isCompact={isCompact} style={{ top: isCompact ? 29 : 33, left: 8 }} />}
            {hasScore && (
              <PosterBadge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10, fontWeight: 700 }}>
                <StarIcon size={isCompact ? 8 : 9} color={C.gold} />{score}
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
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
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

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyResults({ query, isCompact, filter = 'All', hasMore = false, onShowAll }) {
  const typed = filter !== 'All'
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(26,18,14,0.6), rgba(16,11,8,0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `val-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <ShieldEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune="ᛉ" color={C.gold} size={isCompact ? 34 : 40} />
        <ShieldEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        {typed ? `No ${filter} yet` : 'No results found'}
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {typed ? (
          <>
            None of the results loaded so far for <span style={{ color: C.primary }}>“{query}”</span> are {filter}
            {hasMore ? ' — use Load more below to search further' : ''}
          </>
        ) : (
          <>No titles found for <span style={{ color: C.primary }}>“{query}”</span> — check the spelling, or try the English or romaji title</>
        )}
      </div>
      {typed && onShowAll ? (
        <button type="button" onClick={onShowAll} style={{ ...hintActionStyle, marginTop: 20 }}>Show all types</button>
      ) : (
        <Link to={pagePath('Browse')} style={{ ...hintActionStyle, marginTop: 20 }}>Browse instead</Link>
      )}
    </div>
  )
}

// ── Main SearchPage ───────────────────────────────────────────────────────────
const NO_RECENT = { recent: [], remember: () => {}, forget: () => {}, clear: () => {} }

export default function SearchPage({ query: initialQuery, onSearch, recentSearches = NO_RECENT }) {
  // The reader's list, for the "in my list" chips and the ⋯ menus
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  const [query, setQuery]               = useState(initialQuery || '')
  const [prevInitial, setPrevInitial]   = useState(initialQuery)
  const [results, setResults]           = useState([])
  const [failed, setFailed]             = useState(false)
  const [loading, setLoading]           = useState(false)
  // Further pages ("Load more"): the last page loaded and whether AniList
  // has another one.
  const [page, setPage]                 = useState(1)
  const [hasNext, setHasNext]           = useState(false)
  const [loadingMore, setLoadingMore]   = useState(false)
  const [moreFailed, setMoreFailed]     = useState(false)
  const [includeAdult, setIncludeAdult] = useState(readAdultPref)
  const adultRef = useRef(includeAdult)
  const [searched, setSearched]         = useState(false)
  const [searchedTerm, setSearchedTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [focused, setFocused]           = useState(false)
  const [btnHover, setBtnHover]         = useState(false)
  const searchId = useRef(0)
  const isCompact = useIsCompact()
  // The type filter and how many pages were loaded live in the URL too
  // (replacing the entry), so Info → Back comes back to the same grid.
  const [params, updateParams] = useUrlParams()
  const paramsRef = useRef(params)
  useEffect(() => { paramsRef.current = params })

  usePageTitle(initialQuery ? `Search: ${initialQuery} · Valhalla` : 'Search · Valhalla')

  // Keep the input in sync when the URL query changes (navbar search, Back/Forward)
  if (initialQuery !== prevInitial) {
    setPrevInitial(initialQuery)
    setQuery(initialQuery || '')
  }

  const chooseFilter = (label) => {
    setActiveFilter(label)
    updateParams({ type: label === 'All' ? null : label })
  }

  // `restore` re-opens the pages and filter saved in the URL (pages 1..N
  // come from the search cache); a fresh search starts again at page 1, All.
  const runSearch = async (q, { restore = false } = {}) => {
    if (!q.trim()) return
    recentSearches.remember(q.trim())
    const id = ++searchId.current
    const saved = restore ? paramsRef.current : null
    const wantPages = saved ? Math.min(MAX_RESTORE_PAGES, Math.max(1, parseInt(saved.get('pages'), 10) || 1)) : 1
    setLoading(true)
    setSearched(true)
    setSearchedTerm(q.trim())
    setActiveFilter(saved ? pick(saved, 'type', FILTERS.map(f => f.label), 'All') : 'All')
    if (!restore) updateParams({ type: null, pages: null })
    setPage(1)
    setHasNext(false)
    setLoadingMore(false)
    setMoreFailed(false)
    try {
      // null means AniList couldn't be reached: show an error, not "no results"
      const res = await searchMangaPage(q, { includeAdult: adultRef.current, page: 1 })
      let media = res?.media || []
      let more = !!res?.hasNextPage
      let last = 1
      for (let p = 2; res && more && p <= wantPages; p++) {
        let next = null
        try { next = await searchMangaPage(q, { includeAdult: adultRef.current, page: p }) } catch { next = null }
        if (!next || id !== searchId.current) break
        const seen = new Set(media.map(i => i.id))
        media = [...media, ...next.media.filter(i => !seen.has(i.id))]
        more = next.hasNextPage
        last = p
      }
      if (id === searchId.current) {
        setResults(media)
        setHasNext(more)
        setPage(last)
        setFailed(res == null)
      }
    } catch {
      if (id === searchId.current) { setResults([]); setFailed(true) }
    } finally {
      if (id === searchId.current) setLoading(false)
    }
  }

  // The next page of the same search (same 18+ choice), added below
  const loadMore = async () => {
    if (loading || loadingMore || !hasNext || !searchedTerm) return
    const id = searchId.current
    const nextPage = page + 1
    setLoadingMore(true)
    setMoreFailed(false)
    let res = null
    try {
      res = await searchMangaPage(searchedTerm, { includeAdult: adultRef.current, page: nextPage })
    } catch { res = null }
    if (id !== searchId.current) return
    if (!res) {
      setMoreFailed(true)
    } else {
      setResults(prev => {
        const seen = new Set(prev.map(i => i.id))
        return [...prev, ...res.media.filter(i => !seen.has(i.id))]
      })
      setPage(nextPage)
      setHasNext(res.hasNextPage)
      updateParams({ pages: nextPage })
    }
    setLoadingMore(false)
  }

  // In-page submit: push the term into the URL (?q=) so Back/headers stay in
  // sync; the initialQuery effect below then performs the search.
  const submitSearch = (q) => {
    const term = q.trim()
    if (!term) return
    if (!onSearch || term === initialQuery) runSearch(term)
    else onSearch(term)
  }

  // Auto-search whenever the URL query changes, reopening any pages and
  // filter that entry had (a navbar search arrives with neither)
  const runSearchRef = useRef(runSearch)
  useEffect(() => { runSearchRef.current = runSearch })
  useEffect(() => {
    if (initialQuery) runSearchRef.current(initialQuery, { restore: true })
  }, [initialQuery])

  const filtered = useMemo(
    () => activeFilter === 'All'
      ? results
      : results.filter(item => detectMangaType(item) === activeFilter),
    [results, activeFilter],
  )

  // Per-type counts for the filter pill chips
  const counts = useMemo(() => {
    const out = { All: results.length }
    for (const item of results) {
      const t = detectMangaType(item)
      out[t] = (out[t] || 0) + 1
    }
    return out
  }, [results])

  const toggleAdult = (on) => {
    adultRef.current = on
    setIncludeAdult(on)
    writeAdultPref(on)
    if (searchedTerm) runSearch(searchedTerm)
  }

  // Focused and empty, the field offers the last few searches
  const rd = useRecentDropdown({
    recent: recentSearches.recent, forget: recentSearches.forget, clear: recentSearches.clear,
    query, onPick: q => { setQuery(q); submitSearch(q) },
  })

  const handleKeyDown = (e) => {
    if (rd.onKeyDown(e)) return
    if (e.key === 'Enter') submitSearch(query)
  }

  const fieldH = isCompact ? 50 : 52

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <div className="val-section" role="search" style={{ display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          <span style={{
            position: 'absolute', left: isCompact ? 16 : 18, top: '50%',
            transform: 'translateY(-50%)', display: 'grid', placeItems: 'center',
            pointerEvents: 'none',
          }}>
            <SearchIcon size={17} color={focused ? C.primary : C.textMuted} />
          </span>
          <input
            type="search"
            aria-label="Search manga, manhwa or manhua title"
            enterKeyHint="search"
            autoComplete="off"
            {...rd.inputProps}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => { setFocused(true); rd.inputProps.onFocus() }}
            onBlur={() => { setFocused(false); rd.inputProps.onBlur() }}
            placeholder="Search for a manga, manhwa or manhua title…"
            style={{
              width: '100%', height: fieldH,
              padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
              borderRadius: 999,
              background: focused ? 'rgba(16,11,8,0.95)' : 'rgba(12,8,6,0.78)',
              border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
              boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
              color: C.text,
              fontSize: isCompact ? 16 : 17,
              fontFamily: FONT.story, fontStyle: 'italic',
              outline: 'none',
              boxSizing: 'border-box',
              textOverflow: 'ellipsis',
            }}
          />
          {rd.open && <RecentSearchList {...rd.listProps} style={{ left: 0, right: 'auto', width: 'min(360px, 100%)', maxWidth: '100%', zIndex: 20 }} />}
        </div>
        <button
          type="button"
          onClick={() => submitSearch(query)}
          disabled={loading}
          onMouseEnter={() => setBtnHover(true)}
          onMouseLeave={() => setBtnHover(false)}
          style={{
            flexShrink: 0,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11.5, fontWeight: 700,
            letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase',
            color: C.bg,
            background: `linear-gradient(135deg, ${C.gold}, #D9A84E)`,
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
          {!isCompact && <ShieldEmblem size={13} color={C.bg} strokeWidth={2.4} />}
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      {/* 18+ toggle — off by default, remembered on this device */}
      <div className="val-section" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: isCompact ? '-14px 0 24px' : '-18px 0 30px' }}>
        <AdultToggle on={includeAdult} onChange={toggleAdult} isCompact={isCompact} />
        {!includeAdult && (
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim, minWidth: 0 }}>
            18+ titles are hidden while this is off.
          </span>
        )}
      </div>

      {loading && <AniListBusyNote style={{ marginBottom: 18 }} />}

      {/* Characters and people with this name */}
      {searched && searchedTerm && <PeopleResults query={searchedTerm} isCompact={isCompact} />}

      {/* Results header */}
      {searched && (
        <div className="val-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune="ᛏ" color={C.gold} size={isCompact ? 26 : 30} />
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap',
            }}>Sagas Found</h2>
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
          <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        </div>
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && !failed && results.length > 0 && (
        <div
          role="group"
          aria-label="Filter by type"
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
              onClick={() => chooseFilter(f.label)}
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

        {!loading && searched && failed && (
          <ErrorNotice
            message="The search couldn't reach AniList. Check your connection and try again."
            onRetry={() => runSearch(searchedTerm)}
            style={{ gridColumn: '1 / -1' }}
          />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults query={searchedTerm} isCompact={isCompact} filter={results.length > 0 ? activeFilter : 'All'} hasMore={hasNext} onShowAll={() => chooseFilter('All')} />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* More results from AniList, one page at a time */}
      {searched && !loading && !failed && hasNext && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, margin: isCompact ? '30px 0 8px' : '40px 0 8px' }}>
          {loadingMore && <AniListBusyNote />}
          {moreFailed && !loadingMore ? (
            <ErrorNotice compact message="Couldn't load more results." onRetry={loadMore} style={{ width: '100%', maxWidth: 520, boxSizing: 'border-box' }} />
          ) : (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              aria-busy={loadingMore || undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: C.gold, background: C.goldSoft,
                border: `1px solid ${C.borderGold}`, borderRadius: 999,
                padding: '0 26px', minHeight: 44,
                cursor: loadingMore ? 'wait' : 'pointer', opacity: loadingMore ? 0.65 : 1,
              }}
            >
              <ShieldEmblem size={13} color={C.gold} strokeWidth={2} />
              {loadingMore ? 'Seeking more…' : 'Load more'}
            </button>
          )}
        </div>
      )}

      {/* Pre-search prompt */}
      {!searched && (
        <div className="val-section" style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          minHeight: '14vh', gap: 16, padding: '0 16px', marginBottom: isCompact ? 28 : 40,
        }}>
          <ShieldEmblem size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
          <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
            Search the hall of the chosen
          </div>
          <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
        </div>
      )}
      {!searched && <SearchStart isCompact={isCompact} />}
    </div>
  )
}
