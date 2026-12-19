import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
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
  formatScore,
} from '../../utils/anilistAnimeSearch'
import { C, FONT, FORMAT_COLOR, STATUS_COLOR, RANK_COLOR } from './theme'
import { Filigree, RuneStone, ElvenStar, KnotRule } from './ornaments'
import { clickable } from './a11y'
import { episodeProgress } from './entryShared'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { useDialog } from './useDialog'
import { infoTo, linkReset } from './infoLink'
import { useAnimeList, useListStatus, showUndo } from './listStore'
import QuickMenu, { InListChip, DotsIcon } from './QuickMenu'
import { fetchAiring, fetchRecommendations } from './alfheimQueries'
import RelativeDate from './RelativeDate'
import { SyncMarker } from './SyncMarker'
import { anilistPosterProps, storedAnilistPosterProps, ratingColor, ratingLabel } from '../../utils/display'
import { openPickForMe } from '../../utils/globalUi'
import { DashboardSpotlight, ComingSoonSection, RealmLinks } from './DashboardHero'
import { useDashboardExtras } from './useAlfheimExtras'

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
function AnimeCard({ item, isCompact, note }) {
  const [hovered, setHovered] = useState(false)
  const inList = useListStatus(item.id)
  const format = detectAnimeFormat(item)
  const fColor = FORMAT_COLOR[format] || C.primary
  const cover  = getCardCover(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const title  = getTitle(item)
  const hasScore = score && parseFloat(score) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full

  // The ⋯ menu is the link's sibling, so using it never opens the title
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start', borderRadius: RADIUS,
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
    <Link
      to={infoTo(item.id)}
      aria-label={[title, inList && `in your list: ${inList}`, note].filter(Boolean).join(', ')}
      style={{ ...linkReset, display: 'block', cursor: 'pointer', borderRadius: RADIUS }}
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
          ? <img {...anilistPosterProps(item.coverImage, `${w}px`)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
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
        {note && (
          <div aria-hidden="true" style={{
            marginTop: 6, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 13 : 14,
            color: C.textDim, lineHeight: 1.25,
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            overflowWrap: 'anywhere',
          }}>{note}</div>
        )}
      </div>
    </Link>
    <QuickMenu media={item} style={{ position: 'absolute', top: 0, right: 0 }} />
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
      <StatCard label="Avg Rating"    value={avgRating}                                              color={ratingColor(rated.length ? avgRating : null) || C.gold}                    rune="★" isCompact={isCompact} wide={isCompact} loading={loading} />
    </div>
  )
}

const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

// ── Shortcuts: For You, History, Pick for me (signed in) ─────────────────────
const shortcutIcons = {
  // a leaf: suggestions grown from your list
  forYou: <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7" />,
  // an hourglass: your history
  history: <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" />,
  // a die: pick something for me
  pick: <><rect x="4" y="4" width="16" height="16" rx="3.5" /><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none" /><circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none" /></>,
}

function ShortcutsRow({ isCompact }) {
  const item = color => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9, boxSizing: 'border-box',
    minHeight: 44, padding: '0 18px', borderRadius: 999, minWidth: 0,
    fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
    color, background: 'rgba(10,17,32,0.6)', border: `1px solid ${color}44`,
    textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })
  const icon = d => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>{d}</svg>
  )
  return (
    <nav aria-label="Shortcuts" className="alf-section alf-dash-shortcuts" style={{
      display: isCompact ? 'grid' : 'flex', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      flexWrap: 'wrap', gap: isCompact ? 8 : 10, marginBottom: isCompact ? 18 : 24,
    }}>
      <style>{`
        .alf-dash-shortcuts > * { transition: border-color .2s, box-shadow .2s, transform .2s; }
        .alf-dash-shortcuts > *:hover { border-color: currentColor !important; box-shadow: 0 0 18px -6px currentColor; transform: translateY(-1px); }
        @media (max-width: 430px) {
          .alf-dash-shortcuts > * { padding: 0 8px !important; letter-spacing: 0.1em !important; gap: 6px !important; }
          .alf-dash-long { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .alf-dash-shortcuts > * { transition: none; } .alf-dash-shortcuts > *:hover { transform: none; } }
      `}</style>
      <Link to="/for-you" style={item(C.primary)}>{icon(shortcutIcons.forYou)}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>For You</span></Link>
      <Link to="/history" style={item(C.crystal)}>{icon(shortcutIcons.history)}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>History</span></Link>
      <button type="button" onClick={() => openPickForMe({ realm: 'anime' })} aria-haspopup="dialog" aria-label="Pick for me" style={item(C.aurora)}>
        {icon(shortcutIcons.pick)}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>Pick<span className="alf-dash-long"> for me</span></span>
      </button>
    </nav>
  )
}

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

