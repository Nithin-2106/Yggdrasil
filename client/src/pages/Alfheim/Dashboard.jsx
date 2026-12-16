import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import Counter from '../../components/Counter'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  fetchAnimeDashboard,
  searchAnime,
  detectAnimeFormat,
  getTitle,
  getYear,
  getCover,
  getCardCover,
  storedCoverProps,
  formatScore,
} from '../../utils/anilistAnimeSearch'
import { C, FONT, FORMAT_COLOR, STATUS_COLOR, RANK_COLOR } from './theme'
import { Filigree, RuneStone, ElvenStar, KnotRule } from './ornaments'
import { clickable } from './a11y'
import { episodeProgress } from './entryShared'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { useDialog } from './useDialog'
import { infoTo, linkReset } from './infoLink'

const API        = '/api/media/anime'
const TOP10_LIST = '/api/animetop10/list'
const TOP10_SLOT = '/api/animetop10'

// Number of items pulled for the horizontal-scroll rails.
const TRENDING_COUNT = 45
const SEASONAL_COUNT = 45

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
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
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
    background: 'rgba(9,14,28,0.92)',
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

// ── Anime card (shared by Trending / Recently Released / Explore) ─────────────
function AnimeCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const format = detectAnimeFormat(item)
  const fColor = FORMAT_COLOR[format] || C.primary
  const cover  = getCardCover(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const title  = getTitle(item)
  const hasScore = score && parseFloat(score) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full

  return (
    <Link
      to={infoTo(item.id)}
      aria-label={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...linkReset, display: 'block',
        flexShrink: 0, width: w, cursor: 'pointer', scrollSnapAlign: 'start', borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <div style={{
        width: w, height: h, background: C.surface, borderRadius: RADIUS,
        border: `1px solid ${hovered ? fColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', position: 'relative',
        boxShadow: hovered
          ? `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${fColor}33`
          : '0 8px 22px rgba(0,0,0,0.45)',
        transition: 'border-color .3s ease, box-shadow .3s ease',
      }}>
        {cover
          ? <img src={cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        {/* soft shade so badges read on bright art */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 28%, transparent 62%, rgba(7,11,22,0.7))' }} />
        <PosterBadge color={fColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{format}</PosterBadge>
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
          {year && item.episodes > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.episodes > 0 && (
            <span style={{ fontSize: 10, color: fColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em' }}>{item.episodes} eps</span>
          )}
        </div>
      </div>
    </Link>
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
        background: `radial-gradient(120% 90% at 50% 0%, ${color}${hovered ? '26' : '12'}, transparent 60%), linear-gradient(180deg, rgba(21,32,57,0.8), rgba(14,21,38,0.7))`,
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
          // Until the list is in, a quiet placeholder: a 0 here would be
          // remembered and the real count would roll up from it
          <span aria-hidden="true" style={{ display: 'block', width: isCompact ? 30 : 46, height: isCompact ? 28 : 40, borderRadius: 8, ...shimmerBg }} />
        ) : isNumeric ? (
          <Counter
            memoryKey={`alf-stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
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

function StatsRow({ anime, isCompact, loading }) {
  const rated = anime.filter(a => a.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, a) => s + a.rating, 0) / rated.length).toFixed(1)
    : '—'

  return (
    <div className="alf-section" style={{ display: 'grid', gridTemplateColumns: isCompact ? 'repeat(3, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 40 : 60 }}>
      <StatCard label="Total"         value={anime.length}                                          color={C.primary}                 rune="ᚨ" isCompact={isCompact} loading={loading} />
      <StatCard label="Watching"      value={anime.filter(a => a.status === 'Watching').length}      color={STATUS_COLOR.Watching}      rune="ᚹ" isCompact={isCompact} loading={loading} />
      <StatCard label="Completed"     value={anime.filter(a => a.status === 'Completed').length}     color={STATUS_COLOR.Completed}     rune="ᚲ" isCompact={isCompact} loading={loading} />
      <StatCard label="Plan to Watch" value={anime.filter(a => a.status === 'Plan to Watch').length} color={STATUS_COLOR['Plan to Watch']} rune="ᛈ" isCompact={isCompact} loading={loading} />
      <StatCard label="On Hold"       value={anime.filter(a => a.status === 'On Hold').length}       color={STATUS_COLOR['On Hold']}    rune="ᚺ" isCompact={isCompact} loading={loading} />
      <StatCard label="Dropped"       value={anime.filter(a => a.status === 'Dropped').length}       color={STATUS_COLOR.Dropped}       rune="ᛞ" isCompact={isCompact} loading={loading} />
      <StatCard label="Avg Rating"    value={avgRating}                                              color={C.gold}                    rune="★" isCompact={isCompact} wide={isCompact} loading={loading} />
    </div>
  )
}

const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
// Loading and failure states shared by the AniList rails. A failed rail
// keeps its place with a small Retry instead of vanishing.
function RailSkeleton({ isCompact, count }) {
  return (
    <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
      {Array.from({ length: count ?? (isCompact ? 4 : 7) }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
    </div>
  )
}

function RailFallback({ title, rune, rails, isCompact, showBusy = false }) {
  return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      {rails.error ? (
        <InlineError message="Couldn’t load this from AniList." onRetry={rails.retry} />
      ) : (
        <>
          {showBusy && <BusyNote style={{ marginBottom: 12 }} />}
          <RailSkeleton isCompact={isCompact} />
        </>
      )}
    </section>
  )
}

function TrendingSection({ rails, isCompact }) {
  if (rails.loading || rails.error) {
    // The busy note sits on the first rail; all three share one request
    return <RailFallback title="Trending Now" rune="ᚦ" rails={rails} isCompact={isCompact} showBusy />
  }

  const items = (rails.data?.trending || []).slice(0, TRENDING_COUNT)
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Now" rune="ᚦ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 3. CURRENTLY WATCHING ─────────────────────────────────────────────────────
function WatchingCard({ anime, isCompact }) {
  const [hovered, setHovered] = useState(false)
  // With an unknown total, episodes watched still show ("EP 5"), just no bar
  const ep = episodeProgress(anime.episodes)
  const progress = ep?.pct ?? null
  const canNav = !!anime.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  // A real link when the entry is tied to AniList; otherwise a plain card
  const Wrap = canNav ? Link : 'div'
  return (
    <Wrap
      {...(canNav ? { to: infoTo(anime.anilistId), 'aria-label': anime.title } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...linkReset, display: 'block',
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
        {anime.coverImage
          ? <img {...storedCoverProps(anime.coverImage)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 30%, transparent 55%, rgba(7,11,22,0.85))' }} />
        {anime.format && <PosterBadge color={C.gold} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{anime.format}</PosterBadge>}
        {ep && (
          <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
            <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>EP</span>
            <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
              {ep.current}{ep.total && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {ep.total}</span>}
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
      }}>{anime.title}</div>
    </Wrap>
  )
}

// Most recently touched first: updatedAt, falling back to createdAt
const lastTouched = a => new Date(a.updatedAt || a.createdAt || 0).getTime() || 0

function CurrentlyWatchingSection({ anime, isCompact }) {
  const watching = anime
    .filter(a => a.status === 'Watching')
    .sort((a, b) => lastTouched(b) - lastTouched(a))
  if (!watching.length) return null
  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Watching" rune="ᚹ" count={watching.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {watching.map(a => <WatchingCard key={a._id} anime={a} isCompact={isCompact} />)}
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
  const [failed,  setFailed]  = useState(false)
  // The query the shown results (or failure) belong to. While the next one
  // is still in its debounce, "No anime found" waits instead of flashing.
  const [answered, setAnswered] = useState('')
  const dialogRef = useRef(null)
  const requestId = useRef(0)

  const runSearch = useCallback(async (q) => {
    const id = ++requestId.current
    if (!q.trim()) { setResults([]); setLoading(false); setFailed(false); setAnswered(''); return }
    setLoading(true)
    setFailed(false)
    try {
      const res = await searchAnime(q)
      if (id !== requestId.current) return
      setResults(res.slice(0, 12))
      setAnswered(q.trim())
    } catch {
      // AniList unreachable: say so (with Retry) instead of "No anime found"
      if (id !== requestId.current) return
      setResults([])
      setFailed(true)
      setAnswered(q.trim())
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  // Debounced search-as-you-type; Enter / the button still trigger instantly.
  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 350)
    return () => clearTimeout(t)
  }, [query, runSearch])

  // Focus starts in the search field and returns to what opened the picker;
  // Escape closes; the page behind doesn't scroll while it's open
  useDialog(dialogRef, onClose, 'input')

  const select = async (item) => {
    if (saving || existingIds.includes(item.id)) return
    setSaving(true); setError('')
    try {
      const res = await axios.put(`${TOP10_SLOT}/${position}`, {
        anilistId:  item.id,
        title:      getTitle(item),
        coverImage: getCover(item),
        year:       getYear(item),
        format:     detectAnimeFormat(item),
      })
      onSaved(res?.data)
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
        background: 'rgba(4,6,14,0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: isCompact ? 12 : 24,
      }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Choose anime for Top 10 slot ${position}`} style={{
        outline: 'none',
        background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
        border: `1px solid ${C.borderGold}`, borderRadius: 18,
        width: '100%', maxWidth: 620, maxHeight: '85vh', overflowY: 'auto',
        position: 'relative', boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 60px ${C.gold}14`,
        animation: 'alf-rise .35s cubic-bezier(.16,1,.3,1)',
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
            style={{ width: isCompact ? 44 : 36, height: isCompact ? 44 : 36, flexShrink: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.08)`, color: C.textMuted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
          >×</button>
        </div>

        <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 24px 16px', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={focused ? C.primary : C.textMuted} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
              style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />
            </svg>
            <input
              value={query}
              aria-label="Search anime title"
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch(query)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Search anime title…"
              style={{
                width: '100%', height: 44, padding: isCompact ? '0 46px 0 40px' : '0 36px 0 40px', borderRadius: 999,
                background: C.input,
                border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                color: C.text, fontSize: 14, fontFamily: 'inherit',
                outline: 'none', boxSizing: 'border-box', transition: 'border-color .2s',
              }}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{ position: 'absolute', right: isCompact ? 0 : 8, top: '50%', transform: 'translateY(-50%)', width: isCompact ? 44 : 28, height: isCompact ? 44 : 28, padding: 0, background: 'none', border: 'none', color: C.textMuted, fontSize: 16, cursor: 'pointer' }}
              >×</button>
            )}
          </div>
          <button
            onClick={() => runSearch(query)} disabled={loading || saving}
            style={{
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em',
              color: C.bg, background: `linear-gradient(135deg, ${C.primary}, #5FD3AA)`,
              border: 'none', borderRadius: 999, padding: '0 20px', minHeight: 44,
              cursor: loading || saving ? 'wait' : 'pointer', opacity: loading || saving ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >{loading ? 'Seeking…' : saving ? 'Saving…' : 'Search'}</button>
        </div>

        {error && <div role="alert" style={{ padding: '0 24px 12px', color: C.red, fontSize: 13 }}>{error}</div>}

        <BusyNote active={loading} style={{ margin: `0 ${isCompact ? 18 : 24}px 14px` }} />

        {!loading && failed && query.trim() && answered === query.trim() && (
          <InlineError
            message="AniList could not be reached."
            onRetry={() => runSearch(query)}
            style={{ margin: `0 ${isCompact ? 18 : 24}px 24px` }}
          />
        )}

        {!loading && !failed && query.trim() && answered === query.trim() && results.length === 0 && (
          <div style={{ padding: '0 24px 28px', textAlign: 'center', color: C.textMuted, fontSize: 16, fontFamily: FONT.story, fontStyle: 'italic' }}>
            No anime found for “{query}”
          </div>
        )}

        <div style={{
          padding: `0 ${isCompact ? 18 : 24}px 24px`,
          display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 92 : 110}px, 1fr))`, gap: 12,
        }}>
          {results.map(item => {
            const fColor = FORMAT_COLOR[detectAnimeFormat(item)] || C.primary
            const dup    = existingIds.includes(item.id)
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
                  onMouseEnter={e => { if (!saving && !dup) e.currentTarget.style.borderColor = fColor }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderPrimary }}
                >
                  {getCardCover(item)
                    ? <img src={getCardCover(item)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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

function DotsIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  )
}

function Top10Card({ entry, index, onEdit, onClear, isCompact }) {
  const [hovered,     setHovered]     = useState(false)
  const [showActions, setActions]     = useState(false)
  const [confirming,  setConfirming]  = useState(false)
  const menuBtnRef = useRef(null)
  // Closing the actions also backs out of a half-done Clear
  const setShowActions = open => { setActions(open); if (!open) setConfirming(false) }
  const isEmpty  = !entry.anilistId
  const fColor   = entry.format ? (FORMAT_COLOR[entry.format] || C.primary) : C.textDim
  const rankColor = index < 3 ? RANK_COLOR[index] : index <= 5 ? C.primary : C.aurora

  const wrapperRef     = useRef(null)
  const longPressTimer = useRef(null)
  const longPressFired = useRef(false)
  const touching       = useRef(false)
  // The kind of pointer that last pressed here. Touch browsers fire a
  // made-up mouseenter after a tap, so hover only counts for a real mouse.
  const pointerType    = useRef('mouse')

  const posterW      = isCompact ? CARD_W.compact : CARD_W.full
  const posterH      = isCompact ? CARD_H.compact : CARD_H.full
  const rankFontSize = isCompact ? 112 : 160
  const actionsGap   = isCompact ? 50 : 44

  // Long press (mobile) — reveals the action buttons without triggering navigation.
  const startLongPress = () => {
    if (isEmpty) return
    touching.current = true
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
  const endTouch = () => { touching.current = false; cancelLongPress() }
  // The tap that ends a long press only opens the actions, not the title
  const handlePosterClick = e => {
    if (longPressFired.current) { longPressFired.current = false; e.preventDefault() }
  }

  // Clear a pending long-press timer on unmount
  useEffect(() => () => clearTimeout(longPressTimer.current), [])

  // A tap or click elsewhere closes the actions; Escape closes them and
  // returns focus to the ⋯ button
  useEffect(() => {
    if (!showActions) return
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setActions(false); setConfirming(false)
      }
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setActions(false); setConfirming(false)
      menuBtnRef.current?.focus()
    }
    document.addEventListener('pointerdown', handleOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', handleOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [showActions])

  const actionBtn = (color, solid) => ({
    fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em',
    color: solid ? C.bg : color, background: solid ? color : 'rgba(9,14,28,0.96)',
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 14px', minHeight: isCompact ? 44 : 30, cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })

  const posterStyle = {
    width: posterW, height: posterH, flexShrink: 0,
    position: 'relative', zIndex: 2, borderRadius: RADIUS,
    background: isEmpty ? 'rgba(14,21,38,0.6)' : C.bg,
    border: isEmpty
      ? `1px dashed ${hovered ? C.gold + 'aa' : C.borderGold}`
      : `1px solid ${hovered ? fColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
    overflow: 'hidden', cursor: 'pointer',
    transform: hovered ? 'translateY(-10px)' : 'none',
    transformOrigin: 'bottom center', transition: 'transform .45s cubic-bezier(.16,1,.3,1), border-color .3s, box-shadow .3s',
    boxShadow: hovered && !isEmpty
      ? `0 24px 54px rgba(0,0,0,0.75), 0 0 30px ${rankColor}33`
      : '0 8px 22px rgba(0,0,0,0.45)',
  }

  // Edit from the menu: focus parks on ⋯ first, so it comes back there when
  // the picker closes (the menu itself disappears)
  const editFromMenu = () => { menuBtnRef.current?.focus(); setShowActions(false); onEdit() }
  // Clear takes two presses: the first asks, the second clears
  const clearFromMenu = () => {
    if (!confirming) { setConfirming(true); return }
    menuBtnRef.current?.focus()
    setShowActions(false)
    onClear()
  }

  return (
    <div
      ref={wrapperRef}
      className="alf-top10"
      style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', paddingBottom: actionsGap, scrollSnapAlign: 'start' }}
      onPointerDown={e => { pointerType.current = e.pointerType }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') { setHovered(true); setActions(true) } }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') { setHovered(false); setShowActions(false) } }}
      // A long press opens the actions, not the browser's menu; a mouse
      // right-click still gets the menu (with "Open in new tab")
      onContextMenu={isEmpty ? undefined : e => { if (touching.current) e.preventDefault() }}
      onTouchStart={startLongPress}
      onTouchEnd={endTouch}
      onTouchCancel={endTouch}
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
          WebkitTextStroke: `${isCompact ? 2.5 : 2.5}px ${isEmpty ? rankColor + '26' : rankColor + (hovered ? 'ee' : '88')}`,
          textShadow: hovered && !isEmpty ? `0 0 26px ${rankColor}55` : 'none',
          userSelect: 'none', transition: 'all .35s ease', letterSpacing: '-0.06em',
        }}>{index + 1}</div>
      </div>

      {isEmpty ? (
        <div
          {...clickable(onEdit, true, { role: 'button' })}
          aria-label={`Add anime to Top 10 slot ${index + 1}`}
          style={posterStyle}
        >
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', border: `1px solid ${C.borderGold}`, display: 'grid', placeItems: 'center', color: C.gold, fontSize: 22, opacity: hovered ? 1 : .6, transition: 'opacity .3s' }}>+</div>
            <div style={{ fontSize: 9, letterSpacing: '0.2em', fontFamily: FONT.display, color: C.textDim, textAlign: 'center', padding: '0 12px' }}>
              {isCompact ? 'TAP' : 'CLICK'} TO ADD
            </div>
          </div>
        </div>
      ) : (
        // A real link to the title; the ⋯ button below is its sibling
        <Link
          to={infoTo(entry.anilistId)}
          onClick={handlePosterClick}
          draggable={false}
          aria-label={`${index + 1}. ${entry.title}`}
          style={{ ...linkReset, display: 'block', ...posterStyle }}
        >
          {entry.coverImage
            ? <img {...storedCoverProps(entry.coverImage)} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : placeholder(28)
          }
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 28%)' }} />
          {entry.format && <PosterBadge color={fColor} style={{ top: 8, left: 8 }}>{entry.format}</PosterBadge>}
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
        </Link>
      )}

      {/* Visible ⋯ on every filled slot: Edit / Clear without a long press */}
      {!isEmpty && (
        <button
          ref={menuBtnRef}
          type="button"
          aria-label={`Options for ${entry.title}`}
          aria-expanded={showActions}
          // With a mouse, hovering already opened the actions — a click must
          // keep them open, not toggle them shut again. A tap toggles.
          onClick={e => { e.stopPropagation(); setShowActions(hovered && pointerType.current === 'mouse' ? true : !showActions) }}
          style={{
            position: 'absolute', top: 0, right: 0, zIndex: 11,
            width: 44, height: 44, padding: 0, border: 'none', background: 'none',
            display: 'grid', placeItems: 'center', cursor: 'pointer', color: C.text,
            transform: hovered ? 'translateY(-10px)' : 'none',
            transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
            WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          }}
        >
          <span style={{
            width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center',
            background: C.veil, border: `1px solid ${showActions ? C.gold : C.borderGold}`,
            color: showActions ? C.gold : C.text, boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
          }}>
            <DotsIcon size={15} />
          </span>
        </button>
      )}

      {!isEmpty && (
        <div className="alf-top10-actions" style={{
          position: 'absolute', bottom: 0, left: '50%',
          transform: 'translateX(-50%)', display: showActions ? 'flex' : 'none', gap: 6, zIndex: 10, whiteSpace: 'nowrap',
        }}>
          <button type="button" onClick={e => { e.stopPropagation(); editFromMenu() }} style={actionBtn(C.primary)}>Edit</button>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); clearFromMenu() }}
            aria-label={confirming ? `Confirm: clear slot ${index + 1}` : `Clear slot ${index + 1}`}
            style={actionBtn(C.red, confirming)}
          >{confirming ? 'Confirm' : 'Clear'}</button>
        </div>
      )}
    </div>
  )
}

const EMPTY_ENTRIES = () =>
  Array.from({ length: 10 }, (_, i) => ({
    position: i + 1, anilistId: null, title: '', coverImage: '', year: null, format: '',
  }))

function normaliseEntries(rawEntries) {
  return Array.from({ length: 10 }, (_, i) => {
    const found = (rawEntries || []).find(e => e.position === i + 1)
    return found || { position: i + 1, anilistId: null, title: '', coverImage: '', year: null, format: '' }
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

function Top10Section({ isCompact }) {
  const [entries,   setEntries]   = useState(EMPTY_ENTRIES)
  // 'loading' | 'ready' | 'error'. Slots can only be edited once the real
  // list is in: picking into placeholder slots would overwrite the Top 10.
  const [status,    setStatus]    = useState('loading')
  const [reloadKey, setReloadKey] = useState(0)
  const [modalSlot, setModalSlot] = useState(null)
  const [actionError, setActionError] = useState('')
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Sign-in comes back here afterwards (ProfilePage reads state.from)
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    // Signed out: placeholder slots that lead to sign-in (no guaranteed 401)
    const request = user ? axios.get(TOP10_LIST).then(res => res.data?.entries) : Promise.resolve([])
    request
      .then(raw => { if (!cancelled) { setEntries(normaliseEntries(raw)); setStatus('ready') } })
      .catch(err => {
        console.error('Top10 load error:', err)
        if (!cancelled) setStatus('error')
      })
    return () => { cancelled = true }
  }, [user, authLoading, reloadKey])

  const retry = () => { setStatus('loading'); setActionError(''); setReloadKey(k => k + 1) }

  // Saves and clears answer with the updated list; use it, or reload
  const applyResponse = (data) => {
    if (Array.isArray(data?.entries)) setEntries(normaliseEntries(data.entries))
    else setReloadKey(k => k + 1)
  }

  const clearSlot = async (pos) => {
    if (!user) { signIn(); return }
    if (status !== 'ready') return
    setActionError('')
    try {
      const res = await axios.delete(`${TOP10_SLOT}/${pos}`)
      applyResponse(res.data)
    } catch (err) {
      console.error('Top10 clear error:', err)
      setActionError(err.response?.data?.message || `Couldn’t clear slot ${pos}. Try again.`)
    }
  }

  const openEdit = (pos) => {
    if (!user) { signIn(); return }
    if (status !== 'ready') return
    setActionError('')
    setModalSlot(pos)
  }

  const closeModal = useCallback(() => setModalSlot(null), [])

  const existingIdsForSlot = (pos) =>
    entries.filter(e => e.position !== pos && e.anilistId).map(e => e.anilistId)

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Top 10 Anime" rune="ᛏ" isCompact={isCompact} />
      {actionError && status === 'ready' && (
        <div role="alert" style={{ marginBottom: 6, color: C.red, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true" style={{ fontFamily: FONT.display }}>ᚾ</span>{actionError}
        </div>
      )}
      {status === 'loading' ? (
        <Top10Skeleton isCompact={isCompact} />
      ) : status === 'error' ? (
        <ErrorNotice message="Could not load your Top 10." onRetry={retry} compact={isCompact} />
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
      {modalSlot !== null && (
        <Top10SearchModal
          position={modalSlot}
          existingIds={existingIdsForSlot(modalSlot)}
          isCompact={isCompact}
          onClose={closeModal}
          onSaved={applyResponse}
        />
      )}
    </section>
  )
}

// ── 5. RECENTLY RELEASED ─────────────────────────────────────────────────────
// Current-season airing anime, sorted by popularity. AniList's
// season/seasonYear filter is accurate server-side, so no pooling is needed.
function RecentlyReleasedSection({ rails, isCompact }) {
  if (rails.loading || rails.error) {
    return <RailFallback title="Recently Released" rune="ᚾ" rails={rails} isCompact={isCompact} />
  }

  const items = (rails.data?.seasonal || []).slice(0, SEASONAL_COUNT)
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Shows 10 random picks per refresh, pooled across 4 sort orders on random pages.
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

// The picks on show, kept for the tab's lifetime so coming back to the
// Dashboard shows the same ten. Only "Cast the Runes" or a different pool
// (the cached AniList answer expired) picks again.
const exploreMemory = { pool: '', ids: [] }
const poolSignature = pool => pool.map(i => i.id).join(',')

function explorePicks(pool) {
  const sig = poolSignature(pool)
  if (sig === exploreMemory.pool) {
    const byId = new Map(pool.map(i => [i.id, i]))
    const kept = exploreMemory.ids.map(id => byId.get(id)).filter(Boolean)
    if (kept.length) return kept
  }
  const picks = pick10(pool, new Set())
  exploreMemory.pool = sig
  exploreMemory.ids  = picks.map(i => i.id)
  return picks
}

function ExploreSection({ rails, isCompact }) {
  // Shares the Dashboard's single AniList request with Trending and
  // Recently Released.
  const pool    = rails.data?.explore || []
  const loading = rails.loading
  const [shown,    setShown]    = useState([])
  const [spinning, setSpinning] = useState(false)
  const [prevPool, setPrevPool] = useState(null)
  const shownIds  = useRef(new Set())
  const spinTimer = useRef(null)

  // A newly arrived pool shows the remembered picks, or its first 10
  if (rails.data && pool !== prevPool) {
    setPrevPool(pool)
    setShown(explorePicks(pool))
  }
  useEffect(() => { shownIds.current = new Set(shown.map(i => i.id)) }, [shown])
  useEffect(() => () => clearTimeout(spinTimer.current), [])

  const refresh = () => {
    if (!pool.length) return
    setSpinning(true)
    const next = pick10(pool, shownIds.current)
    shownIds.current = new Set(next.map(i => i.id))
    exploreMemory.pool = poolSignature(pool)
    exploreMemory.ids  = next.map(i => i.id)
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
      Cast the Runes
    </button>
  )

  if (rails.error) return <RailFallback title="Explore" rune="ᚱ" rails={rails} isCompact={isCompact} />

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Explore" rune="ᚱ" right={RefreshButton} isCompact={isCompact} />
      <div style={{ opacity: spinning ? 0.4 : 1, transition: 'opacity .2s' }}>
        <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {loading
            ? Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)
            : shown.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)
          }
        </HorizontalScroll>
      </div>
    </section>
  )
}

// ── 7. RECENTLY ADDED ─────────────────────────────────────────────────────────
function RecentlyAddedCard({ anime, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const sc     = STATUS_COLOR[anime.status] || C.textMuted
  const canNav = !!anime.anilistId
  // A real link when the entry is tied to AniList; otherwise a plain row
  const Wrap   = canNav ? Link : 'div'

  return (
    <Wrap
      {...(canNav ? { to: infoTo(anime.anilistId) } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...linkReset,
        display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 18,
        padding: isCompact ? '10px 10px' : '12px 20px',
        borderRadius: 14,
        background: hovered ? `linear-gradient(90deg, ${sc}14, rgba(21,32,57,0.6) 40%, transparent)` : 'rgba(14,21,38,0.35)',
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
        {anime.coverImage
          ? <img {...storedCoverProps(anime.coverImage, 'thumb')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(16)
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: isCompact ? 13 : 14.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted,
          transition: 'color .25s', whiteSpace: 'nowrap',
          overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{anime.title}</div>
        <div style={{ fontSize: 11, color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center' }}>
          {anime.format && <span style={{ color: C.primary, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{anime.format}</span>}
          {anime.year && <span>{anime.year}</span>}
          {!isCompact && anime.genres?.[0] && <span>{anime.genres[0]}</span>}
        </div>
      </div>

      {anime.rating > 0 && (
        <div style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: C.gold,
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${C.gold}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          {anime.rating}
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
      }}>{anime.status}</div>
    </Wrap>
  )
}

function RecentlyAddedSection({ anime, isCompact }) {
  const recent = [...anime]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(a => <RecentlyAddedCard key={a._id} anime={a} isCompact={isCompact} />)}
      </div>
    </section>
  )
}

// ── Root Dashboard ────────────────────────────────────────────────────────────
// Trending, Recently Released and Explore come from one AniList request
// (fetchAnimeDashboard resolves to null when it fails).
function useDashboardRails() {
  const [state,     setState]     = useState({ data: null, loading: true, error: false })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchAnimeDashboard()
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ data, loading: false, error: !data }) })
    return () => { cancelled = true }
  }, [reloadKey])

  const retry = useCallback(() => {
    setState({ data: null, loading: true, error: false })
    setReloadKey(k => k + 1)
  }, [])

  return { ...state, retry }
}

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Alfheim')
  const { user, loading: authLoading } = useAuth()
  const [list,      setList]      = useState({ anime: [], loading: true, error: false })
  const [reloadKey, setReloadKey] = useState(0)
  const rails = useDashboardRails()

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    // Signed out: no personal list to fetch (avoids a guaranteed 401)
    const request = user ? axios.get(API).then(r => r.data) : Promise.resolve([])
    request
      .then(anime => { if (!cancelled) setList({ anime: Array.isArray(anime) ? anime : [], loading: false, error: false }) })
      .catch(err => {
        console.error(err)
        if (!cancelled) setList({ anime: [], loading: false, error: true })
      })
    return () => { cancelled = true }
  }, [user, authLoading, reloadKey])

  const retryList = () => {
    setList({ anime: [], loading: true, error: false })
    setReloadKey(k => k + 1)
  }

  const { anime, loading, error } = list

  return (
    <div style={{ width: '100%' }}>
      {/* A failed list load must not read as an empty list (all zeros) */}
      {error ? (
        <ErrorNotice
          message="Could not load your list, so your stats can’t be counted."
          onRetry={retryList}
          compact={isCompact}
          style={{ marginBottom: isCompact ? 40 : 60 }}
        />
      ) : (
        <StatsRow anime={anime} isCompact={isCompact} loading={loading} />
      )}
      <TrendingSection rails={rails} isCompact={isCompact} />
      {!loading && !error && <CurrentlyWatchingSection anime={anime} isCompact={isCompact} />}
      <Top10Section isCompact={isCompact} />
      <RecentlyReleasedSection rails={rails} isCompact={isCompact} />
      <ExploreSection rails={rails} isCompact={isCompact} />
      {!loading && !error && <RecentlyAddedSection anime={anime} isCompact={isCompact} />}
    </div>
  )
}
