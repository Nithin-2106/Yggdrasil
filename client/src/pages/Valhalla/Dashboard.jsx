import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import Counter from '../../components/Counter'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { anilistFetch } from '../../utils/anilistClient'
import { withCache, Uncached } from '../../utils/apiCache'
import {
  fetchBySort,
  searchManga,
  detectMangaType,
  detectMangaFormat,
  getTitle,
  getYear,
  getCover,
  formatScore,
} from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR, STATUS_COLOR, RANK_COLOR } from './theme'
import { Filigree, RuneStone, ShieldEmblem, KnotRule } from './ornaments'
import { clickable } from './a11y'

const API   = '/api/media/manga'
const TOP10 = '/api/mangatop10'

// ── AniList direct-fetch helpers (Trending + Recently Released) ────────────────
// These two sections bypass anilistSearch's fetchTrending/fetchRecentlyReleased
// because those helpers only pull a single AniList page and don't request/filter
// on startDate — which meant Trending got starved after the KR/CN filter, and
// Recently Released came back completely empty once a startDate check was added.
// This mirrors the proven pattern from BrowsePage.jsx: server-side filtering
// where possible, and pooled multi-page fetching so client-side filters never
// run the section dry.
//
// All requests still go through the shared anilistClient queue (imported
// above) — AniList enforces one rate-limit budget across the whole app, so
// Trending/Recently Released here share it with every other AniList call in
// both Alfheim and Valhalla, not just within this file.

const DASH_MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  popularity
  chapters
  genres
  startDate { year }