// ── Airing times ──────────────────────────────────────────────────────────────
const HOUR_MS = 60 * 60 * 1000
const DAY_MS  = 24 * HOUR_MS

// The next episode still to come (the cached schedule can be a little old)
function nextEpisode(airing, now) {
  if (!airing) return null
  return airing.upcoming.find(n => n.airingAt > now) || (airing.next.airingAt > now ? airing.next : null)
}

// "in 3h" / "in 40m" inside a day, else the weekday, else the date
function whenLabel(at, now) {
  const ms = at - now
  if (ms < HOUR_MS) return `in ${Math.max(1, Math.round(ms / 60000))}m`
  if (ms < DAY_MS)  return `in ${Math.floor(ms / HOUR_MS)}h`
  if (ms < 6 * DAY_MS) return new Date(at).toLocaleDateString(undefined, { weekday: 'short' })
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
const timeLabel = at => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

function CalendarGlyph({ size = 10 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  )
}

// ── 3. CURRENTLY WATCHING ─────────────────────────────────────────────────────
function WatchingCard({ anime, isCompact, airing, now }) {
  const [hovered, setHovered] = useState(false)
  // With an unknown total, episodes watched still show ("EP 5"), just no bar
  const ep = episodeProgress(anime.episodes)
  const progress = ep?.pct ?? null
  const canNav = !!anime.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  // Next episode: "Ep 7 · Fri", or "Ep 7 · in 3h" inside a day
  const next  = nextEpisode(airing, now)
  const soon  = next && next.airingAt - now < DAY_MS
  const airsLabel = next && `Ep ${next.episode} · ${whenLabel(next.airingAt, now)}`
  const airsSpoken = next && `episode ${next.episode} airs ${soon ? whenLabel(next.airingAt, now) : new Date(next.airingAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`

  // A real link when the entry is tied to AniList; otherwise a plain card
  const Wrap = canNav ? Link : 'div'
  return (
    <Wrap
      {...(canNav ? { to: infoTo(anime.anilistId), 'aria-label': [anime.title, airsSpoken].filter(Boolean).join(', ') } : {})}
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
          ? <img {...storedAnilistPosterProps(anime.coverImage, `${w}px`)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(isCompact ? 26 : 34)
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 30%, transparent 55%, rgba(7,11,22,0.85))' }} />
        {anime.format && <PosterBadge color={C.gold} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{anime.format}</PosterBadge>}
        {next && (
          <PosterBadge
            color={soon ? C.gold : C.aurora}
            style={{
              top: anime.format ? (isCompact ? 30 : 33) : 8, left: 8, fontSize: isCompact ? 8 : 9,
              display: 'inline-flex', alignItems: 'center', gap: 4, textTransform: 'uppercase',
              boxShadow: soon ? `0 0 12px ${C.gold}44` : 'none',
            }}
          >
            <CalendarGlyph size={isCompact ? 9 : 10} />{airsLabel}
          </PosterBadge>
        )}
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

function CurrentlyWatchingSection({ anime, isCompact, airingMap, now, signedIn }) {
  const watching = anime
    .filter(a => a.status === 'Watching')
    .sort((a, b) => lastTouched(b) - lastTouched(a))
  if (!watching.length) {
    if (!signedIn) return null
    // Signed in but nothing on the go: a short hint, not a missing section
    return (
      <section className="alf-section" style={sectionGap(isCompact)}>
        <SectionHeader title="Currently Watching" rune="ᚹ" isCompact={isCompact} />
        <div style={{
          display: 'flex', alignItems: 'center', gap: isCompact ? 12 : 18, flexWrap: 'wrap',
          padding: isCompact ? '16px 14px' : '20px 24px', borderRadius: 16,
          background: `linear-gradient(90deg, ${C.primary}10, rgba(14,21,38,0.45) 50%)`,
          border: '1px solid rgba(255,255,255,0.06)',
        }}>
          <ElvenStar size={isCompact ? 26 : 30} color={C.primary} strokeWidth={1.2} style={{ opacity: 0.7 }} />
          <div style={{ flex: '1 1 180px', minWidth: 0, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 17 : 19, color: C.textMuted, lineHeight: 1.35 }}>
            Nothing on the go. Start something new.
          </div>
          <Link to="/alfheim?page=Browse" style={{
            ...linkReset,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999,
            padding: '0 22px', minHeight: 44, boxSizing: 'border-box', whiteSpace: 'nowrap',
          }}>
            Browse anime
          </Link>
        </div>
      </section>
    )
  }
  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Watching" rune="ᚹ" count={watching.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {watching.map(a => (
          <WatchingCard
            key={a._id} anime={a} isCompact={isCompact} now={now}
            airing={a.anilistId ? airingMap?.get(Number(a.anilistId)) : null}
          />
        ))}
      </HorizontalScroll>
    </section>
  )
}

