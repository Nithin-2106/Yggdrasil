import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { searchDramas, detectDramaType, BLOCKED_GENRES, safeFetch } from '../../utils/tmdbSearch'
import { withCache, Uncached } from '../../utils/apiCache'
import { useAuth }      from '../../context/AuthContext'
import Counter          from '../../components/Counter'
import { C, FONT, TYPE_COLOR, STATUS_COLOR, RANK_COLOR } from './theme'
import { Filigree, RuneStone, SerpentEmblem, KnotRule } from './ornaments'
import { clickable } from './a11y'
import EntryModal from './EntryModal'
import { episodeProgress, sizedCover, tmdbImg, typeLabel } from './entryShared'
import InfoLink from './InfoLink'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useDialog } from './useDialog'

const TMDB_BASE  = '/api/tmdb'
const IMG_BASE   = 'https://image.tmdb.org/t/p'
const API        = '/api/media/drama'
const TOP10_API  = '/api/top10'

// ── Drama type helpers ────────────────────────────────────────────────────────
const ALLOWED_COUNTRIES = new Set(['KR', 'CN', 'TW', 'HK', 'JP'])
const ALLOWED_LANGUAGES = new Set(['ko', 'zh', 'ja'])
// BLOCKED_GENRES (shared with search) includes 16 = Animation — this is what
// keeps anime out of Midgard. Every fetch in this file (and the Top 10 search
// modal) runs through isValidDrama() instead of duplicating this check inline.

function isValidDrama(item) {
  const countries = (item.origin_country || []).map(c => c.toUpperCase())
  const lang      = (item.original_language || '').toLowerCase()
  const genres    = item.genre_ids || []
  const validOrigin =
    countries.some(c => ALLOWED_COUNTRIES.has(c)) || ALLOWED_LANGUAGES.has(lang)
  return (
    validOrigin &&
    !!item.poster_path &&
    !genres.some(g => BLOCKED_GENRES.has(g))
  )
}

// Original language first, origin country as the fallback (co-productions)
const getDramaType = detectDramaType

const typeColor = type => TYPE_COLOR[type] || C.primary

// Maps a Top 10 region tab to the drama "type" it's allowed to contain.
const REGION_TYPE = { Korean: 'Kdrama', Chinese: 'Cdrama', Japanese: 'Jdrama' }

// TMDB list helpers. A single page rejects on failure; settledResults() then
// keeps whatever pages did load and only rejects when every one failed, so a
// rail can tell "TMDB is unreachable" apart from "nothing matched". A page
// that stalls is given up after 8s, so a rail shows Retry instead of
// shimmering forever.
const TMDB_TIMEOUT = 8000
const tmdbList = (path, query) =>
  safeFetch(`${TMDB_BASE}?path=${path}&${query}`, TMDB_TIMEOUT)
    .then(d => d.results || [])
const discover = query => tmdbList('discover/tv', query)

async function settledResults(promises) {
  const settled = await Promise.allSettled(promises)
  if (settled.length && settled.every(p => p.status === 'rejected')) {
    throw new Error('Could not reach TMDB', { cause: settled[0].reason })
  }
  return settled.flatMap(p => (p.status === 'fulfilled' ? p.value : []))
}

