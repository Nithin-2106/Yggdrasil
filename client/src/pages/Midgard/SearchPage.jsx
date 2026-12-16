import { useState, useEffect, useMemo, useRef } from 'react'
import { searchDramas, detectDramaType } from '../../utils/tmdbSearch'
import { useIsCompact } from '../../hooks/useMediaQuery'

// Kept in sync with Dashboard.jsx's C object so Search reads as the same realm.
const C = {
  bg:           '#0B0E1A',
surface:      '#141B2E',
surfaceHover: '#1B2438',
input:        '#0E1424',
  gold:         '#F0B429',
  goldBright:   '#FFCB57',
  electric:     '#38BDF8',
  electricSoft: 'rgba(56,189,248,0.12)',
  violet:       '#A855F7',
  indigo:       '#FF9F45',
  ember:        '#7A3B12',
  text:         '#EDEAF5',
  textMuted:    '#8C97B4',
textDim:      '#3E4A66',
  borderGold:   'rgba(240,180,41,0.2)',
}

const TYPE_COLOR = { Kdrama: C.electric, Cdrama: C.violet, Jdrama: C.indigo }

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

// ── Skeleton card ─────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{
        height: '240px',
        background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s infinite',
        border: `1px solid ${C.borderGold}`,
      }} />
      <div style={{ height: '12px', width: '80%', background: C.surface, borderRadius: '2px' }} />
      <div style={{ height: '10px', width: '40%', background: C.surface, borderRadius: '2px' }} />
    </div>
  )
}

// ── Filter pill ───────────────────────────────────────────────────────────────
function FilterPill({ label, active, color, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = color || C.electric
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
  fontFamily: '"Cinzel", serif',
  fontSize: isCompact ? '9px' : '10px',
  letterSpacing: '0.15em',
  textTransform: 'uppercase',
  color: active ? C.bg : hovered ? c : C.textMuted,
  background: active ? c : hovered ? `${c}18` : 'transparent',
  border: `1px solid ${active ? c : hovered ? `${c}66` : C.borderGold}`,
  padding: isCompact ? '8px 10px' : '6px 16px',
  minHeight: isCompact ? '32px' : 'auto',
  flexShrink: 0,
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
  whiteSpace: 'nowrap',
}}
    >
      {label}
    </button>
  )
}