`

const POOL_PAGE_TTL = 10 * 60 * 1000 // 10 min — dashboard rails don't need fresher data

// Pulls pages until `target` items pass `accept`, or we run out of pages / hit maxPages.
// Each page is cached via withCache (failed/null pages are not cached), and
// `isCancelled` lets callers stop the page loop after unmount.
async function fetchMangaPool({ sort, extraFilter = '', accept, target, maxPages = 6, perPage = 50, isCancelled = () => false }) {
  const query = `
    query ($page: Int) {
      Page(page: $page, perPage: ${perPage}) {
        pageInfo { hasNextPage }
        media(
          type: MANGA
          format_not_in: [NOVEL, MUSIC]
          sort: [${sort}]
          status_not: NOT_YET_RELEASED
          isAdult: false
          ${extraFilter}
        ) { ${DASH_MEDIA_FIELDS} }
      }
    }
  `
  const seen = new Set()
  const pool = []
  const keyBase = `valhalla:dashPool:${sort}:${extraFilter.replace(/\s+/g, ' ').trim()}:${perPage}`
  for (let page = 1; page <= maxPages; page++) {
    if (isCancelled()) break
    const data = await withCache(`${keyBase}:p${page}`, POOL_PAGE_TTL, async () => {
      const res = await anilistFetch(query, { page })
      if (!res) throw new Uncached(null)
      return res
    })
    if (!data) break
    const items = data.Page?.media || []
    for (const item of items) {
      if (seen.has(item.id)) continue
      if (!accept(item)) continue
      seen.add(item.id)
      pool.push(item)
    }
    const hasNext = data.Page?.pageInfo?.hasNextPage ?? false
    if (!hasNext || pool.length >= target) break
  }
  return pool
}

// Number of items pulled for the horizontal-scroll rails.
const TRENDING_COUNT = 45
const RELEASED_COUNT = 45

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
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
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

  useEffect(() => {
    check()
    const el = ref.current
    if (!el) return
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null
    ro?.observe(el)
    // Re-check when the rail's items change (scrollWidth changes, el size doesn't)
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
    background: 'rgba(16,11,8,0.92)',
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

// ── Manga card (shared by Trending / Recently Released / Explore) ─────────────
function MangaCard({ item, onNavigate, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const cover  = getCover(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const title  = getTitle(item)
  const hasScore = score && parseFloat(score) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full

  return (
    <div
      {...clickable(() => onNavigate('Info', item.id))}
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
        {cover
          ? <img src={cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        {/* soft shade so badges read on bright art */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 28%, transparent 62%, rgba(12,8,6,0.7))' }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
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
          {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.chapters > 0 && (
            <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>{item.chapters} ch</span>
          )}
        </div>
      </div>
    </div>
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
function StatCard({ label, value, color, rune, isCompact, wide = false }) {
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
        background: `radial-gradient(120% 90% at 50% 0%, ${color}${hovered ? '26' : '12'}, transparent 60%), linear-gradient(180deg, rgba(38,26,19,0.8), rgba(26,18,14,0.7))`,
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
        {isNumeric ? (
          <Counter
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

function StatsRow({ manga, isCompact }) {
  const rated = manga.filter(m => m.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, m) => s + m.rating, 0) / rated.length).toFixed(1)
    : '—'

  return (
    <div className="val-section" style={{ display: 'grid', gridTemplateColumns: isCompact ? 'repeat(3, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 40 : 60 }}>
      <StatCard label="Total"        value={manga.length}                                         color={C.primary}                    rune="ᚨ" isCompact={isCompact} />
      <StatCard label="Reading"      value={manga.filter(m => m.status === 'Reading').length}      color={STATUS_COLOR.Reading}         rune="ᚹ" isCompact={isCompact} />
      <StatCard label="Completed"    value={manga.filter(m => m.status === 'Completed').length}    color={STATUS_COLOR.Completed}       rune="ᚲ" isCompact={isCompact} />
      <StatCard label="Plan to Read" value={manga.filter(m => m.status === 'Plan to Read').length} color={STATUS_COLOR['Plan to Read']} rune="ᛈ" isCompact={isCompact} />
      <StatCard label="On Hold"      value={manga.filter(m => m.status === 'On Hold').length}      color={STATUS_COLOR['On Hold']}      rune="ᚺ" isCompact={isCompact} />
      <StatCard label="Dropped"      value={manga.filter(m => m.status === 'Dropped').length}      color={STATUS_COLOR.Dropped}         rune="ᛞ" isCompact={isCompact} />
      <StatCard label="Avg Rating"   value={avgRating}                                             color={C.gold}                       rune="★" isCompact={isCompact} wide={isCompact} />
    </div>
  )
}

const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
// Pulled directly from AniList (not the fetchTrending util) because the util
// only fetches a single page — after filtering down to KR/CN countries that
// left the rail with far fewer than the target 40-45 cards. This pools across
// pages until 45 KR/CN items are collected (or AniList runs out of pages).
function TrendingSection({ onNavigate, isCompact }) {
  const [items,   setItems]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchMangaPool({
      sort: 'TRENDING_DESC',
      accept: item => ['KR', 'CN'].includes(item.countryOfOrigin) && Boolean(getCover(item)),
      target: TRENDING_COUNT,
      isCancelled: () => cancelled,
    })
      .then(pool => { if (!cancelled) setItems(pool.slice(0, TRENDING_COUNT)) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  if (loading) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Now" rune="ᚦ" isCompact={isCompact} />
      <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
        {Array.from({ length: isCompact ? 4 : 7 }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
      </div>
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Now" rune="ᚦ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} onNavigate={onNavigate} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 3. CURRENTLY READING ──────────────────────────────────────────────────────
function ReadingCard({ manga, onNavigate, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type     = manga.type || 'Manga'
  const tColor   = TYPE_COLOR[type] || C.primary
  const progress = manga.chapters?.total
    ? (manga.chapters.current / manga.chapters.total) * 100
    : null
  const canNav = !!manga.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  return (
    <div
      {...clickable(() => onNavigate('Info', manga.anilistId), canNav)}
      aria-label={manga.title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0, width: w, borderRadius: RADIUS, scrollSnapAlign: 'start',
        cursor: canNav ? 'pointer' : 'default',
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
        {manga.coverImage
          ? <img src={manga.coverImage} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 30%, transparent 55%, rgba(12,8,6,0.85))' }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
        {manga.chapters?.total > 0 && (
          <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
            <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>CH</span>
            <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
              {manga.chapters.current}<span style={{ color: C.textMuted, fontWeight: 400 }}> / {manga.chapters.total}</span>
            </span>
          </div>
        )}
        <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
          <Filigree color={C.primary} size={isCompact ? 10 : 13} opacity={0.9} />
        </div>
      </div>
      {progress !== null && (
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
      }}>{manga.title}</div>
    </div>
  )
}

function CurrentlyReadingSection({ manga, onNavigate, isCompact }) {
  const reading = manga.filter(m => m.status === 'Reading')
  if (!reading.length) return null
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Reading" rune="ᚹ" count={reading.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {reading.map(m => <ReadingCard key={m._id} manga={m} onNavigate={onNavigate} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 4. TOP 10 ─────────────────────────────────────────────────────────────────
function Top10SearchModal({ position, existingIds, onClose, onSaved, isCompact }) {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef = useRef(null)
  const requestId = useRef(0)

  const runSearch = useCallback(async (q) => {
    const id = ++requestId.current
    if (!q.trim()) { setResults([]); setLoading(false); return }
    setLoading(true)
    try {
      const res = await searchManga(q)
      if (id !== requestId.current) return
      setResults(res.slice(0, 12))
    } catch {
      if (id !== requestId.current) return
      setResults([])
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  // Debounced search-as-you-type; Enter / the button still trigger instantly.
  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 350)
    return () => clearTimeout(t)
  }, [query, runSearch])

  useEffect(() => { inputRef.current?.focus() }, [])

  // Escape closes; the page behind doesn't scroll while the modal is open
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const select = async (item) => {
    if (saving || existingIds.includes(item.id)) return
    setSaving(true); setError('')
    try {
      await axios.put(`${TOP10}/${position}`, {
        anilistId:  item.id,
        title:      getTitle(item),
        coverImage: getCover(item),
        year:       getYear(item),
        type:       detectMangaType(item),
        format:     detectMangaFormat(item),
      })
      onSaved()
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
        background: 'rgba(7,4,3,0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: isCompact ? 12 : 24,
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={`Choose manga for Top 10 slot ${position}`} style={{
        background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
        border: `1px solid ${C.borderGold}`, borderRadius: 18,
        width: '100%', maxWidth: 620, maxHeight: '85vh', overflowY: 'auto',
        position: 'relative', boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 60px ${C.gold}14`,
        animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
      }}>
        <Filigree color={C.gold} size={14} opacity={0.6} />

        <div style={{
          padding: isCompact ? '16px 18px 12px' : '18px 24px 14px',
          borderBottom: `1px solid ${C.borderGold}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10,
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 700, letterSpacing: '0.26em', color: C.gold }}>
            <RuneStone rune={String(position)} color={C.gold} size={26} />
            SELECT FOR SLOT {position}
          </span>
          <button
            onClick={onClose} aria-label="Close"
            style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.08)`, color: C.textMuted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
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
              aria-label="Search manga, manhwa or manhua title"
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch(query)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Search manga / manhwa / manhua…"
              style={{
                width: '100%', height: 44, padding: '0 36px 0 40px', borderRadius: 999,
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
                style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 28, height: 28, background: 'none', border: 'none', color: C.textMuted, fontSize: 16, cursor: 'pointer' }}
              >×</button>
            )}
          </div>
          <button
            onClick={() => runSearch(query)} disabled={loading || saving}
            style={{
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em',
              color: C.bg, background: `linear-gradient(135deg, ${C.primary}, #E8803C)`,
              border: 'none', borderRadius: 999, padding: '0 20px', minHeight: 44,
              cursor: loading || saving ? 'wait' : 'pointer', opacity: loading || saving ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >{loading ? 'Seeking…' : saving ? 'Saving…' : 'Search'}</button>
        </div>

        {error && <div role="alert" style={{ padding: '0 24px 12px', color: C.red, fontSize: 12 }}>{error}</div>}

        {!loading && query.trim() && results.length === 0 && (
          <div style={{ padding: '0 24px 28px', textAlign: 'center', color: C.textMuted, fontSize: 16, fontFamily: FONT.story, fontStyle: 'italic' }}>
            No manga found for “{query}”
          </div>
        )}

        <div style={{
          padding: `0 ${isCompact ? 18 : 24}px 24px`,
          display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 92 : 110}px, 1fr))`, gap: 12,
        }}>
          {results.map(item => {
            const tColor = TYPE_COLOR[detectMangaType(item)] || C.primary
            const dup    = existingIds.includes(item.id)
            return (
              <div
                key={item.id}
                {...clickable(() => select(item), !dup)}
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
                  onMouseEnter={e => { if (!saving && !dup) e.currentTarget.style.borderColor = tColor }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderPrimary }}
                >
                  {getCover(item)
                    ? <img src={getCover(item)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
                }}>{getTitle(item)}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Top10Card({ entry, index, onEdit, onClear, onNavigate, isCompact }) {
  const [hovered,     setHovered]     = useState(false)
  const [showActions, setShowActions] = useState(false)
  const isEmpty   = !entry.anilistId
  const tColor    = entry.type ? (TYPE_COLOR[entry.type] || C.primary) : C.textDim
  const rankColor = index < 3 ? RANK_COLOR[index] : index <= 5 ? C.primary : C.aurora

  const wrapperRef     = useRef(null)
  const longPressTimer = useRef(null)
  const longPressFired = useRef(false)

  const posterW      = isCompact ? CARD_W.compact : CARD_W.full
  const posterH      = isCompact ? CARD_H.compact : CARD_H.full
  const rankFontSize = isCompact ? 112 : 160
  const actionsGap   = isCompact ? 40 : 44

  // Long press (mobile) — reveals the action buttons without triggering navigation.
  const startLongPress = () => {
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
  const handlePosterClick = () => {
    if (longPressFired.current) { longPressFired.current = false; return }
    if (isEmpty) onEdit()
    else onNavigate('Info', entry.anilistId)
  }

  // Clear a pending long-press timer on unmount
  useEffect(() => () => clearTimeout(longPressTimer.current), [])

  useEffect(() => {
    if (!showActions) return
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowActions(false)
      }
    }
    document.addEventListener('touchstart', handleOutside)
    return () => document.removeEventListener('touchstart', handleOutside)
  }, [showActions])

  const actionBtn = color => ({
    fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em',
    color, background: 'rgba(16,11,8,0.96)',
    border: `1px solid ${color}55`, borderRadius: 999, padding: '7px 14px', minHeight: 30, cursor: 'pointer',
  })

  return (
    <div
      ref={wrapperRef}
      className="val-top10"
      style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', paddingBottom: actionsGap, scrollSnapAlign: 'start' }}
      onMouseEnter={() => { setHovered(true); setShowActions(true) }}
      onMouseLeave={() => { setHovered(false); setShowActions(false) }}
      onTouchStart={startLongPress}
      onTouchEnd={cancelLongPress}
      onTouchMove={cancelLongPress}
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

      <div
        {...clickable(handlePosterClick)}
        aria-label={isEmpty ? `Add manga to Top 10 slot ${index + 1}` : `${index + 1}. ${entry.title}`}
        style={{
          width: posterW, height: posterH, flexShrink: 0,
          position: 'relative', zIndex: 2, borderRadius: RADIUS,
          background: isEmpty ? 'rgba(26,18,14,0.6)' : C.bg,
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
              ? <img src={entry.coverImage} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : placeholder(28)
            }
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 28%)' }} />
            {entry.type && <PosterBadge color={tColor} style={{ top: 8, left: 8 }}>{entry.type}</PosterBadge>}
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
      </div>

      {!isEmpty && (
        <div className="val-top10-actions" style={{
          position: 'absolute', bottom: 0, left: '50%',
          transform: 'translateX(-50%)', display: showActions ? 'flex' : 'none', gap: 6, zIndex: 10, whiteSpace: 'nowrap',
        }}>
          <button onClick={e => { e.stopPropagation(); onEdit(); setShowActions(false) }} style={actionBtn(C.primary)}>Edit</button>
          <button onClick={e => { e.stopPropagation(); onClear(); setShowActions(false) }} style={actionBtn(C.red)}>Clear</button>
        </div>
      )}
    </div>
  )
}

const EMPTY_SLOT = (i) => ({
  position: i + 1, anilistId: null, title: '', coverImage: '', year: null, type: '', format: '',
})

const EMPTY_ENTRIES = () => Array.from({ length: 10 }, (_, i) => EMPTY_SLOT(i))

function normaliseEntries(rawEntries) {
  return Array.from({ length: 10 }, (_, i) => {
    const found = (rawEntries || []).find(e => e.position === i + 1)
    return found || EMPTY_SLOT(i)
  })
}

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

function Top10Section({ onNavigate, isCompact }) {
  const [entries,   setEntries]   = useState(EMPTY_ENTRIES)
  const [loading,   setLoading]   = useState(true)
  const [modalSlot, setModalSlot] = useState(null)
  const { user } = useAuth()
  const navigate = useNavigate()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await axios.get(`${TOP10}/list`)
      setEntries(normaliseEntries(res.data.entries))
    } catch {
      setEntries(EMPTY_ENTRIES())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const clearSlot = async (pos) => {
    if (!user) { navigate('/profile'); return }
    try {
      await axios.delete(`${TOP10}/${pos}`)
      load()
    } catch (err) {
      console.error('Top10 clear error:', err)
    }
  }

  const openEdit = (pos) => {
    if (!user) { navigate('/profile'); return }
    setModalSlot(pos)
  }

  const closeModal = useCallback(() => setModalSlot(null), [])

  // anilistIds already occupying a different slot — used to block duplicates
  // in the search modal.
  const existingIdsForSlot = (pos) =>
    entries.filter(e => e.position !== pos && e.anilistId).map(e => e.anilistId)

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Top 10" rune="ᛏ" isCompact={isCompact} />
      {loading ? (
        <Top10Skeleton isCompact={isCompact} />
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
              onNavigate={onNavigate}
            />
          ))}
        </HorizontalScroll>
      )}
      {modalSlot !== null && (
        <Top10SearchModal
          position={modalSlot}
          existingIds={existingIdsForSlot(modalSlot)}
          isCompact={isCompact}
          onClose={closeModal}
          onSaved={() => load()}
        />
      )}
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
// Manhwa-only, ~40-45 items. Pulled directly from AniList with the same
// server-side filter used on BrowsePage: countryOfOrigin "KR" + a
// startDate_greater floor, sorted by START_DATE_DESC. The old approach relied
// on fetchRecentlyReleased() and then filtered client-side on getYear(item) —
// but that util's query never requested startDate, so every item failed the
// filter and the section rendered nothing. Filtering by real start dates here
// also keeps old, never-actually-started series from occupying the top spots.
function RecentlyReleasedSection({ onNavigate, isCompact }) {
  const [items,   setItems]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      fetchMangaPool({
        sort: 'START_DATE_DESC',
        extraFilter: 'countryOfOrigin: "KR"\n          startDate_greater: 10000101',
        accept: item => Boolean(item.startDate?.year) && Boolean(getCover(item)),
        target: RELEASED_COUNT,
        isCancelled: () => cancelled,
      })
        .then(pool => { if (!cancelled) setItems(pool.slice(0, RELEASED_COUNT)) })
        .catch(() => {})
        .finally(() => { if (!cancelled) setLoading(false) })
    }, 600)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [])

  if (loading) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" isCompact={isCompact} />
      <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
        {Array.from({ length: isCompact ? 4 : 7 }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
      </div>
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} onNavigate={onNavigate} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Shows 10 random picks per refresh, pooled across 4 sort orders on random
// pages (60 per sort so refreshes keep feeling fresh with 10 slots).
function pick10(arr, excludeIds) {
  const available = arr.filter(i => !excludeIds.has(i.id))
  const source    = available.length >= 10 ? available : arr
  // Fisher–Yates; sort(() => random) is biased
  const out = [...source]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out.slice(0, 10)
}

function ExploreSection({ onNavigate, isCompact }) {
  const [pool,     setPool]     = useState([])
  const [shown,    setShown]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [spinning, setSpinning] = useState(false)
  const shownIds  = useRef(new Set())
  const spinTimer = useRef(null)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      const sorts = ['POPULARITY_DESC', 'SCORE_DESC', 'TRENDING_DESC', 'FAVOURITES_DESC']
      const fetches = sorts.map(sort => {
        const randomPage = Math.floor(Math.random() * 5) + 1
        return fetchBySort(sort, randomPage, 60).catch(() => [])
      })
      const results = await Promise.all(fetches)
      if (cancelled) return
      const seen = new Set()
      const valid = results.flat().filter(item => {
        if (!getCover(item)) return false
        if (seen.has(item.id)) return false
        seen.add(item.id)
        return true
      })
      setPool(valid)
      const initial = pick10(valid, new Set())
      shownIds.current = new Set(initial.map(i => i.id))
      setShown(initial)
      setLoading(false)
    }, 1200)
    return () => { cancelled = true; clearTimeout(timer); clearTimeout(spinTimer.current) }
  }, [])

  const refresh = () => {
    if (!pool.length) return
    setSpinning(true)
    const next = pick10(pool, shownIds.current)
    shownIds.current = new Set(next.map(i => i.id))
    setShown(next)
    clearTimeout(spinTimer.current)
    spinTimer.current = setTimeout(() => setSpinning(false), 450)
  }

  const RefreshButton = (
    <button
      onClick={refresh}
      disabled={loading}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
        color: C.primary, background: C.primarySoft,
        border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 16px', minHeight: 36,
        cursor: loading ? 'wait' : 'pointer', transition: 'all .2s', whiteSpace: 'nowrap',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.boxShadow = `0 0 16px ${C.primary}33` }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44'; e.currentTarget.style.boxShadow = 'none' }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
        style={{ transform: spinning ? 'rotate(360deg)' : 'none', transition: spinning ? 'transform .45s ease' : 'none' }}>
        <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
      </svg>
      Cast the Runes
    </button>
  )

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Explore" rune="ᚱ" right={RefreshButton} isCompact={isCompact} />
      <div style={{ opacity: spinning ? 0.4 : 1, transition: 'opacity .2s' }}>
        <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {loading
            ? Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)
            : shown.map(item => <MangaCard key={item.id} item={item} onNavigate={onNavigate} isCompact={isCompact} />)
          }
        </HorizontalScroll>
      </div>
    </section>
  )
}

// ── 7. RECENTLY ADDED ─────────────────────────────────────────────────────────
function RecentlyAddedCard({ manga, onNavigate, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = manga.type || 'Manga'
  const tColor = TYPE_COLOR[type] || C.primary
  const sc     = STATUS_COLOR[manga.status] || C.textMuted
  const canNav = !!manga.anilistId

  return (
    <div
      {...clickable(() => onNavigate('Info', manga.anilistId), canNav)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(38,26,19,0.6) 40%, transparent)` : 'rgba(26,18,14,0.35)',
        border: `1px solid ${hovered ? sc + '44' : 'rgba(255,255,255,0.04)'}`,
        cursor: canNav ? 'pointer' : 'default',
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
        {manga.coverImage
          ? <img src={manga.coverImage} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(16)
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', whiteSpace: 'nowrap',
          overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{manga.title}</div>
        <div style={{ fontSize: 11, color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center' }}>
          <span style={{ color: tColor, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{type}</span>
          {manga.year && <span>{manga.year}</span>}
          {!isCompact && manga.genres?.[0] && <span>{manga.genres[0]}</span>}
        </div>
      </div>

      {manga.rating > 0 && (
        <div style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: C.gold,
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${C.gold}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          {manga.rating}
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
      }}>{manga.status}</div>
    </div>
  )
}

function RecentlyAddedSection({ manga, onNavigate, isCompact }) {
  // Slice recent 10 from already-fetched manga — no second API call needed
  const recent = [...manga]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(m => <RecentlyAddedCard key={m._id} manga={m} onNavigate={onNavigate} isCompact={isCompact} />)}
      </div>
    </section>
  )
}

// ── Root Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard({ onNavigate, isCompact = false }) {
  const { user, loading: authLoading } = useAuth()
  const [manga,   setManga]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    // Signed out: no personal list to fetch (avoids a guaranteed 401)
    if (!user) { setManga([]); setLoading(false); return }
    let cancelled = false
    axios.get(API)
      .then(r => { if (!cancelled) setManga(r.data) })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [user, authLoading])

  return (
    <div style={{ width: '100%' }}>
      {/* Stats always render (shows zeros while loading) */}
      <StatsRow manga={manga} isCompact={isCompact} />
      <TrendingSection onNavigate={onNavigate} isCompact={isCompact} />
      {!loading && <CurrentlyReadingSection manga={manga} onNavigate={onNavigate} isCompact={isCompact} />}
      <Top10Section onNavigate={onNavigate} isCompact={isCompact} />
      <RecentlyReleasedSection onNavigate={onNavigate} isCompact={isCompact} />
      <ExploreSection onNavigate={onNavigate} isCompact={isCompact} />
      {/* Recently Added — uses manga already fetched above, no extra API call */}
      {!loading && <RecentlyAddedSection manga={manga} onNavigate={onNavigate} isCompact={isCompact} />}
    </div>
  )
}