function dedupeById(items) {
  const seen = new Set()
  return items.filter(item => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

// A date as YYYY-MM-DD in the user's own time zone (toISOString is UTC,
// which is still yesterday for hours each morning east of Greenwich).
const isoDay = (msAgo = 0) => {
  const d = new Date(Date.now() - msAgo)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const DAY_MS = 24 * 60 * 60 * 1000

// Each rail's finished list is kept in the browser for a few hours, so a
// reload doesn't refire its dozen TMDB requests. An empty result (every
// request failed) is never cached.
const RAIL_TTL = 3 * 60 * 60 * 1000
// An empty list (genuinely nothing matched) isn't cached either; a total
// failure rejects so the rail can offer Retry.
const cachedRail = (key, build) =>
  withCache(key, RAIL_TTL, async () => {
    const list = await build()
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true })

// Canonical poster card size for the whole dashboard — Top10Card mirrors
// these exact dimensions so every horizontal rail feels consistent.
const CARD_W = { compact: 108, full: 164 }
const CARD_H = { compact: 154, full: 236 }
const RADIUS = 12

const placeholder = (size = 30) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// Small dark-glass badge that sits on posters.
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

// Title + optional right-side content, always on one row (wraps only if the
// viewport is genuinely too narrow) so region tabs / refresh buttons sit
// next to the title on mobile instead of stacking below it.
function SectionHeader({ title, rune, count, right, isCompact }) {
  return (
    <div style={{ marginBottom: isCompact ? 14 : 20 }}>
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: right ? 'space-between' : 'flex-start',
        flexWrap: 'wrap', gap: isCompact ? 10 : 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />
          <h2 style={{
            fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
            letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
            textTransform: 'uppercase', whiteSpace: 'nowrap',
          }}>{title}</h2>
          {count > 0 && (
            <span style={{
              fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {right && <div>{right}</div>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

function ChevronIcon({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// ── Horizontal scroll container with arrow buttons ────────────────────────────
function HorizontalScroll({
  children, isCompact,
  scrollAmount = 540, gap = '16px', paddingTop = '14px', paddingBottom = '14px',
}) {
  const ref = useRef(null)
  const [canLeft,  setCanLeft]  = useState(false)
  const [canRight, setCanRight] = useState(false)

  const check = useCallback(() => {
    const el = ref.current
    if (!el) return
    setCanLeft(el.scrollLeft > 8)
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8)
  }, [])

  // Runs on mount and whenever content changes size, so the arrows never
  // linger (or fail to appear) between scroll events.
  useEffect(() => {
    check()
    const el = ref.current
    if (!el) return
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null
    ro?.observe(el)
    // Re-check when cards are added/removed (scrollWidth changes without el resizing)
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(check) : null
    mo?.observe(el, { childList: true })
    window.addEventListener('resize', check)
    return () => {
      ro?.disconnect()
      mo?.disconnect()
      window.removeEventListener('resize', check)
    }
  }, [check])

  const scroll = dir => ref.current?.scrollBy({ left: dir * scrollAmount, behavior: 'smooth' })

  // Arrows are desktop-only; on mobile the strip is swipeable directly.
  const showArrows = !isCompact

  const arrow = side => ({
    position: 'absolute', top: '50%', [side]: 6, transform: 'translateY(-50%)', zIndex: 10,
    width: 40, height: 40, borderRadius: '50%',
    background: 'rgba(9,16,21,0.92)',
    border: `1px solid ${C.borderGold}`, color: C.gold,
    cursor: 'pointer', display: 'grid', placeItems: 'center',
    boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
    transition: 'border-color .2s ease, color .2s ease, box-shadow .2s ease',
  })
  const hoverOn  = e => { e.currentTarget.style.borderColor = C.gold; e.currentTarget.style.boxShadow = `0 0 18px ${C.gold}44` }
  const hoverOff = e => { e.currentTarget.style.borderColor = C.borderGold; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.6)' }

  return (
    <div style={{ position: 'relative', overflow: 'visible' }}>
      {showArrows && canLeft && (
        <button onClick={() => scroll(-1)} aria-label="Scroll left" style={arrow('left')} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <ChevronIcon dir={-1} />
        </button>
      )}
      <div
        ref={ref} onScroll={check} className="hide-scroll"
        style={{
          display: 'flex', gap, overflowX: 'auto', overflowY: 'hidden',
          paddingBottom, paddingTop, paddingLeft: 2, paddingRight: 2,
          width: '100%', boxSizing: 'border-box',
          scrollbarWidth: 'none', msOverflowStyle: 'none',
          scrollSnapType: isCompact ? 'x proximity' : 'none',
        }}
      >
        {children}
      </div>
      {showArrows && canRight && (
        <button onClick={() => scroll(1)} aria-label="Scroll right" style={arrow('right')} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <ChevronIcon dir={1} />
        </button>
      )}
    </div>
  )
}

// ── Drama card (shared by Trending / Recently Released / Explore) ─────────────
function DramaCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type    = getDramaType(item)
  const tColor  = typeColor(type)
  const year    = item.first_air_date ? item.first_air_date.split('-')[0] : null
  const rating  = item.vote_average   ? item.vote_average.toFixed(1)       : null
  const title   = item.name || item.original_name
  const country = item.origin_country?.[0]
  const hasRating = rating && parseFloat(rating) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full

  return (
    <InfoLink
      id={item.id}
      aria-label={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0, width: w, cursor: 'pointer', scrollSnapAlign: 'start', borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <div style={{
        width: w, height: h, background: C.surface, borderRadius: RADIUS,
        border: `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', position: 'relative',
        boxShadow: hovered
          ? `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${tColor}33`
          : '0 8px 22px rgba(0,0,0,0.45)',
        transition: 'border-color .3s ease, box-shadow .3s ease',
      }}>
        {item.poster_path
          ? <img src={tmdbImg(item.poster_path, isCompact ? 'w185' : 'w342')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        {/* soft shade so badges read on bright art */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%, transparent 62%, rgba(6,12,16,0.7))' }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type, isCompact)}</PosterBadge>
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
      <div style={{ marginTop: 10, padding: '0 2px' }}>
        <div style={{
          fontSize: isCompact ? 12 : 13.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', lineHeight: 1.35,
          overflow: 'hidden', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && country && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {country && (
            <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{country}</span>
          )}
        </div>
      </div>
    </InfoLink>
  )
}

// ── Skeleton card (shared) ────────────────────────────────────────────────────
const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

function SkeletonCard({ isCompact }) {
  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full
  return (
    <div style={{ flexShrink: 0, width: w, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ width: w, height: h, borderRadius: RADIUS, ...shimmerBg }} />
      <div style={{ height: 12, width: '80%', background: C.surface, borderRadius: 4 }} />
      <div style={{ height: 10, width: '50%', background: C.surface, borderRadius: 4 }} />
    </div>
  )
}

// ── 1. STATS ROW ──────────────────────────────────────────────────────────────
function StatCard({ label, value, color, rune, isCompact, wide = false, loading = false }) {
  const [hovered, setHovered] = useState(false)
  const isNumeric = typeof value === 'number' ||
    (typeof value === 'string' && !isNaN(parseFloat(value)) && value !== '—')
  const numericValue = isNumeric ? parseFloat(value) : 0
  // Keep the digit layout of pre-formatted strings (e.g. "8.0") — parseFloat
  // would drop the trailing zero and Counter would render just "8"
  const places = isNumeric && typeof value === 'string' && value.includes('.')
    ? [...value].map((ch, i, a) => {
        if (ch === '.') return '.'
        const dotIdx = a.indexOf('.')
        return 10 ** (i < dotIdx ? dotIdx - i - 1 : -(i - dotIdx))
      })
    : undefined

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        gridColumn: wide ? '1 / -1' : 'auto',
        padding: isCompact ? '16px 8px 14px' : '26px 18px 22px',
        borderRadius: 16,
        background: `radial-gradient(120% 90% at 50% 0%, ${color}${hovered ? '26' : '12'}, transparent 60%), linear-gradient(180deg, rgba(21,35,46,0.8), rgba(14,24,32,0.7))`,
        border: `1px solid ${hovered ? color + 'aa' : 'rgba(255,255,255,0.07)'}`,
        boxShadow: hovered ? `0 0 34px ${color}33, inset 0 1px 0 rgba(255,255,255,0.06)` : 'inset 0 1px 0 rgba(255,255,255,0.05)',
        transform: hovered ? 'translateY(-3px)' : 'none',
        transition: 'border-color .35s ease, box-shadow .35s ease, background .35s ease, transform .35s cubic-bezier(.16,1,.3,1)',
        cursor: 'default', position: 'relative', overflow: 'hidden', textAlign: 'center',
        minWidth: 0, boxSizing: 'border-box',
      }}
    >
      <Filigree color={color} size={isCompact ? 9 : 12} opacity={hovered ? 0.9 : 0.35} />
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: isCompact ? 6 : 10 }}>
        <RuneStone rune={rune} color={color} size={isCompact ? 22 : 28} />
      </div>
      <div style={{ marginBottom: isCompact ? 4 : 8, display: 'flex', justifyContent: 'center', alignItems: 'baseline' }}>
        {loading ? (
          // Holds the counter's height; the Counter mounts once the list is in,
          // so it rolls from the value last shown this visit, not via 0.
          <span aria-hidden="true" style={{ display: 'block', width: isCompact ? 28 : 40, height: (isCompact ? 24 : 36) + 4, borderRadius: 6, ...shimmerBg }} />
        ) : isNumeric ? (
          <Counter
            memoryKey={`mid-stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
            value={numericValue} places={places} fontSize={isCompact ? 24 : 36} padding={4} gap={1}
            horizontalPadding={0} borderRadius={0} gradientHeight={0}
            textColor={hovered ? color : C.text} fontWeight={700}
            counterStyle={{ fontFamily: FONT.display, transition: 'color .35s' }}
          />
        ) : (
          <span style={{ fontSize: isCompact ? 24 : 36, fontWeight: 700, lineHeight: 1, color: hovered ? color : C.text, fontFamily: FONT.display, transition: 'color .35s' }}>{value}</span>
        )}
      </div>
      <div style={{
        fontSize: isCompact ? 8.5 : 10, letterSpacing: isCompact ? '0.12em' : '0.24em', fontWeight: 600,
        color: hovered ? color : C.textMuted,
        textTransform: 'uppercase', fontFamily: FONT.display, transition: 'color .35s',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{label}</div>
    </div>
  )
}

function StatsRow({ dramas, loading, isCompact }) {
  const rated = dramas.filter(d => d.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, d) => s + d.rating, 0) / rated.length).toFixed(1)
    : '—'

  return (
    <div className="mid-section" style={{ display: 'grid', gridTemplateColumns: isCompact ? 'repeat(3, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 40 : 60 }}>
      <StatCard label="Total"         value={dramas.length}                                          color={C.primary}                     rune="ᛗ" loading={loading} isCompact={isCompact} />
      <StatCard label="Watching"      value={dramas.filter(d => d.status === 'Watching').length}      color={STATUS_COLOR.Watching}         rune="ᚹ" loading={loading} isCompact={isCompact} />
      <StatCard label="Completed"     value={dramas.filter(d => d.status === 'Completed').length}     color={STATUS_COLOR.Completed}        rune="ᛃ" loading={loading} isCompact={isCompact} />
      <StatCard label="Plan to Watch" value={dramas.filter(d => d.status === 'Plan to Watch').length} color={STATUS_COLOR['Plan to Watch']} rune="ᚱ" loading={loading} isCompact={isCompact} />
      <StatCard label="On Hold"       value={dramas.filter(d => d.status === 'On Hold').length}       color={STATUS_COLOR['On Hold']}       rune="ᛁ" loading={loading} isCompact={isCompact} />
      <StatCard label="Dropped"       value={dramas.filter(d => d.status === 'Dropped').length}       color={STATUS_COLOR.Dropped}          rune="ᚺ" loading={loading} isCompact={isCompact} />
      <StatCard label="Avg Rating"    value={avgRating}                                               color={C.gold}                        rune="★" loading={loading} isCompact={isCompact} wide={isCompact} />
    </div>
  )
}

const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

function RailSkeleton({ title, rune, isCompact }) {
  return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
        {Array.from({ length: isCompact ? 4 : 7 }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
      </div>
    </section>
  )
}

// Small in-rail failure notice: the rail keeps its place and offers Retry.
function InlineError({ text, onRetry, isCompact }) {
  return (
    <div role="alert" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: isCompact ? '12px 14px' : '14px 20px', borderRadius: 14,
      background: `linear-gradient(90deg, ${C.red}12, rgba(14,24,32,0.55) 60%)`,
      border: `1px solid ${C.red}33`, minWidth: 0,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} style={{
          fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`,
          borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
        }}>RETRY</button>
      )}
    </div>
  )
}

function RailError({ title, rune, onRetry, isCompact }) {
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      <InlineError text="Couldn’t load this rail." onRetry={onRetry} isCompact={isCompact} />
    </section>
  )
}

// Loads a cached rail; `retry` re-runs it after a failure.
function useRail(load) {
  const [state, setState] = useState({ items: [], loading: true, error: false })
  const [attempt, setAttempt] = useState(0)
  const loadRef = useRef(load)
  useEffect(() => {
    let cancelled = false
    loadRef.current()
      .then(items => { if (!cancelled) setState({ items, loading: false, error: false }) })
      .catch(err => {
        console.error(err)
        if (!cancelled) setState({ items: [], loading: false, error: true })
      })
    return () => { cancelled = true }
  }, [attempt])
  const retry = useCallback(() => {
    setState({ items: [], loading: true, error: false })
    setAttempt(a => a + 1)
  }, [])
  return { ...state, retry }
}

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
// TMDB's weekly trending TV chart, kept to Korean/Chinese/Japanese dramas.
// The chart is global, so several pages are read; if it still yields only a
// handful, popular dramas that first aired in the last ~60 days top it up.
const TRENDING_PAGES = [1, 2, 3, 4, 5, 6]
const loadTrending = () => {
  const today = isoDay()
  return cachedRail(`tmdb:dash:trending-week:${today}`, async () => {
    const results = await settledResults(TRENDING_PAGES.map(page => tmdbList('trending/tv/week', `page=${page}`)))
    let list = dedupeById(results).filter(isValidDrama)
    if (list.length < 12) {
      const since = isoDay(60 * DAY_MS)
      const extra = await settledResults(['ko', 'zh', 'ja'].map(lang =>
        discover(`with_original_language=${lang}&first_air_date.gte=${since}&first_air_date.lte=${today}&sort_by=popularity.desc`)
      )).catch(() => [])
      const more = extra.filter(isValidDrama).sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      list = dedupeById([...list, ...more])
    }
    return list.slice(0, 45)
  })
}

function TrendingSection({ isCompact }) {
  const { items, loading, error, retry } = useRail(loadTrending)

  if (loading) return <RailSkeleton title="Trending This Week" rune="ᛚ" isCompact={isCompact} />
  if (error) return <RailError title="Trending This Week" rune="ᛚ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending This Week" rune="ᛚ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 3. CURRENTLY WATCHING ─────────────────────────────────────────────────────
function WatchingCard({ drama, onEdit, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type     = drama.type || 'Drama'
  const tColor   = typeColor(type)
  // Unknown total (null/0) still shows "EP n", just without the bar
  const ep       = episodeProgress(drama.episodes)
  const progress = ep.pct
  const canNav = !!drama.tmdbId
  // No TMDB link: open the editor instead of a dead card
  const activate = onEdit ? () => onEdit(drama) : undefined

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  return (
    <InfoLink
      id={canNav ? drama.tmdbId : null}
      onActivate={activate}
      aria-label={canNav ? drama.title : `Edit ${drama.title}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0, width: w, borderRadius: RADIUS, scrollSnapAlign: 'start',
        cursor: canNav || onEdit ? 'pointer' : 'default',
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <div style={{
        width: w, height: h, background: C.surface, borderRadius: RADIUS,
        border: `1px solid ${hovered ? C.primary + 'aa' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', position: 'relative',
        boxShadow: hovered ? `0 22px 50px rgba(0,0,0,0.6), 0 0 30px ${C.primary}33` : '0 8px 22px rgba(0,0,0,0.45)',
        transition: 'border-color .3s ease, box-shadow .3s ease',
      }}>
        {drama.coverImage
          ? <img src={sizedCover(drama.coverImage, isCompact ? 'w185' : 'w342')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 30%, transparent 55%, rgba(6,12,16,0.85))' }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type, isCompact)}</PosterBadge>
        {ep.show && (
          <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
            <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>EP</span>
            <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
              {ep.current}
              {ep.hasTotal && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {ep.total}</span>}
            </span>
          </div>
        )}
        <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
          <Filigree color={C.primary} size={isCompact ? 10 : 13} opacity={0.9} />
        </div>
      </div>
      {progress != null && (
        <div style={{ height: 3, background: 'rgba(255,255,255,0.07)', marginTop: 8, borderRadius: 3, overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: `${Math.min(progress, 100)}%`, borderRadius: 3,
            background: `linear-gradient(to right, ${C.aurora}, ${C.primary})`,
            boxShadow: `0 0 8px ${C.primary}`,
            transition: 'width .5s ease',
          }} />
        </div>
      )}
      <div style={{
        marginTop: 8, fontSize: isCompact ? 12 : 13, fontWeight: 600,
        color: hovered ? C.text : C.textMuted,
        transition: 'color .3s', lineHeight: 1.3,
        overflow: 'hidden', display: '-webkit-box',
        WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
      }}>{drama.title}</div>
    </InfoLink>
  )
}

// Most recently touched first (updatedAt, falling back to createdAt)
const touchedAt = d => new Date(d.updatedAt || d.createdAt || 0).getTime() || 0

function CurrentlyWatchingSection({ dramas, onEdit, isCompact }) {
  const watching = dramas
    .filter(d => d.status === 'Watching')
    .sort((a, b) => touchedAt(b) - touchedAt(a))
  if (!watching.length) return null
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Watching" rune="ᚹ" count={watching.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {watching.map(d => <WatchingCard key={d._id} drama={d} onEdit={onEdit} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 4. TOP 10 ─────────────────────────────────────────────────────────────────
function Top10SearchModal({ position, region, existingIds, onClose, onSaved, isCompact }) {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [failed,  setFailed]  = useState(false)
  const [focused, setFocused] = useState(false)
  const inputRef  = useRef(null)
  const searchReq = useRef(0)

  const targetType  = REGION_TYPE[region]
  const targetColor = typeColor(targetType)
  const targetWord  = typeLabel(targetType)

  const runSearch = useCallback(async (q) => {
    const reqId = ++searchReq.current
    if (!q.trim()) { setResults([]); setLoading(false); return }
    setLoading(true)
    try {
      const res = await searchDramas(q)
      if (reqId !== searchReq.current) return
      setFailed(false)
      // Region-locked: Korean Top 10 can only ever surface Kdrama results,
      // same for Chinese/Japanese. isValidDrama is still the shared guard
      // that keeps anime and non-drama TV out entirely.
      setResults(
        res.filter(isValidDrama)
           .filter(item => getDramaType(item) === targetType)
           .slice(0, 12)
      )
    } catch {
      if (reqId === searchReq.current) { setResults([]); setFailed(true) }
    } finally {
      if (reqId === searchReq.current) setLoading(false)
    }
  }, [targetType])

  // Debounced search-as-you-type; Enter / the button still trigger instantly.
  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 350)
    return () => clearTimeout(t)
  }, [query, runSearch])

  // Focus goes to the search field on open and back to the opener on close;
  // Escape closes; the page behind doesn't scroll.
  const dialogRef = useDialog(onClose, { initialFocus: inputRef })

  const select = async (item) => {
    if (saving || existingIds.includes(item.id)) return
    setSaving(true); setError('')
    try {
      const { data } = await axios.put(`${TOP10_API}/${region}/${position}`, {
        tmdbId:     item.id,
        title:      item.name || item.original_name || '',
        coverImage: tmdbImg(item.poster_path, 'w342'),
        year:       item.first_air_date ? parseInt(item.first_air_date.split('-')[0]) : null,
        type:       getDramaType(item),
      })
      onSaved(data.entries)
      onClose()
    } catch (err) {
      console.error('Top10 save error:', err)
      setError(err.response?.data?.message || 'Could not save this pick. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 600,
        background: 'rgba(3,7,10,0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: isCompact ? 12 : 24,
      }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Choose ${targetWord} drama for Top 10 slot ${position}`} style={{
        outline: 'none',
        background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
        border: `1px solid ${C.borderGold}`, borderRadius: 18,
        width: '100%', maxWidth: 620, maxHeight: '85vh', overflowY: 'auto',
        position: 'relative', boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 60px ${C.gold}14`,
        animation: 'mid-rise .35s cubic-bezier(.16,1,.3,1)',
      }}>
        <Filigree color={C.gold} size={14} opacity={0.6} />

        <div style={{
          padding: isCompact ? '16px 18px 12px' : '18px 24px 14px',
          borderBottom: `1px solid ${C.borderGold}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <RuneStone rune={String(position)} color={C.gold} size={26} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 700, letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.gold, whiteSpace: 'nowrap' }}>
                SELECT FOR SLOT {position}
              </span>
              <span style={{ fontFamily: FONT.display, fontSize: 9, fontWeight: 600, letterSpacing: '0.16em', color: targetColor, textTransform: 'uppercase' }}>
                {targetWord} only
              </span>
            </div>
          </div>
          <button
            onClick={onClose} aria-label="Close"
            style={{ width: 44, height: 44, flexShrink: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.08)`, color: C.textMuted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
          >×</button>
        </div>

        <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 24px 16px', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={focused ? C.primary : C.textMuted} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
              style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />
            </svg>
            <input
              ref={inputRef}
              value={query}
              aria-label={`Search ${targetWord.toLowerCase()} drama title`}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch(query)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={`Search ${targetWord.toLowerCase()} dramas…`}
              style={{
                width: '100%', height: 44, padding: `0 ${isCompact ? 46 : 36}px 0 40px`, borderRadius: 999,
                background: C.input,
                border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                color: C.text, fontSize: 14, fontFamily: 'inherit',
                outline: 'none', boxSizing: 'border-box', transition: 'border-color .2s',
                textOverflow: 'ellipsis',
              }}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{ position: 'absolute', right: isCompact ? 0 : 8, top: '50%', transform: 'translateY(-50%)', width: isCompact ? 44 : 28, height: isCompact ? 44 : 28, background: 'none', border: 'none', color: C.textMuted, fontSize: 16, cursor: 'pointer' }}
              >×</button>
            )}
          </div>
          <button
            onClick={() => runSearch(query)} disabled={loading || saving}
            style={{
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em',
              color: C.bg, background: `linear-gradient(135deg, ${C.primary}, #3B9EDB)`,
              border: 'none', borderRadius: 999, padding: isCompact ? '0 16px' : '0 20px', minHeight: 44,
              cursor: loading || saving ? 'wait' : 'pointer', opacity: loading || saving ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >{loading ? 'Sounding…' : saving ? 'Saving…' : 'Search'}</button>
        </div>

        {error && <div role="alert" style={{ padding: '0 24px 12px', color: C.red, fontSize: 12 }}>{error}</div>}

        {!loading && query.trim() && failed && (
          <div style={{ padding: `0 ${isCompact ? 18 : 24}px 20px` }}>
            <InlineError text="Search failed — couldn’t reach TMDB." onRetry={() => runSearch(query)} isCompact={isCompact} />
          </div>
        )}

        {!loading && query.trim() && !failed && results.length === 0 && (
          <div style={{ padding: '0 24px 28px', textAlign: 'center', color: C.textMuted, fontSize: 16, fontFamily: FONT.story, fontStyle: 'italic' }}>
            No {targetWord.toLowerCase()} dramas found for “{query}”
          </div>
        )}

        <div style={{
          padding: `0 ${isCompact ? 18 : 24}px 24px`,
          display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 92 : 110}px, 1fr))`, gap: 12,
        }}>
          {results.map(item => {
            const tc  = typeColor(getDramaType(item))
            const dup = existingIds.includes(item.id)
            return (
              <div
                key={item.id}
                {...clickable(() => select(item), !dup, { role: 'button' })}
                aria-disabled={dup || undefined}
                style={{ cursor: dup || saving ? 'not-allowed' : 'pointer', opacity: saving && !dup ? 0.6 : 1, borderRadius: 10 }}
              >
                <div
                  style={{
                    height: 150, background: C.bg, borderRadius: 10,
                    border: `1px solid ${C.borderPrimary}`, overflow: 'hidden', position: 'relative',
                    transition: 'border-color .2s',
                    filter: dup ? 'grayscale(0.6) brightness(0.5)' : 'none',
                  }}
                  onMouseEnter={e => { if (!saving && !dup) e.currentTarget.style.borderColor = tc }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderPrimary }}
                >
                  {item.poster_path
                    ? <img src={`${IMG_BASE}/w185${item.poster_path}`} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', WebkitTouchCallout: 'none' }} />
                    : placeholder(24)
                  }
                  {dup && (
                    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                      <span style={{ fontFamily: FONT.display, fontSize: 9, letterSpacing: '0.12em', color: C.gold, border: `1px solid ${C.gold}66`, padding: '3px 8px', borderRadius: 999, background: C.veil }}>IN TOP 10</span>
                    </div>
                  )}
                </div>
                <div style={{
                  marginTop: 6, fontSize: 11.5,
                  color: dup ? C.textDim : C.textMuted, lineHeight: 1.3,
                  overflow: 'hidden', display: '-webkit-box',
                  WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                }}>{item.name || item.original_name}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function MoreIcon({ color }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  )
}

function Top10Card({ entry, index, onEdit, onClear, isCompact }) {
  const [hovered,      setHovered]      = useState(false)
  const [showActions,  setShowActionsRaw] = useState(false)
  // Clear asks twice: the first tap arms it, the second clears.
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing,     setClearing]     = useState(false)
  const setShowActions = useCallback(v => {
    setShowActionsRaw(v)
    if (!v) setConfirmClear(false)
  }, [])
  const isEmpty   = !entry.tmdbId
  const tColor    = entry.type ? typeColor(entry.type) : C.textDim
  const rankColor = index < 3 ? RANK_COLOR[index] : index <= 5 ? C.primary : C.aurora

  const wrapperRef     = useRef(null)
  const longPressTimer = useRef(null)
  const longPressFired = useRef(false)
  const lastTouch      = useRef(0)

  const posterW      = isCompact ? CARD_W.compact : CARD_W.full
  const posterH      = isCompact ? CARD_H.compact : CARD_H.full
  const rankFontSize = isCompact ? 112 : 160
  const actionsGap   = isCompact ? 48 : 44

  // Long press (mobile) — reveals the action buttons without triggering navigation.
  const startLongPress = () => {
    lastTouch.current = Date.now()
    if (isEmpty) return
    longPressFired.current = false
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true
      setShowActions(true)
    }, 450)
  }
  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }
  // The poster is a real link; a click that ends a long press doesn't follow it
  const handlePosterClick = e => {
    if (longPressFired.current) { longPressFired.current = false; e.preventDefault() }
  }

  // Clear a pending long-press timer on unmount
  useEffect(() => () => clearTimeout(longPressTimer.current), [])

  // Tap/click outside closes the buttons once they're shown via ⋯ or long-press.
  useEffect(() => {
    if (!showActions) return
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowActions(false)
      }
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [showActions, setShowActions])

  const handleClear = async (e) => {
    e.stopPropagation()
    if (!confirmClear) { setConfirmClear(true); return }
    setClearing(true)
    const ok = await onClear()
    setClearing(false)
    setConfirmClear(false)
    if (ok) setShowActions(false)
  }

  const actionBtn = (color, solid = false) => ({
    fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em',
    color: solid ? C.bg : color, background: solid ? color : 'rgba(9,16,21,0.96)',
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999, padding: '0 12px', minHeight: isCompact ? 44 : 32, cursor: 'pointer',
  })

  // Hover opens the actions for a real mouse only: a tap's emulated
  // mouseenter must not open them, or the ⋯ tap that follows would shut them.
  const lastPointer = useRef('')

  return (
    <div
      ref={wrapperRef}
      className="mid-top10"
      style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', paddingBottom: actionsGap, scrollSnapAlign: 'start' }}
      onPointerEnter={e => { if (e.pointerType !== 'mouse') return; setHovered(true); if (!isEmpty) setShowActions(true) }}
      onPointerLeave={e => { if (e.pointerType !== 'mouse') return; setHovered(false); setShowActions(false) }}
      onTouchStart={startLongPress}
      onTouchEnd={cancelLongPress}
      onTouchMove={cancelLongPress}
      // Touch long-press opens the actions, not the system menu; a mouse
      // right-click keeps the browser menu ("Open in new tab")
      onContextMenu={e => { if (!isEmpty && Date.now() - lastTouch.current < 1500) e.preventDefault() }}
    >
      {/* the rank numeral, carved in outline behind the poster */}
      <div aria-hidden="true" style={{
        height: posterH, display: 'flex', alignItems: 'flex-end',
        overflow: 'hidden', marginRight: isCompact ? -18 : -26, zIndex: 1,
      }}>
        <div style={{
          fontFamily: FONT.deco,
          fontSize: rankFontSize, fontWeight: 900, lineHeight: 0.86,
          color: isEmpty ? 'transparent' : `${rankColor}${hovered ? '22' : '10'}`,
          WebkitTextStroke: `2.5px ${isEmpty ? rankColor + '26' : rankColor + (hovered ? 'ee' : '88')}`,
          textShadow: hovered && !isEmpty ? `0 0 26px ${rankColor}55` : 'none',
          userSelect: 'none', transition: 'all .35s ease', letterSpacing: '-0.06em',
        }}>{index + 1}</div>
      </div>

      <InfoLink
        id={isEmpty ? null : entry.tmdbId}
        onActivate={isEmpty ? onEdit : undefined}
        onClick={handlePosterClick}
        draggable={false}
        aria-label={isEmpty ? `Add drama to Top 10 slot ${index + 1}` : `${index + 1}. ${entry.title}`}
        style={{
          width: posterW, height: posterH, flexShrink: 0,
          position: 'relative', zIndex: 2, borderRadius: RADIUS,
          background: isEmpty ? 'rgba(14,24,32,0.6)' : C.bg,
          border: isEmpty
            ? `1px dashed ${hovered ? C.gold + 'aa' : C.borderGold}`
            : `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden', cursor: 'pointer',
          transform: hovered ? 'translateY(-10px)' : 'none',
          transformOrigin: 'bottom center', transition: 'transform .45s cubic-bezier(.16,1,.3,1), border-color .3s, box-shadow .3s',
          boxShadow: hovered && !isEmpty
            ? `0 24px 54px rgba(0,0,0,0.75), 0 0 30px ${rankColor}33`
            : '0 8px 22px rgba(0,0,0,0.45)',
        }}
      >
        {isEmpty ? (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', border: `1px solid ${C.borderGold}`, display: 'grid', placeItems: 'center', color: C.gold, fontSize: 22, opacity: hovered ? 1 : .6, transition: 'opacity .3s' }}>+</div>
            <div style={{ fontSize: 9, letterSpacing: '0.2em', fontFamily: FONT.display, color: C.textDim, textAlign: 'center', padding: '0 12px' }}>
              {isCompact ? 'TAP' : 'CLICK'} TO ADD
            </div>
          </div>
        ) : (
          <>
            {entry.coverImage
              ? <img src={sizedCover(entry.coverImage, isCompact ? 'w185' : 'w342')} alt="" loading="lazy" decoding="async" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', WebkitTouchCallout: 'none', userSelect: 'none' }} />
              : placeholder(28)
            }
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%)' }} />
            {entry.type && <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(entry.type, isCompact)}</PosterBadge>}
            <div style={{
              position: 'absolute', inset: 0,
              background: `linear-gradient(to top, ${rankColor}40, transparent 60%)`,
              opacity: hovered ? 1 : 0, transition: 'opacity .3s',
            }} />
            {index < 3 && (
              <div style={{ opacity: hovered ? 1 : .55, transition: 'opacity .3s' }}>
                <Filigree color={rankColor} size={isCompact ? 10 : 13} opacity={1} />
              </div>
            )}
          </>
        )}
      </InfoLink>

      {/* Visible "more" button on every filled slot (touch users no longer
          need to discover the long-press). 44px hit area, small glass disc. */}
      {!isEmpty && (
        <button
          type="button"
          aria-label={`Options for ${entry.title}`}
          aria-expanded={showActions}
          // With a mouse, hovering already opened the actions — a click must
          // keep them open, not toggle them shut again. Touch and keyboard toggle.
          onPointerDown={e => { lastPointer.current = e.pointerType }}
          onClick={e => {
            e.stopPropagation()
            const mouse = lastPointer.current === 'mouse'
            lastPointer.current = ''
            setShowActions(mouse && hovered ? true : !showActions)
          }}
          style={{
            position: 'absolute', top: 0, right: 0, zIndex: 11,
            width: 44, height: 44, padding: 0, display: 'grid', placeItems: 'center',
            background: 'none', border: 'none', cursor: 'pointer',
            transform: hovered ? 'translateY(-10px)' : 'none',
            transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
          }}
        >
          <span style={{
            width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center',
            background: C.veil, border: `1px solid ${showActions ? C.gold : C.borderGold}`,
          }}>
            <MoreIcon color={showActions ? C.gold : C.text} />
          </span>
        </button>
      )}

      {/* Action buttons sit inside the padded hoverable area, so the mouse
          never exits the wrapper on the way down to them. */}
      {!isEmpty && (
        <div className="mid-top10-actions" style={{
          position: 'absolute', bottom: 0, right: 0, left: 0,
          justifyContent: 'flex-end',
          display: showActions ? 'flex' : 'none', gap: 4, zIndex: 10, whiteSpace: 'nowrap',
        }}>
          <button type="button" onClick={e => { e.stopPropagation(); onEdit(); setShowActions(false) }} style={actionBtn(C.primary)}>Edit</button>
          <button type="button" onClick={handleClear} disabled={clearing} aria-label={confirmClear ? `Confirm clearing ${entry.title} from slot ${index + 1}` : `Clear ${entry.title} from slot ${index + 1}`} style={{ ...actionBtn(C.red, confirmClear), cursor: clearing ? 'wait' : 'pointer' }}>
            {clearing ? 'Clearing…' : confirmClear ? 'Confirm' : 'Clear'}
          </button>
        </div>
      )}
    </div>
  )
}

const REGIONS = ['Korean', 'Chinese', 'Japanese']

const EMPTY_SLOT = (i) => ({
  position: i + 1, tmdbId: null, title: '', coverImage: '', year: null, type: '',
})

const EMPTY_ENTRIES = () => Array.from({ length: 10 }, (_, i) => EMPTY_SLOT(i))

function normaliseEntries(rawEntries) {
  return Array.from({ length: 10 }, (_, i) => {
    const found = (rawEntries || []).find(e => e.position === i + 1)
    return found || EMPTY_SLOT(i)
  })
}

// Skeleton mirrors the real number+poster geometry so switching regions or
// loading fresh never feels like a broken/static state.
function Top10Skeleton({ isCompact }) {
  const posterW = isCompact ? CARD_W.compact : CARD_W.full
  const posterH = isCompact ? CARD_H.compact : CARD_H.full
  const rankW   = isCompact ? 48 : 64

  return (
    <div style={{ display: 'flex', gap: 6, paddingTop: 16, overflow: 'hidden' }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'flex-end', flexShrink: 0 }}>
          <div style={{ width: rankW, height: posterH * 0.6, marginRight: isCompact ? -18 : -26, zIndex: 1, borderRadius: 8, opacity: 0.5, ...shimmerBg }} />
          <div style={{ width: posterW, height: posterH, position: 'relative', zIndex: 2, borderRadius: RADIUS, ...shimmerBg }} />
        </div>
      ))}
    </div>
  )
}

function RegionTabs({ region, onChange, isCompact }) {
  return (
    <div role="group" aria-label="Top 10 region" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {REGIONS.map(r => {
        const active = region === r
        const col    = typeColor(REGION_TYPE[r])
        return (
          <button
            key={r}
            onClick={() => onChange(r)}
            aria-pressed={active}
            style={{
              fontFamily: FONT.display, fontSize: isCompact ? 9 : 10, fontWeight: 600,
              letterSpacing: isCompact ? '0.08em' : '0.16em',
              color: active ? col : C.textMuted,
              background: active ? `${col}1a` : 'transparent',
              border: `1px solid ${active ? col + '66' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 999, padding: isCompact ? '0 10px' : '0 16px', minHeight: isCompact ? 44 : 34,
              boxShadow: active ? `0 0 14px ${col}26` : 'none',
              cursor: 'pointer', transition: 'color .2s, background .2s, border-color .2s, box-shadow .2s',
              whiteSpace: 'nowrap',
            }}
          >{r}</button>
        )
      })}
    </div>
  )
}

// Sends the visitor to sign in, remembering where to bring them back to.
function useSignIn() {
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback(
    () => navigate('/profile', { state: { from: location.pathname + location.search } }),
    [navigate, location.pathname, location.search],
  )
}

// Small inline invitation to sign in, in place of personal sections.
function SignInNote({ text, isCompact }) {
  const signIn = useSignIn()
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: isCompact ? '12px 14px' : '14px 20px', borderRadius: 14,
      background: `linear-gradient(90deg, ${C.gold}10, rgba(14,24,32,0.55) 60%)`,
      border: `1px solid ${C.borderGold}`, minWidth: 0,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      <button type="button" onClick={signIn} style={{
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9AC55)`, border: 'none',
        borderRadius: 999, padding: '0 20px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
      }}>SIGN IN</button>
    </div>
  )
}

// The chosen region tab survives leaving the Dashboard (this tab session)
const REGION_KEY = 'mid-top10-region'
function storedRegion() {
  try {
    const r = sessionStorage.getItem(REGION_KEY)
    return REGIONS.includes(r) ? r : 'Korean'
  } catch { return 'Korean' }
}

function Top10Section({ isCompact }) {
  const [region,    setRegionRaw] = useState(storedRegion)
  const [entries,   setEntries]   = useState(EMPTY_ENTRIES)
  const [loading,   setLoading]   = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [actionError, setActionError] = useState('')
  const [modalSlot, setModalSlot] = useState(null)
  const { user, loading: authLoading } = useAuth()
  const signIn = useSignIn()
  const setRegion = useCallback(r => {
    setRegionRaw(r)
    try { sessionStorage.setItem(REGION_KEY, r) } catch { /* storage unavailable */ }
  }, [])

  // load() accepts an explicit region string so it's always correct even
  // when called right after a region switch.
  // loadReq guards against out-of-order responses when switching regions fast.
  const loadReq = useRef(0)
  const load = useCallback(async (r) => {
    const reqId = ++loadReq.current
    setLoading(true)
    setLoadError(false)
    setActionError('')
    try {
      const res = await axios.get(`${TOP10_API}/${r}`)
      if (reqId === loadReq.current) setEntries(normaliseEntries(res.data.entries))
    } catch (err) {
      // Never show empty slots for a failed load: picking one would
      // overwrite the real Top 10. Editing stays off until it loads.
      console.error('Top10 load error:', err)
      if (reqId === loadReq.current) setLoadError(true)
    } finally {
      if (reqId === loadReq.current) setLoading(false)
    }
  }, [])

  // The Top 10 is personal: signed out there is nothing to fetch (it would
  // only 401). A change of user drops the previous user's picks and reloads.
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      ++loadReq.current // ignore any response still on its way
      setEntries(EMPTY_ENTRIES())
      setLoadError(false)
      setActionError('')
      setModalSlot(null)
      setLoading(false)
      return
    }
    setEntries(EMPTY_ENTRIES())
    load(region)
  }, [region, load, user, authLoading])

  // Resolves true when the slot was cleared (the card then closes its menu).
  const clearSlot = async (pos) => {
    if (!user) { signIn(); return false }
    if (loading || loadError) return false
    setActionError('')
    try {
      const { data } = await axios.delete(`${TOP10_API}/${region}/${pos}`)
      if (Array.isArray(data?.entries)) setEntries(normaliseEntries(data.entries))
      else setEntries(es => es.map(e => (e.position === pos ? EMPTY_SLOT(pos - 1) : e)))
      return true
    } catch (err) {
      console.error('Top10 clear error:', err)
      setActionError(err.response?.data?.message || `Couldn’t clear slot ${pos}. Try again.`)
      return false
    }
  }

  const openEdit = (pos) => {
    if (!user) { signIn(); return }
    if (loading || loadError) return
    setModalSlot(pos)
  }

  const closeModal = useCallback(() => setModalSlot(null), [])

  // tmdbIds already occupying a different slot in this region — used to
  // block duplicate dramas in the search modal.
  const existingIdsForSlot = (pos) =>
    entries.filter(e => e.position !== pos && e.tmdbId).map(e => e.tmdbId)

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader
        title="Top 10"
        rune="ᛏ"
        isCompact={isCompact}
        right={<RegionTabs region={region} onChange={setRegion} isCompact={isCompact} />}
      />
      {loading || authLoading ? (
        <Top10Skeleton isCompact={isCompact} />
      ) : !user ? (
        <SignInNote text={`Sign in to keep your own ${region} Top 10.`} isCompact={isCompact} />
      ) : loadError ? (
        <InlineError text={`Couldn’t load your ${region} Top 10.`} onRetry={() => load(region)} isCompact={isCompact} />
      ) : (
        <HorizontalScroll
          isCompact={isCompact}
          scrollAmount={isCompact ? 380 : 480}
          gap="6px" paddingTop="18px" paddingBottom="6px"
        >
          {entries.map((entry, i) => (
            <Top10Card
              key={entry.position} entry={entry} index={i} isCompact={isCompact}
              onEdit={() => openEdit(entry.position)}
              onClear={() => clearSlot(entry.position)}
            />
          ))}
        </HorizontalScroll>
      )}
      {actionError && !loading && !loadError && (
        <div role="alert" style={{ marginTop: 8, fontSize: 13, color: C.red }}>{actionError}</div>
      )}
      {modalSlot !== null && (
        <Top10SearchModal
          position={modalSlot}
          region={region}
          existingIds={existingIdsForSlot(modalSlot)}
          isCompact={isCompact}
          onClose={closeModal}
          // The PUT returns the region's whole list: use it as-is instead of
          // refetching the rail (only reload if the response lacks it).
          onSaved={updatedEntries => {
            if (Array.isArray(updatedEntries)) setEntries(normaliseEntries(updatedEntries))
            else load(region)
            setModalSlot(null)
          }}
        />
      )}
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
const loadRecentlyReleased = () => {
  const threeMonthsAgo = isoDay(90 * DAY_MS)
  const today = isoDay()
  const countries = ['KR', 'CN', 'JP', 'TW']
  return cachedRail(`tmdb:dash:recent:${today}`, async () => {
    const results = await settledResults(countries.flatMap(country =>
      [1, 2, 3].map(page =>
        discover(`with_origin_country=${country}&first_air_date.gte=${threeMonthsAgo}&first_air_date.lte=${today}&sort_by=first_air_date.desc&page=${page}`)
      )
    ))
    return dedupeById(results).filter(isValidDrama).sort((a, b) =>
      (b.first_air_date || '').localeCompare(a.first_air_date || '')
    ).slice(0, 45)
  })
}

function RecentlyReleasedSection({ isCompact }) {
  const { items, loading, error, retry } = useRail(loadRecentlyReleased)

  if (loading) return <RailSkeleton title="Recently Released" rune="ᛞ" isCompact={isCompact} />
  if (error) return <RailError title="Recently Released" rune="ᛞ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᛞ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 6. EXPLORE (random picks with shuffle) ────────────────────────────────────
const EXPLORE_COUNT = 10

function pickN(arr, excludeIds, n) {
  const available = arr.filter(i => !excludeIds.has(i.id))
  const source    = available.length >= n ? available : arr
  // Fisher–Yates; sort(() => random) is biased
  const out = [...source]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, n)
}

// The picks on show are remembered for this tab session, so coming back to
// the Dashboard shows the same rail; only "Cast the Nets" draws new ones.
const EXPLORE_KEY = 'mid-explore-shown'
function rememberExplore(items) {
  try { sessionStorage.setItem(EXPLORE_KEY, JSON.stringify(items.map(i => i.id))) } catch { /* storage unavailable */ }
}
function recallExplore(pool) {
  try {
    const ids = JSON.parse(sessionStorage.getItem(EXPLORE_KEY) || 'null')
    if (!Array.isArray(ids) || !ids.length) return null
    const byId = new Map(pool.map(i => [i.id, i]))
    const items = ids.map(id => byId.get(id)).filter(Boolean)
    // The pool was rebuilt without them (cache expired): draw afresh
    return items.length === ids.length ? items : null
  } catch { return null }
}

function ExploreSection({ isCompact }) {
  const [pool,     setPool]     = useState([])
  const [shown,    setShown]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [failed,   setFailed]   = useState(false)
  const [attempt,  setAttempt]  = useState(0)
  const [spinning, setSpinning] = useState(false)
  const shownIds  = useRef(new Set())
  const spinTimer = useRef(null)

  useEffect(() => () => clearTimeout(spinTimer.current), [])

  useEffect(() => {
    let cancelled = false

    const countries = ['KR', 'CN', 'TW', 'JP']
    const sorts = [
      'popularity.desc',
      'vote_average.desc&vote_count.gte=100',
      'first_air_date.desc',
    ]

    // Cross product of country × sort — each combo hits a random page (1–8)
    // instead of always the same top-of-catalog pages, so the pool varies.
    // The pool is cached like the rails; Shuffle still draws fresh picks.
    cachedRail('tmdb:dash:explore', async () => {
      const results = await settledResults(countries.flatMap(country =>
        sorts.map(sort => {
          const randomPage = Math.floor(Math.random() * 8) + 1
          return discover(`with_origin_country=${country}&sort_by=${sort}&page=${randomPage}`)
        })
      ))
      return dedupeById(results).filter(isValidDrama)
    }).then(all => {
      if (cancelled) return
      setPool(all)
      let initial = recallExplore(all)
      if (!initial) {
        initial = pickN(all, new Set(), EXPLORE_COUNT)
        rememberExplore(initial)
      }
      shownIds.current = new Set(initial.map(i => i.id))
      setShown(initial)
    }).catch(err => {
      console.error(err)
      if (!cancelled) setFailed(true)
    }).finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [attempt])

  const retry = () => { setFailed(false); setLoading(true); setAttempt(a => a + 1) }

  const refresh = () => {
    if (!pool.length) return
    setSpinning(true)
    const next = pickN(pool, shownIds.current, EXPLORE_COUNT)
    shownIds.current = new Set(next.map(i => i.id))
    rememberExplore(next)
    setShown(next)
    clearTimeout(spinTimer.current)
    spinTimer.current = setTimeout(() => setSpinning(false), 450)
  }

  const RefreshButton = (
    <button
      onClick={refresh}
      disabled={loading || failed}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
        color: C.primary, background: C.primarySoft,
        border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 16px', minHeight: isCompact ? 44 : 36,
        cursor: loading ? 'wait' : 'pointer', transition: 'all .2s', whiteSpace: 'nowrap',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.boxShadow = `0 0 16px ${C.primary}33` }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44'; e.currentTarget.style.boxShadow = 'none' }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
        style={{ transform: spinning ? 'rotate(360deg)' : 'none', transition: spinning ? 'transform .45s ease' : 'none' }}>
        <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
      </svg>
      Cast the Nets
    </button>
  )

  // HorizontalScroll gives desktop real scroll arrows, and mobile keeps its
  // swipeable strip, same as every other rail.
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Explore New" rune="ᚱ" right={RefreshButton} isCompact={isCompact} />
      {failed ? (
        <InlineError text="Couldn’t load this rail." onRetry={retry} isCompact={isCompact} />
      ) : (
      <div style={{ opacity: spinning ? 0.4 : 1, transition: 'opacity .2s' }}>
        <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {loading
            ? Array.from({ length: EXPLORE_COUNT }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)
            : shown.map(item => <DramaCard key={item.id} item={item} isCompact={isCompact} />)
          }
        </HorizontalScroll>
      </div>
      )}
    </section>
  )
}

// ── 7. RECENTLY ADDED (my list) ───────────────────────────────────────────────
function RecentlyAddedCard({ drama, onEdit, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = drama.type || 'Drama'
  const tColor = typeColor(type)
  const sc     = STATUS_COLOR[drama.status] || C.textMuted
  const canNav = !!drama.tmdbId
  // No TMDB link: open the editor instead of a dead row
  const activate = onEdit ? () => onEdit(drama) : undefined

  return (
    <InfoLink
      id={canNav ? drama.tmdbId : null}
      onActivate={activate}
      aria-label={canNav ? undefined : `Edit ${drama.title}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(21,35,46,0.6) 40%, transparent)` : 'rgba(14,24,32,0.35)',
        border: `1px solid ${hovered ? sc + '44' : 'rgba(255,255,255,0.04)'}`,
        cursor: canNav || onEdit ? 'pointer' : 'default',
        transition: 'all .25s ease', position: 'relative', overflow: 'hidden', minWidth: 0,
      }}
    >
      {/* status gem on the left edge */}
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '20%', bottom: '20%', width: 2, borderRadius: 2, background: sc, opacity: hovered ? 1 : .5, boxShadow: hovered ? `0 0 10px ${sc}` : 'none', transition: 'all .25s' }} />
      <div style={{
        width: isCompact ? 36 : 44, height: isCompact ? 52 : 62,
        flexShrink: 0, background: C.surface, borderRadius: 6,
        border: `1px solid ${hovered ? sc + '66' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', transition: 'border-color .25s',
      }}>
        {drama.coverImage
          ? <img src={sizedCover(drama.coverImage, 'w185')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(16)
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', whiteSpace: 'nowrap',
          overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{drama.title}</div>
        <div style={{ fontSize: 11, color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center' }}>
          {/* coloured per drama type (Korean/Chinese/Japanese) */}
          <span style={{ color: tColor, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{typeLabel(type, isCompact)}</span>
          {drama.year && <span>{drama.year}</span>}
          {!isCompact && drama.genres?.[0] && <span>{drama.genres[0]}</span>}
        </div>
      </div>

      {/* Rating comes before status, fixed width so ratings line up in a
          straight column regardless of the status label's length */}
      {drama.rating > 0 && (
        <div style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: C.gold,
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${C.gold}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          {drama.rating}
          <span style={{ fontSize: 9, color: C.textDim, fontWeight: 400 }}>/10</span>
        </div>
      )}
      <div style={{
        fontSize: isCompact ? 8.5 : 10, fontWeight: 600, letterSpacing: '0.1em', color: sc,
        padding: isCompact ? '4px 7px' : '5px 12px', borderRadius: 999,
        border: `1px solid ${sc}44`, background: `${sc}12`,
        minWidth: isCompact ? 62 : 112, textAlign: 'center', boxSizing: 'border-box',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        flexShrink: 0, fontFamily: FONT.display,
      }}>{drama.status}</div>
    </InfoLink>
  )
}

// Receives the list fetched once by Dashboard (no separate GET here).
function RecentlyAddedSection({ dramas, onEdit, isCompact }) {
  const recent = [...dramas]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(d => <RecentlyAddedCard key={d._id} drama={d} onEdit={onEdit} isCompact={isCompact} />)}
      </div>
    </section>
  )
}

// ── Root Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard({ isCompact = false }) {
  usePageTitle('Midgard')
  const { user, loading: authLoading } = useAuth()
  const [dramas,  setDramas]  = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const [listAttempt, setListAttempt] = useState(0)

  useEffect(() => {
    if (authLoading) return
    // Signed out: no personal list to fetch (avoids a guaranteed 401)
    if (!user) { setDramas([]); setListError(false); setLoading(false); return }
    let cancelled = false
    axios.get(API)
      .then(r => { if (!cancelled) { setDramas(r.data); setListError(false) } })
      .catch(err => { console.error(err); if (!cancelled) setListError(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [user, authLoading, listAttempt])

  const retryList = () => { setLoading(true); setListError(false); setListAttempt(a => a + 1) }

  // Entries without a TMDB link can't open the Info page, so they open the
  // editor here; the list updates in place afterwards.
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const handleSaved = saved => {
    const id = editing?._id
    setEditing(null)
    if (saved && id) setDramas(ds => ds.map(d => (d._id === id ? saved : d)))
    else axios.get(API).then(r => setDramas(r.data)).catch(console.error)
  }
  const handleDeleted = () => {
    const id = editing?._id
    setEditing(null)
    setDramas(ds => ds.filter(d => d._id !== id))
  }

  return (
    <div style={{ width: '100%' }}>
      {/* Stats render while loading (zeros fill in); a failed load shows an
          error with Retry instead of misleading zero counts. */}
      {listError ? (
        <div className="mid-section" style={{ marginBottom: isCompact ? 40 : 60 }}>
          <InlineError text="Couldn’t load your list, so your stats and Currently Watching are hidden." onRetry={retryList} isCompact={isCompact} />
        </div>
      ) : !authLoading && !user ? (
        // Signed out: no list, so no row of zeros
        <div className="mid-section" style={{ marginBottom: isCompact ? 40 : 60 }}>
          <SignInNote text="Sign in to see your drama stats here." isCompact={isCompact} />
        </div>
      ) : (
        <StatsRow dramas={dramas} loading={loading || authLoading} isCompact={isCompact} />
      )}
      <TrendingSection isCompact={isCompact} />
      {!loading && !listError && <CurrentlyWatchingSection dramas={dramas} onEdit={setEditing} isCompact={isCompact} />}
      <Top10Section isCompact={isCompact} />
      <RecentlyReleasedSection isCompact={isCompact} />
      <ExploreSection isCompact={isCompact} />
      {/* Recently Added — uses dramas already fetched above, no extra API call */}
      {!loading && !listError && <RecentlyAddedSection dramas={dramas} onEdit={setEditing} isCompact={isCompact} />}
      {editing && (
        <EntryModal
          key={editing._id}
          tmdbData={null}
          existingEntry={editing}
          onClose={closeEdit}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