// ── Result card ───────────────────────────────────────────────────────────────
function ResultCard({ item, onSelect }) {
  const [hovered, setHovered] = useState(false)
  const type = detectType(item)
  const year = item.first_air_date ? item.first_air_date.split('-')[0] : null
  const rating = item.vote_average ? item.vote_average.toFixed(1) : null

  return (
    <div
      onClick={() => onSelect(item)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        transform: hovered ? 'translateY(-6px)' : 'translateY(0)',
        transition: 'transform 0.25s ease',
      }}
    >
      {/* Poster */}
      <div style={{
        position: 'relative',
        height: '240px',
        background: C.surface,
        border: `1px solid ${hovered ? type.color + '99' : C.borderGold}`,
        overflow: 'hidden',
        boxShadow: hovered
          ? `0 12px 40px rgba(0,0,0,0.6), 0 0 0 1px ${type.color}44`
          : '0 4px 16px rgba(0,0,0,0.4)',
        transition: 'all 0.25s ease',
      }}>
        {item.poster_path ? (
          <img
            src={`https://image.tmdb.org/t/p/w300${item.poster_path}`}
            alt={item.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <div style={{
            width: '100%', height: '100%',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            color: C.textDim, gap: '8px',
            background: `linear-gradient(135deg, ${C.surface}, ${C.bg})`,
          }}>
            <div style={{ fontSize: '36px' }}>📺</div>
            <div style={{ fontSize: '10px', fontFamily: '"Cinzel", serif', letterSpacing: '0.15em', color: C.textDim }}>No Poster</div>
          </div>
        )}

        {/* Type badge */}
        <div style={{
          position: 'absolute', top: '8px', left: '8px',
          padding: '3px 8px',
          background: 'rgba(11,7,16,0.92)',
          border: `1px solid ${type.color}66`,
          fontSize: '9px', letterSpacing: '0.15em',
          color: type.color,
          fontFamily: '"Cinzel", serif',
        }}>
          {typeLabel(type.label)}
        </div>

        {/* TMDB rating badge */}
        {rating && parseFloat(rating) > 0 && (
          <div style={{
            position: 'absolute', top: '8px', right: '8px',
            padding: '3px 8px',
            background: 'rgba(11,7,16,0.92)',
            border: `1px solid ${C.gold}55`,
            fontSize: '10px',
            color: C.goldBright,
            fontFamily: '"Cinzel", serif',
            fontWeight: 700,
          }}>
            ★ {rating}
          </div>
        )}

        {/* Corner ornaments on hover */}
        {hovered && (
          <>
            <div style={{ position: 'absolute', top: 6, left: 6, width: 10, height: 10, borderTop: `1px solid ${type.color}`, borderLeft: `1px solid ${type.color}` }} />
            <div style={{ position: 'absolute', top: 6, right: 6, width: 10, height: 10, borderTop: `1px solid ${type.color}`, borderRight: `1px solid ${type.color}` }} />
            <div style={{ position: 'absolute', bottom: 6, left: 6, width: 10, height: 10, borderBottom: `1px solid ${type.color}`, borderLeft: `1px solid ${type.color}` }} />
            <div style={{ position: 'absolute', bottom: 6, right: 6, width: 10, height: 10, borderBottom: `1px solid ${type.color}`, borderRight: `1px solid ${type.color}` }} />
          </>
        )}

        {/* Hover gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: `linear-gradient(to top, ${type.color}22, transparent 60%)`,
          opacity: hovered ? 1 : 0,
          transition: 'opacity 0.25s',
          pointerEvents: 'none',
        }} />
      </div>

      {/* Title + year */}
      <div style={{ marginTop: '10px', padding: '0 2px' }}>
        <div style={{
          fontSize: '13px',
          fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color 0.25s',
          lineHeight: 1.35,
          overflow: 'hidden',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
        }}>
          {item.name || item.original_name}
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '5px' }}>
          {year && <span style={{ fontSize: '11px', color: C.textDim }}>{year}</span>}
          {item.origin_country?.length > 0 && (
            <span style={{
              fontSize: '9px',
              color: type.color + 'aa',
              fontFamily: '"Cinzel", serif',
              letterSpacing: '0.1em',
            }}>
              {item.origin_country[0]}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyResults({ query, filterLabel }) {
  const corners = [
    { top: 10, left: 10, borderTop: `1px solid ${C.gold}44`, borderLeft: `1px solid ${C.gold}44` },
    { top: 10, right: 10, borderTop: `1px solid ${C.gold}44`, borderRight: `1px solid ${C.gold}44` },
    { bottom: 10, left: 10, borderBottom: `1px solid ${C.gold}44`, borderLeft: `1px solid ${C.gold}44` },
    { bottom: 10, right: 10, borderBottom: `1px solid ${C.gold}44`, borderRight: `1px solid ${C.gold}44` },
  ]
  return (
    <div style={{
      gridColumn: '1 / -1',
      padding: '64px 24px',
      textAlign: 'center',
      border: `1px dashed ${C.borderGold}`,
      position: 'relative',
    }}>
      {corners.map((s, i) => (
        <div key={i} style={{ position: 'absolute', width: 12, height: 12, ...s }} />
      ))}
      <div style={{ fontFamily: '"Cinzel", serif', fontSize: '24px', color: C.gold + '33', letterSpacing: '0.4em', marginBottom: '16px' }}>
        ᛟ
      </div>
      <div style={{ fontFamily: '"Cinzel", serif', fontSize: '13px', letterSpacing: '0.25em', color: C.textMuted, marginBottom: '8px' }}>
        {filterLabel ? 'No matches for this filter' : 'No results found'}
      </div>
      <div style={{ fontSize: '12px', color: C.textDim, letterSpacing: '0.05em' }}>
        {filterLabel ? (
          <>No {filterLabel} dramas among the results for <span style={{ color: C.electric }}>"{query}"</span> — try another filter</>
        ) : (
          <>No dramas found for <span style={{ color: C.electric }}>"{query}"</span> — try a different title</>
        )}
      </div>
    </div>
  )
}

// ── Main SearchPage ───────────────────────────────────────────────────────────
// Midgard keys this component on the URL query (?q=), so a new query remounts
// it with fresh state; the URL is the source of truth for the active search.
export default function SearchPage({ query: initialQuery, onSearch, onSelectDrama }) {
  const initialTerm = (initialQuery || '').trim()
  const [query, setQuery]               = useState(initialQuery || '')
  const [results, setResults]           = useState([])
  // Seeded from the URL query so the mount search needs no synchronous setState
  const [loading, setLoading]           = useState(!!initialTerm)
  const [searched, setSearched]         = useState(initialTerm) // last searched term ('' = none yet)
  const [activeFilter, setActiveFilter] = useState('All')
  const [focused, setFocused]           = useState(false)
  const searchReq = useRef(0)
  const isCompact = useIsCompact()

  const filters = [
  { label: 'All',    display: 'All',      color: C.electric },
  { label: 'Kdrama', display: 'Korean',   color: C.electric },
  { label: 'Cdrama', display: 'Chinese',  color: C.violet },
  { label: 'Jdrama', display: 'Japanese', color: C.indigo },
]

  // Async part of a search; responses from superseded requests are ignored.
  const fetchResults = async (q) => {
    const reqId = ++searchReq.current
    try {
      const res = await searchDramas(q)
      if (reqId === searchReq.current) setResults(res)
    } catch {
      if (reqId === searchReq.current) setResults([])
    } finally {
      if (reqId === searchReq.current) setLoading(false)
    }
  }

  const runSearch = (q) => {
    if (!q.trim()) return
    setLoading(true)
    setSearched(q.trim())
    setActiveFilter('All')
    fetchResults(q)
  }

  // Run the search for the URL query (navbar or in-page submit) on mount;
  // loading/searched state is already seeded from it above.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialTerm) fetchResults(initialQuery) }, [])

  const filtered = useMemo(() => (
    activeFilter === 'All'
      ? results
      : results.filter(item => detectType(item).label === activeFilter)
  ), [results, activeFilter])

  // Push the term into the URL (?q=) so Back/refresh and the page header stay
  // in sync; re-submitting the current term just re-runs the search.
  const submitSearch = () => {
    const q = query.trim()
    if (!q) return
    if (onSearch && q !== (initialQuery || '').trim()) onSearch(q)
    else runSearch(q)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') submitSearch()
  }

  return (
    <>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position:  200% 0; }
        }
        .hide-scroll::-webkit-scrollbar { display: none; }
        .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Search bar row */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '28px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <span style={{
            position: 'absolute', left: '14px', top: '50%',
            transform: 'translateY(-50%)',
            color: focused ? C.electric : C.textDim,
            fontSize: '16px', pointerEvents: 'none',
            transition: 'color 0.25s',
          }}>⌕</span>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search for a drama, movie or series..."
            style={{
              width: '100%',
              padding: '13px 14px 13px 44px',
              background: C.input,
              border: `1px solid ${focused ? C.electric + '99' : C.borderGold}`,
              color: C.text,
              fontSize: '14px',
              fontFamily: 'inherit',
              outline: 'none',
              boxSizing: 'border-box',
              boxShadow: focused ? `0 0 20px rgba(56,189,248,0.12)` : 'none',
              transition: 'all 0.25s ease',
            }}
          />
        </div>
        <button
          onClick={submitSearch}
          disabled={loading}
          style={{
            fontFamily: '"Cinzel", serif',
            fontSize: '11px', letterSpacing: '0.2em',
            color: C.electric,
            background: C.electricSoft,
            border: `1px solid ${C.electric}55`,
            padding: '0 28px',
            height: '48px',
            cursor: loading ? 'wait' : 'pointer',
            transition: 'all 0.25s',
            whiteSpace: 'nowrap',
            opacity: loading ? 0.6 : 1,
          }}
          onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'rgba(56,189,248,0.2)' }}
          onMouseLeave={e => { if (!loading) e.currentTarget.style.background = C.electricSoft }}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && results.length > 0 && (
  <>
    <div
      className={isCompact ? 'hide-scroll' : undefined}
      style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '10px',
        alignItems: 'center',
        flexWrap: isCompact ? 'nowrap' : 'wrap',
        overflowX: isCompact ? 'auto' : 'visible',
        paddingBottom: isCompact ? '2px' : 0,
      }}
    >
      <span style={{ fontSize: '10px', letterSpacing: '0.25em', color: C.textDim, fontFamily: '"Cinzel", serif', marginRight: '4px', textTransform: 'uppercase', flexShrink: 0 }}>Filter</span>
      <div style={{ width: '1px', height: '16px', background: C.borderGold, flexShrink: 0 }} />
      {filters.map(f => (
        <FilterPill
          key={f.label}
          label={f.display}
          color={f.color}
          active={activeFilter === f.label}
          onClick={() => setActiveFilter(f.label)}
          isCompact={isCompact}
        />
      ))}
    </div>
    <div style={{
      display: 'flex', justifyContent: isCompact ? 'flex-start' : 'flex-end',
      marginBottom: '18px',
      fontSize: '11px', color: C.textDim,
      fontFamily: '"Cinzel", serif', letterSpacing: '0.1em',
    }}>
      <span style={{ color: C.electric }}>{filtered.length}</span>&nbsp;result{filtered.length !== 1 ? 's' : ''}
    </div>
  </>
)}

      {/* Divider before results */}
      {searched && (
        <div style={{
          height: '1px', marginBottom: '32px',
          background: `linear-gradient(to right, ${C.ember}66, ${C.electric}33, transparent)`,
        }} />
      )}

      {/* Results grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
        gap: '20px 16px',
      }}>
        {loading && Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}

        {!loading && searched && filtered.length === 0 && (
          <EmptyResults
            query={searched}
            filterLabel={results.length > 0 ? filters.find(f => f.label === activeFilter)?.display : null}
          />
        )}

        {!loading && filtered.map(item => (
          <ResultCard key={item.id} item={item} onSelect={onSelectDrama} />
        ))}
      </div>

      {/* Pre-search prompt */}
      {!searched && (
        <div style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          minHeight: '35vh', gap: '16px',
        }}>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '40px', color: C.gold + '22', letterSpacing: '0.3em' }}>ᛟ</div>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '12px', letterSpacing: '0.3em', color: C.textDim, textTransform: 'uppercase' }}>
            Search the realms
          </div>
        </div>
      )}
    </>
  )
}