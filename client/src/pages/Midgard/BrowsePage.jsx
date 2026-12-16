// client/src/pages/Midgard/BrowsePage.jsx
import { useState, useEffect, useRef, useCallback } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { C, FONT, TYPE_COLOR } from './theme'
import { SerpentEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { clickable } from './a11y'

const TMDB_BASE = '/api/tmdb'
const IMG_BASE  = 'https://image.tmdb.org/t/p'


const BLOCKED_GENRES  = new Set([16, 10764, 10767, 10763, 10766])
const INITIAL_PAGES   = 25
const EXPAND_PAGES    = 15
const PAGE_SIZE       = 24
const MAX_TMDB_PAGES  = 500
const RADIUS          = 12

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
function getDramaType(item) {
  const countries = (item.origin_country || []).map(c => c.toUpperCase())
  const lang      = (item.original_language || '').toLowerCase()
  if (countries.includes('KR') || lang === 'ko') return 'Kdrama'
  if (['CN','TW','HK'].some(c => countries.includes(c)) || lang === 'zh') return 'Cdrama'
  if (countries.includes('JP') || lang === 'ja') return 'Jdrama'
  return null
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

function isValidItem(item, typeKey) {
  if (!item.poster_path) return false
  const type = getDramaType(item)
  if (!type) return false
  if (typeKey && type !== typeKey) return false
  if ((item.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) return false
  if ((item.vote_count || 0) < 10) return false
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

function getSortParam(sortMode) {
  if (sortMode === 'toprated')    return 'vote_average.desc'
  if (sortMode === 'recent')      return 'first_air_date.desc'
  if (sortMode === 'mostwatched') return 'vote_count.desc'
  return 'popularity.desc'
}

function getExtraParams(sortMode) {
  if (sortMode === 'recent') {
    const cutoff = new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000)
      .toISOString().split('T')[0]
    return `&first_air_date.gte=${cutoff}`
  }
  // Skip barely-voted titles that isValidItem would drop anyway
  if (sortMode === 'toprated') return '&vote_count.gte=50'
  return ''
}

async function fetchPagesForCountry(country, sortMode, startPage, count) {
  const sortParam  = getSortParam(sortMode)
  const extraParam = getExtraParams(sortMode)
  const end = Math.min(startPage + count - 1, MAX_TMDB_PAGES)
  if (startPage > end) return []

  const fetches = Array.from({ length: end - startPage + 1 }, (_, i) =>
    fetch(
      `${TMDB_BASE}?path=discover/tv` +
      `&with_origin_country=${country}` +
      `&sort_by=${sortParam}` +
      `${extraParam}` +
      `&page=${startPage + i}`
    )
      .then(r => r.json())
      .then(d => d.results || [])
      .catch(() => [])
  )
  const pages = await Promise.all(fetches)
  return pages.flat()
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
      const diff = (b.first_air_date || '').localeCompare(a.first_air_date || '')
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

async function buildPool(typeKey, sortMode) {
  const filterDef = TYPE_FILTERS.find(f => f.key === typeKey)
  if (!filterDef) return []

  const perCountryResults = await Promise.all(
    filterDef.countries.map(country =>
      fetchPagesForCountry(country, sortMode, 1, INITIAL_PAGES)
    )
  )

  const deduped = dedupeById(
    perCountryResults.flat().filter(item => isValidItem(item, typeKey))
  )
  return sortPool(deduped, sortMode)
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

function DramaCard({ item, onNavigate, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = getDramaType(item) || 'Kdrama'
  const tColor = typeColor(type)
  const title  = item.name || item.original_name || ''
  const year   = item.first_air_date ? item.first_air_date.split('-')[0] : null
  const rating = item.vote_average   ? item.vote_average.toFixed(1) : null
  const hasRating = rating && parseFloat(rating) > 0

  return (
    <div
      {...clickable(() => onNavigate('Info', item.id))}
      aria-label={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column',
        transform: hovered ? 'translateY(-8px)' : 'none',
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
          <img
            src={`${IMG_BASE}/w300${item.poster_path}`}
            alt="" loading="lazy"
            style={{
              width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
            }}
          />
          {/* soft shade so badges read on bright art */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%, transparent 62%, rgba(6,12,16,0.7))' }} />
          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type)}</PosterBadge>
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
export default function BrowsePage({ onNavigate }) {
  const [sortMode,   setSortMode]   = useState('popularity')
  const [typeFilter, setTypeFilter] = useState('Kdrama')
  const isCompact = useIsCompact()

  const pool         = useRef([])
  const nextPageMap   = useRef({})
  const exhaustedMap  = useRef({})
  const currentKey    = useRef('')
  const visibleCountRef = useRef(PAGE_SIZE)

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [loading,      setLoading]      = useState(true)
  const [poolReady,    setPoolReady]    = useState(false)
  const [expanding,    setExpanding]    = useState(false)
  const [poolSize,     setPoolSize]     = useState(0)

  useEffect(() => { visibleCountRef.current = visibleCount }, [visibleCount])

  // ── Build initial pool ────────────────────────────────────────────────────
  useEffect(() => {
    const key = `${typeFilter}__${sortMode}`
    currentKey.current = key

    pool.current         = []
    nextPageMap.current  = {}
    exhaustedMap.current = {}
    setVisibleCount(PAGE_SIZE)
    setPoolReady(false)
    setPoolSize(0)
    setExpanding(false)
    setLoading(true)

    const filterDef = TYPE_FILTERS.find(f => f.key === typeFilter)
    if (!filterDef) { setLoading(false); return }

    filterDef.countries.forEach(c => {
      nextPageMap.current[c] = INITIAL_PAGES + 1
    })

    buildPool(typeFilter, sortMode)
      .then(sorted => {
        if (currentKey.current !== key) return
        pool.current = sorted
        setPoolSize(sorted.length)
        setPoolReady(true)
      })
      .catch(() => {
        if (currentKey.current !== key) return
        pool.current = []
        setPoolReady(true)
      })
      .finally(() => {
        if (currentKey.current === key) setLoading(false)
      })
  }, [sortMode, typeFilter])

  // ── Expand pool in background ─────────────────────────────────────────────
  const expandPool = useCallback(async () => {
    if (expanding) return

    const key = currentKey.current
    // Capture this filter's maps so late writes can't land in a newer filter's maps
    const exhausted = exhaustedMap.current
    const nextPages = nextPageMap.current
    const filterDef = TYPE_FILTERS.find(f => f.key === typeFilter)
    if (!filterDef) return

    const allExhausted = filterDef.countries.every(c => exhausted[c])
    if (allExhausted) return

    setExpanding(true)
    try {
      const fetches = filterDef.countries
        .filter(c => !exhausted[c])
        .map(async country => {
          const startPage = nextPages[country] || INITIAL_PAGES + 1
          if (startPage > MAX_TMDB_PAGES) {
            exhausted[country] = true
            return []
          }
          const results = await fetchPagesForCountry(country, sortMode, startPage, EXPAND_PAGES)
          if (results.length === 0) {
            exhausted[country] = true
          } else {
            nextPages[country] = startPage + EXPAND_PAGES
          }
          return results
        })

      const batches = await Promise.all(fetches)
      if (currentKey.current !== key) return

      const newRaw      = batches.flat()
      const filtered    = newRaw.filter(item => isValidItem(item, typeFilter))
      const existingIds = new Set(pool.current.map(i => i.id))
      const fresh       = filtered.filter(item => !existingIds.has(item.id))

      if (fresh.length > 0) {
        const merged = sortPool([...pool.current, ...fresh], sortMode)
        pool.current = merged
        setPoolSize(merged.length)
      }
    } catch (err) {
      console.error('Pool expansion error:', err)
    } finally {
      if (currentKey.current === key) setExpanding(false)
    }
  }, [typeFilter, sortMode, expanding])

  // ── Infinite scroll ───────────────────────────────────────────────────────
  const onSentinelVisible = useCallback(() => {
    if (!poolReady || loading) return
    const total = pool.current.length
    setVisibleCount(prev => Math.min(prev + PAGE_SIZE, total))
    const next = Math.min(visibleCountRef.current + PAGE_SIZE, total)
    if (next >= total - 72) {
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
  const hasMore = poolReady && (visibleCount < poolSize || !allExhausted)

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
              <DramaCard key={item.id} item={item} onNavigate={onNavigate} isCompact={isCompact} />
            ))
        }
      </div>

      {/* ── Empty state ── */}
      {!loading && poolSize === 0 && (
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

      {/* ── Infinite scroll sentinel ── */}
      {!loading && hasMore && <ScrollSentinel onVisible={onSentinelVisible} />}

      {/* ── End of results ── */}
      {!loading && poolReady && !hasMore && poolSize > 0 && (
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