// ── 3b. THIS WEEK ─────────────────────────────────────────────────────────────
// The next seven days of episodes for titles you're watching or plan to.
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }

function ScheduleItem({ item, isCompact, now }) {
  const sc = STATUS_COLOR[item.status] || C.primary
  const aired = item.airingAt <= now
  const soon  = !aired && item.airingAt - now < DAY_MS
  return (
    <Link
      to={infoTo(item.id)}
      aria-label={`${item.title}, episode ${item.episode}, ${aired ? 'aired' : 'airs'} at ${timeLabel(item.airingAt)}. ${item.status}`}
      className="alf-week-item"
      style={{
        ...linkReset, display: 'flex', alignItems: 'center', gap: 9, minHeight: 44,
        padding: '6px 8px 6px 6px', borderRadius: 10, position: 'relative', minWidth: 0,
        background: 'rgba(14,21,38,0.55)', border: `1px solid ${soon ? C.gold + '55' : 'rgba(255,255,255,0.05)'}`,
        opacity: aired ? 0.55 : 1,
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 8px ${sc}` }} />
      <span style={{ width: 30, height: 43, flexShrink: 0, borderRadius: 5, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.08)' }}>
        {item.cover
          ? <img src={item.cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(12)
        }
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
        <span className="alf-week-title" style={{
          fontSize: isCompact ? 12 : 12.5, fontWeight: 600, color: C.textMuted, lineHeight: 1.25,
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
        }}>{item.title}</span>
        <span style={{ fontFamily: FONT.display, fontSize: 9.5, letterSpacing: '0.1em', color: soon ? C.gold : C.textDim, whiteSpace: 'nowrap' }}>
          EP {item.episode} · {timeLabel(item.airingAt)}
        </span>
      </span>
    </Link>
  )
}

function ThisWeekSection({ anime, airing, isCompact, now }) {
  const days = useMemo(() => {
    const start = startOfDay(now)
    const list = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i)
      return { start: d.getTime(), items: [] }
    })
    const end = (() => { const d = new Date(start); d.setDate(d.getDate() + 7); return d.getTime() })()
    if (!airing.map) return list
    const byId = new Map()
    anime.forEach(a => {
      if ((a.status === 'Watching' || a.status === 'Plan to Watch') && a.anilistId) byId.set(Number(a.anilistId), a)
    })
    airing.map.forEach((m, id) => {
      const entry = byId.get(id)
      if (!entry) return
      m.upcoming.forEach(n => {
        if (n.airingAt < start || n.airingAt >= end) return
        const day = list.findIndex((d, i) => n.airingAt >= d.start && (i === 6 || n.airingAt < list[i + 1].start))
        if (day < 0) return
        list[day].items.push({
          key: `${id}-${n.episode}`, id, episode: n.episode, airingAt: n.airingAt,
          title: entry.title || m.title?.english || m.title?.romaji || '',
          cover: m.coverImage?.medium || m.coverImage?.large || '',
          status: entry.status,
        })
      })
    })
    list.forEach(d => d.items.sort((a, b) => a.airingAt - b.airingAt))
    return list
  }, [anime, airing.map, now])

  const total = days.reduce((n, d) => n + d.items.length, 0)
  if (airing.error) {
    return (
      <section style={sectionGap(isCompact)}>
        <SectionHeader title="This Week" rune="ᛃ" isCompact={isCompact} />
        <InlineError message="Couldn’t load the airing schedule from AniList." onRetry={airing.retry} />
      </section>
    )
  }
  if (!total) return null

  const dayColumn = (d, i) => {
    const date  = new Date(d.start)
    const today = i === 0
    return (
      <div key={d.start} role="listitem" style={{
        flexShrink: 0, width: isCompact ? 168 : 'auto', minWidth: 0, scrollSnapAlign: 'start',
        display: 'flex', flexDirection: 'column', gap: 6,
        padding: '10px 8px 10px', borderRadius: 14, boxSizing: 'border-box',
        background: today
          ? `radial-gradient(120% 60% at 50% 0%, ${C.gold}14, transparent 70%), rgba(14,21,38,0.45)`
          : 'rgba(14,21,38,0.3)',
        border: `1px solid ${today ? C.borderGold : 'rgba(255,255,255,0.05)'}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, padding: '0 4px 4px' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: today ? C.gold : C.textMuted }}>
            {today ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' })}
          </span>
          <span style={{ fontFamily: FONT.display, fontSize: 10, color: C.textDim }}>
            {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        </div>
        {d.items.length ? (
          <div role="list" aria-label={`${today ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'long' })}: ${d.items.length} episode${d.items.length === 1 ? '' : 's'}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {d.items.map(item => <div role="listitem" key={item.key}><ScheduleItem item={item} isCompact={isCompact} now={now} /></div>)}
          </div>
        ) : (
          <div style={{ padding: '10px 4px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>
            No episodes
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="alf-section" style={sectionGap(isCompact)} aria-label="This week's episodes">
      <style>{`
        .alf-week-item { transition: border-color .2s, background .2s; }
        .alf-week-item:hover, .alf-week-item:focus-visible { background: rgba(21,32,57,0.8) !important; border-color: ${C.primary}55 !important; }
        .alf-week-item:hover .alf-week-title, .alf-week-item:focus-visible .alf-week-title { color: ${C.text} !important; }
      `}</style>
      <SectionHeader title="This Week" rune="ᛃ" count={total} isCompact={isCompact} />
      {isCompact ? (
        <div role="list">
          <HorizontalScroll isCompact gap="8px" paddingTop="2px" paddingBottom="6px">
            {days.map(dayColumn)}
          </HorizontalScroll>
        </div>
      ) : (
        <div role="list" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, alignItems: 'start' }}>
          {days.map(dayColumn)}
        </div>
      )}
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
                    ? <img {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 120px' : '140px')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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

// Six-dot grip: "this can be dragged"
function GripIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.7" /><circle cx="15" cy="6" r="1.7" />
      <circle cx="9" cy="12" r="1.7" /><circle cx="15" cy="12" r="1.7" />
      <circle cx="9" cy="18" r="1.7" /><circle cx="15" cy="18" r="1.7" />
    </svg>
  )
}

function Top10Card({ entry, index, onEdit, onClear, onMove, onDragStart, dragStyle, dragActive, slotRef, canMove, isCompact }) {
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

  const moveBtn = pos => ({
    position: 'absolute', width: 44, height: 44, padding: 0, border: 'none', background: 'none',
    display: 'grid', placeItems: 'center', cursor: 'pointer', pointerEvents: 'auto',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
    ...pos,
  })
  const moveDisc = {
    width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center',
    background: C.veil, border: `1px solid ${C.borderGold}`, color: C.text,
    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
  }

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
      ref={el => { wrapperRef.current = el; slotRef?.(el) }}
      className="alf-top10"
      style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', paddingBottom: actionsGap, scrollSnapAlign: 'start', ...dragStyle }}
      onPointerDown={e => {
        pointerType.current = e.pointerType
        // With a mouse, the poster itself can be dragged to a new place
        if (!isEmpty && canMove && e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('button')) onDragStart(e, false)
      }}
      onPointerEnter={e => { if (e.pointerType === 'mouse' && !dragActive) { setHovered(true); setActions(true) } }}
      onPointerLeave={e => { if (e.pointerType === 'mouse' && !dragActive) { setHovered(false); setShowActions(false) } }}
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
            ? <img {...storedAnilistPosterProps(entry.coverImage, `${posterW}px`)} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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

      {/* Reorder controls over the poster: move up / down a place, and a
          grip to drag from (on phones the drag starts only here, so the
          rail still scrolls normally). The grip also takes arrow keys. */}
      {!isEmpty && canMove && (
        <div className="alf-top10-actions" style={{
          position: 'absolute', right: 0, bottom: actionsGap, width: posterW, height: posterH,
          display: showActions ? 'block' : 'none', zIndex: 9, pointerEvents: 'none',
          transform: hovered ? 'translateY(-10px)' : 'none',
          transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
        }}>
          {index > 0 && (
            <button
              type="button"
              data-t10={`${entry.anilistId}-up`}
              aria-label={`Move ${entry.title} up to number ${index}`}
              onClick={e => { e.stopPropagation(); onMove(-1, 'up') }}
              style={moveBtn({ left: 0, top: '50%', marginTop: -22 })}
            ><span style={moveDisc}><ChevronIcon dir={-1} /></span></button>
          )}
          {index < 9 && (
            <button
              type="button"
              data-t10={`${entry.anilistId}-down`}
              aria-label={`Move ${entry.title} down to number ${index + 2}`}
              onClick={e => { e.stopPropagation(); onMove(1, 'down') }}
              style={moveBtn({ right: 0, top: '50%', marginTop: -22 })}
            ><span style={moveDisc}><ChevronIcon dir={1} /></span></button>
          )}
          <button
            type="button"
            data-t10={`${entry.anilistId}-grip`}
            aria-label={`Reorder ${entry.title}, number ${index + 1} of 10. Drag, or use the arrow keys.`}
            onPointerDown={e => { e.stopPropagation(); pointerType.current = e.pointerType; onDragStart(e, true) }}
            onTouchStart={e => e.stopPropagation()}
            onContextMenu={e => e.preventDefault()}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')    { e.preventDefault(); e.stopPropagation(); onMove(-1, 'grip') }
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); onMove(1, 'grip') }
            }}
            style={moveBtn({ left: '50%', bottom: 4, marginLeft: -22, cursor: dragActive ? 'grabbing' : 'grab', touchAction: 'none' })}
          ><span style={{ ...moveDisc, color: C.gold }}><GripIcon size={16} /></span></button>
        </div>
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

const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

function Top10Section({ isCompact }) {
  const [entries,   setEntries]   = useState(EMPTY_ENTRIES)
  // 'loading' | 'ready' | 'error'. Slots can only be edited once the real
  // list is in: picking into placeholder slots would overwrite the Top 10.
  const [status,    setStatus]    = useState('loading')
  const [reloadKey, setReloadKey] = useState(0)
  const [modalSlot, setModalSlot] = useState(null)
  const [actionError, setActionError] = useState('')
  // Drag to reorder: { from, to, dx, w } while a poster is being dragged
  const [drag,       setDrag]       = useState(null)
  const [reordering, setReordering] = useState(false)
  const [liveMsg,    setLiveMsg]    = useState('')
  const slotEls    = useRef([])
  const dragRef    = useRef(null)
  const sectionRef = useRef(null)
  const entriesRef = useRef(entries)
  useEffect(() => { entriesRef.current = entries }, [entries])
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

  // A drag in progress is dropped if the section goes away
  useEffect(() => () => dragRef.current?.abort(), [])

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
    const before = entriesRef.current.find(e => e.position === pos)
    try {
      const res = await axios.delete(`${TOP10_SLOT}/${pos}`)
      applyResponse(res.data)
      if (before?.anilistId) {
        const { anilistId, title, coverImage, year, format } = before
        showUndo(`Removed “${title}” from your Top 10`, async () => {
          // Back into its own slot, or the first free one if that was filled since
          const list = entriesRef.current
          const own  = list.find(e => e.position === pos)
          const slot = own && !own.anilistId ? pos : list.find(e => !e.anilistId)?.position
          if (!slot) throw new Error('No free Top 10 slot')
          const r = await axios.put(`${TOP10_SLOT}/${slot}`, { anilistId, title, coverImage, year, format })
          applyResponse(r.data)
        })
      }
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

  // ── Reorder ──
  // Moves slot `from` to `to` at once, then saves; a failed save puts the
  // old order back and says so. `focusKey` (keyboard moves) names the
  // control that keeps focus on the moved poster.
  // (While a new order saves, further moves wait for it)
  const canMove = !!user && status === 'ready'
  const reorder = async (from, to, focusKey) => {
    if (from === to || to < 0 || to > 9 || !canMove || reordering) return
    const prev  = entriesRef.current
    const order = prev.map(e => e.position)
    const [moved] = order.splice(from, 1)
    order.splice(to, 0, moved)
    const byPos = new Map(prev.map(e => [e.position, e]))
    const next  = order.map((p, i) => ({ ...byPos.get(p), position: i + 1 }))
    const movedEntry = byPos.get(moved)
    entriesRef.current = next
    setEntries(next)
    setActionError('')
    setReordering(true)
    setLiveMsg(`${movedEntry?.title || 'Slot'} moved to number ${to + 1}`)
    if (focusKey) {
      requestAnimationFrame(() => {
        const root = sectionRef.current
        const el = root?.querySelector(`[data-t10="${movedEntry.anilistId}-${focusKey}"]`)
          || root?.querySelector(`[data-t10="${movedEntry.anilistId}-grip"]`)
        el?.focus({ preventScroll: true })
        el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      })
    }
    try {
      const res = await axios.put(`${TOP10_SLOT}/reorder`, { order })
      if (Array.isArray(res.data?.entries)) setEntries(normaliseEntries(res.data.entries))
    } catch (err) {
      console.error('Top10 reorder error:', err)
      entriesRef.current = prev
      setEntries(prev)
      setLiveMsg('')
      setActionError(err.response?.data?.message || 'Couldn’t save the new order, so it was put back. Try again.')
    } finally {
      setReordering(false)
    }
  }

  // Pointer drag (mouse from anywhere on the poster, touch from the grip).
  // `immediate` starts at once (the grip); otherwise only after the pointer
  // has moved a few pixels, so a plain click still opens the title.
  const startDrag = (index, e, immediate) => {
    if (!canMove || reordering || dragRef.current) return
    const el = slotEls.current[index]
    const scroller = el?.parentElement
    if (!scroller) return
    const sRect = scroller.getBoundingClientRect()
    const mids = slotEls.current.slice(0, 10).map(n => {
      const r = n.getBoundingClientRect()
      return r.left - sRect.left + scroller.scrollLeft + r.width / 2
    })
    const w = el.getBoundingClientRect().width + 6
    const d = { index, pointerId: e.pointerId, startX: e.clientX, x: e.clientX, startScroll: scroller.scrollLeft, started: false, to: index, raf: 0 }

    const compute = () => {
      const dx  = d.x - d.startX + (scroller.scrollLeft - d.startScroll)
      const mid = mids[index] + dx
      let to = index, best = Infinity
      mids.forEach((m, i) => { const dist = Math.abs(m - mid); if (dist < best) { best = dist; to = i } })
      d.to = to
      setDrag({ from: index, to, dx, w })
    }
    // Near either end of the rail, it scrolls along
    const tick = () => {
      const r = scroller.getBoundingClientRect()
      const edge = 56
      let v = 0
      if (d.x < r.left + edge) v = -Math.ceil((r.left + edge - d.x) / 5)
      else if (d.x > r.right - edge) v = Math.ceil((d.x - (r.right - edge)) / 5)
      if (v) { scroller.scrollLeft += v; compute() }
      d.raf = requestAnimationFrame(tick)
    }
    const begin = () => { d.started = true; compute(); d.raf = requestAnimationFrame(tick) }

    const move = ev => {
      if (ev.pointerId !== d.pointerId) return
      d.x = ev.clientX
      if (!d.started) {
        if (Math.abs(d.x - d.startX) < 6) return
        begin()
      }
      if (ev.cancelable) ev.preventDefault()
      compute()
    }
    const finish = (cancelled) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', onKey, true)
      cancelAnimationFrame(d.raf)
      dragRef.current = null
      setDrag(null)
      if (!d.started) return
      // The click that ends a drag doesn't open the title
      const swallow = c => { c.preventDefault(); c.stopPropagation() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 250)
      if (!cancelled) reorder(index, d.to)
    }
    const up     = ev => { if (ev.pointerId === d.pointerId) finish(false) }
    const cancel = ev => { if (ev.pointerId === d.pointerId) finish(true) }
    const onKey  = ev => { if (ev.key === 'Escape' && d.started) { ev.preventDefault(); ev.stopPropagation(); finish(true) } }

    d.abort = () => finish(true)
    dragRef.current = d
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', onKey, true)
    if (immediate) begin()
  }

  // Where each poster sits while one is dragged: the dragged one follows
  // the pointer, the ones it passes step aside
  const dragStyleFor = (i) => {
    if (!drag) return undefined
    const { from, to, dx, w } = drag
    if (i === from) {
      return { transform: `translateX(${dx}px)`, zIndex: 30, transition: 'none', filter: `drop-shadow(0 18px 30px rgba(0,0,0,0.6)) drop-shadow(0 0 18px ${C.gold}33)` }
    }
    let shift = 0
    if (from < to && i > from && i <= to) shift = -w
    if (from > to && i >= to && i < from) shift = w
    return { transform: shift ? `translateX(${shift}px)` : 'none', transition: 'transform .25s cubic-bezier(.16,1,.3,1)' }
  }

  const hint = user && status === 'ready' && entries.some(e => e.anilistId)
    ? (isCompact ? 'Tap ⋯, then drag the grip to reorder' : 'Drag a poster to reorder')
    : null

  return (
    <section ref={sectionRef} className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader
        title="Top 10 Anime" rune="ᛏ" isCompact={isCompact}
        right={hint && (
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textDim }}>{hint}</span>
        )}
      />
      <div aria-live="polite" style={visuallyHidden}>{liveMsg}</div>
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
              // Keyed by title, so a moved poster keeps its open menu and focus
              key={entry.anilistId ? `t${entry.anilistId}` : `e${entry.position}`}
              entry={entry} index={i} isCompact={isCompact}
              onEdit={() => openEdit(entry.position)}
              onClear={() => clearSlot(entry.position)}
              onMove={(dir, focusKey) => reorder(i, i + dir, focusKey)}
              onDragStart={(e, immediate) => startDrag(i, e, immediate)}
              dragStyle={dragStyleFor(i)}
              dragActive={!!drag}
              canMove={canMove}
              slotRef={el => { slotEls.current[i] = el }}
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

// ── 4b. BECAUSE YOU LIKED… ────────────────────────────────────────────────────
// Recommendations from AniList for your three best-rated titles (7 or
// higher), one request, minus anything already in your list.
const REC_COUNT = 12

function useRecommendations(anime, enabled) {
  const seeds = useMemo(() => (
    anime
      .filter(a => a.anilistId && Number(a.rating) >= 7)
      .sort((a, b) => Number(b.rating) - Number(a.rating) || lastTouched(b) - lastTouched(a))
      .slice(0, 3)
  ), [anime])
  const key = enabled ? seeds.map(a => Number(a.anilistId)).join(',') : ''
  const [state, setState] = useState({ key: '', groups: null, error: false })
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    fetchRecommendations(key.split(',').map(Number))
      .then(groups => { if (!cancelled) setState({ key, groups, error: false }) })
      .catch(() => { if (!cancelled) setState({ key, groups: null, error: true }) })
    return () => { cancelled = true }
  }, [key, retryKey])

  const current = state.key === key
  return {
    seeds,
    groups: current ? state.groups : null,
    loading: !!key && !current,
    error: current && state.error,
    retry: () => { setState({ key: '', groups: null, error: false }); setRetryKey(k => k + 1) },
  }
}

function RecommendationsSection({ anime, enabled, isCompact }) {
  const recs = useRecommendations(anime, enabled)
  const { byAnilistId } = useAnimeList()

  // Taken in turn from each liked title, so all three get a say
  const items = useMemo(() => {
    if (!recs.groups) return []
    const titleOf = new Map(recs.seeds.map(a => [Number(a.anilistId), a.title]))
    const seen = new Set(recs.seeds.map(a => Number(a.anilistId)))
    const queues = recs.groups.map(g => g.items.filter(m => getCardCover(m)).map(m => ({ media: m, because: titleOf.get(g.seedId) })))
    const out = []
    for (let round = 0; out.length < REC_COUNT && queues.some(q => q.length); round++) {
      for (const q of queues) {
        while (q.length) {
          const next = q.shift()
          if (seen.has(next.media.id) || byAnilistId.has(next.media.id)) continue
          seen.add(next.media.id)
          out.push(next)
          break
        }
        if (out.length >= REC_COUNT) break
      }
    }
    return out
  }, [recs.groups, recs.seeds, byAnilistId])

  if (!enabled || !recs.seeds.length) return null
  if (recs.loading || recs.error) {
    return <RailFallback title="Because You Liked…" rune="ᚷ" rails={{ error: recs.error, retry: recs.retry }} isCompact={isCompact} />
  }
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Because You Liked…" rune="ᚷ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(({ media, because }) => (
          <AnimeCard key={media.id} item={media} isCompact={isCompact} note={because ? `Because you liked ${because}` : null} />
        ))}
      </HorizontalScroll>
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
          ? <img {...storedAnilistPosterProps(anime.coverImage, isCompact ? '36px' : '44px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
        <div style={{ fontSize: 11, color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {anime.format && <span style={{ color: C.primary, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{anime.format}</span>}
          {anime.year && <span>{anime.year}</span>}
          {!isCompact && anime.genres?.[0] && <span>{anime.genres[0]}</span>}
          {anime.pendingSync
            ? <SyncMarker entry={anime} compact={isCompact} />
            : <RelativeDate at={anime.createdAt} prefix="" style={{ color: C.textDim, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }} />}
        </div>
      </div>

      {anime.rating > 0 && (
        <div title={ratingLabel(anime.rating)} style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: ratingColor(anime.rating),
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${ratingColor(anime.rating)}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          {anime.rating}
          <span style={{ fontSize: 9, color: C.textDim, fontWeight: 400 }}>/10</span>
          <span style={visuallyHidden}>, {ratingLabel(anime.rating)}</span>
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

// The airing schedule for titles you're watching or plan to watch, in one
// AniList request. A new set of titles keeps showing the last schedule
// until its own arrives.
function useAiring(anime, enabled) {
  const key = useMemo(() => (
    enabled
      ? [...new Set(anime
          .filter(a => (a.status === 'Watching' || a.status === 'Plan to Watch') && a.anilistId)
          .map(a => Number(a.anilistId)))].sort((a, b) => a - b).join(',')
      : ''
  ), [anime, enabled])
  const [state, setState] = useState({ key: '', map: null, error: false })
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    fetchAiring(key.split(',').map(Number))
      .then(map => { if (!cancelled) setState({ key, map, error: false }) })
      .catch(() => { if (!cancelled) setState(st => ({ key, map: st.map, error: true })) })
    return () => { cancelled = true }
  }, [key, retryKey])

  return {
    map: key ? state.map : null,
    error: !!key && state.key === key && state.error,
    retry: () => setRetryKey(k => k + 1),
  }
}

// The time, refreshed every minute ("in 3h" counts down)
function useNow(every = 60 * 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Alfheim')
  // The realm's shared copy of your list (quick changes anywhere show here)
  const list  = useAnimeList({ fresh: true })
  const rails = useDashboardRails()
  // The spotlight and Coming soon: one more AniList request, shared
  const extras = useDashboardExtras()
  const now   = useNow()

  const anime   = list.entries
  const loading = list.status === 'loading'
  const error   = list.status === 'error'
  const ready   = list.status === 'ready'
  const airing  = useAiring(anime, ready)

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      <DashboardSpotlight extras={extras} />
      <RealmLinks isCompact={isCompact} />
      {list.signedIn && <ShortcutsRow isCompact={isCompact} />}
      {/* A failed list load must not read as an empty list (all zeros) */}
      {error ? (
        <ErrorNotice
          message="Could not load your list, so your stats can’t be counted."
          onRetry={list.reload}
          compact={isCompact}
          style={{ marginBottom: isCompact ? 40 : 60 }}
        />
      ) : (
        <StatsRow anime={anime} isCompact={isCompact} loading={loading} />
      )}
      <TrendingSection rails={rails} isCompact={isCompact} />
      {!loading && !error && <CurrentlyWatchingSection anime={anime} isCompact={isCompact} airingMap={airing.map} now={now} signedIn={ready} />}
      {ready && <ThisWeekSection anime={anime} airing={airing} isCompact={isCompact} now={now} />}
      <Top10Section isCompact={isCompact} />
      <RecommendationsSection anime={anime} enabled={ready} isCompact={isCompact} />
      <RecentlyReleasedSection rails={rails} isCompact={isCompact} />
      <ComingSoonSection extras={extras} isCompact={isCompact} />
      <ExploreSection rails={rails} isCompact={isCompact} />
      {!loading && !error && <RecentlyAddedSection anime={anime} isCompact={isCompact} />}
    </div>
  )
}
