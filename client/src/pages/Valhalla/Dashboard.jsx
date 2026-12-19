import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import axios from 'axios'
import Counter from '../../components/Counter'
import { useAuth } from '../../context/AuthContext'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  fetchMangaDashboard,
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
import { clickable, useDialog } from './a11y'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { infoPath, cardCover, apiPosterProps, pagePath } from './links'
import { RelTime, EmptyHint, PendingSyncMark } from './ui'
import { myScoreColor, myScoreHint } from './uiShared'
import CoverImg from './CoverImg'
import { readAdultPref } from './adultPref'
import { anilistFetch } from '../../utils/anilistClient'
import { withCache, Uncached } from '../../utils/apiCache'
import { useMangaList } from './listCache'
import { InListChip, BehindChip, QuickMenu } from './quickActions'
import { useListEntry } from './listIndex'
import { useLatestChapters, behindOf } from './chaptersBehind'
import { announce } from './realmToast'
import { HeroBanner, ComingSoon } from './DashboardExtras'
import { useDashExtras } from './useDashExtras'
import { useExplorePicks } from '../../hooks/useExplorePicks'
import { EXPLORE_COUNT, franchiseKeys, scoreWeight } from '../../utils/explorePick'

const TOP10 = '/api/mangatop10'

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
            textTransform: 'uppercase', whiteSpace: isCompact ? 'normal' : 'nowrap', minWidth: 0,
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

// How far each rail was scrolled, for this tab, so Back from an Info page
// lands on the same posters.
const railKey = name => `val:rail:${name}`
function readRailScroll(name) {
  if (!name) return 0
  try { return Number(window.sessionStorage.getItem(railKey(name))) || 0 } catch { return 0 }
}
function writeRailScroll(name, left) {
  if (!name) return
  try { window.sessionStorage.setItem(railKey(name), String(Math.round(left))) } catch { /* storage blocked */ }
}

// ── Horizontal scroll container with arrow buttons ────────────────────────────
// `memoryKey` names the rail for the scroll memory above; the saved spot is
// restored as soon as the rail's items are wide enough to reach it.
function HorizontalScroll({
  children, isCompact, memoryKey,
  scrollAmount = 540, gap = '16px', paddingTop = '14px', paddingBottom = '14px',
}) {
  const ref = useRef(null)
  const pending = useRef(null)
  const [canLeft,  setCanLeft]  = useState(false)
  const [canRight, setCanRight] = useState(false)

  const check = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (pending.current === null) pending.current = readRailScroll(memoryKey)
    const want = pending.current
    if (want > 0 && el.scrollWidth - el.clientWidth >= want) {
      el.scrollLeft = want
      pending.current = 0
    }
    setCanLeft(el.scrollLeft > 8)
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8)
  }, [memoryKey])

  // A scroll by the reader replaces any spot still waiting to be restored
  const onScroll = () => {
    const el = ref.current
    if (!el) return
    if (pending.current && Math.abs(el.scrollLeft - pending.current) > 2) pending.current = 0
    if (!pending.current) writeRailScroll(memoryKey, el.scrollLeft)
    check()
  }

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
        ref={ref} onScroll={onScroll} className="hide-scroll"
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
// The link and the ⋯ quick menu are siblings inside one wrapper, so the
// menu never opens the Info page. Titles already in the list wear their
// status chip. `because` adds a "because you liked …" line.
function MangaCard({ item, isCompact, because }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type   = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const cover  = cardCover(item)
  const year   = getYear(item)
  const score  = formatScore(item.averageScore)
  const title  = getTitle(item)
  const hasScore = score && parseFloat(score) > 0

  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full
  const lift = hovered ? 'translateY(-8px)' : 'none'

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start' }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        style={{
          display: 'block', color: 'inherit', textDecoration: 'none',
          width: w, cursor: 'pointer', borderRadius: RADIUS,
          transform: lift,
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
            ? <img {...apiPosterProps(item, `${w}px`)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: hovered ? 'scale(1.06)' : 'none', transition: 'transform .6s cubic-bezier(.16,1,.3,1)' }} />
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
          {because && (
            <div style={{
              marginTop: 5, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 12 : 13,
              color: C.textDim, lineHeight: 1.3,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              overflowWrap: 'anywhere',
            }}>
              because you liked <span style={{ color: C.gold }}>{because}</span>
            </div>
          )}
        </div>
      </Link>
      <QuickMenu
        entry={entry} media={item} title={title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: 'transform .45s cubic-bezier(.16,1,.3,1)' }}
      />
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
  // Rolls from the number shown last time this visit, not from 0
  const memoryKey = `val-stat-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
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
            value={numericValue} places={places} memoryKey={memoryKey} fontSize={isCompact ? 24 : 36} padding={4} gap={1}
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

function StatsRow({ manga, loading, isCompact }) {
  const rated = manga.filter(m => m.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, m) => s + m.rating, 0) / rated.length).toFixed(1)
    : '—'
  // While the list loads, show dashes rather than zeros, so the counters
  // don't roll down to 0 and back up again
  const count = status => (loading ? '—' : manga.filter(m => m.status === status).length)

  return (
    <div className="val-section" style={{ display: 'grid', gridTemplateColumns: isCompact ? 'repeat(3, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 40 : 60 }}>
      <StatCard label="Total"        value={loading ? '—' : manga.length}                                         color={C.primary}                    rune="ᚨ" isCompact={isCompact} />
      <StatCard label="Reading"      value={count('Reading')}      color={STATUS_COLOR.Reading}         rune="ᚹ" isCompact={isCompact} />
      <StatCard label="Completed"    value={count('Completed')}    color={STATUS_COLOR.Completed}       rune="ᚲ" isCompact={isCompact} />
      <StatCard label="Plan to Read" value={count('Plan to Read')} color={STATUS_COLOR['Plan to Read']} rune="ᛈ" isCompact={isCompact} />
      <StatCard label="On Hold"      value={count('On Hold')}      color={STATUS_COLOR['On Hold']}      rune="ᚺ" isCompact={isCompact} />
      <StatCard label="Dropped"      value={count('Dropped')}      color={STATUS_COLOR.Dropped}         rune="ᛞ" isCompact={isCompact} />
      <StatCard label="Avg Rating"   value={loading ? '—' : avgRating}                                             color={C.gold}                       rune="★" isCompact={isCompact} wide={isCompact} />
    </div>
  )
}

const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

// Trending, Recently Released and Explore all come from one AniList request
// (fetchMangaDashboard). Loaded once here and shared, so one Retry reloads
// every rail that failed.
function useDashboardData() {
  const [state, setState] = useState({ data: null, loading: true, error: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchMangaDashboard()
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ data, loading: false, error: !data }) })
    return () => { cancelled = true }
  }, [attempt])

  const retry = useCallback(() => {
    setState(s => ({ ...s, loading: true, error: false }))
    setAttempt(a => a + 1)
  }, [])

  return { ...state, retry }
}

function RailSkeleton({ isCompact, count }) {
  return (
    <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
      {Array.from({ length: count ?? (isCompact ? 4 : 7) }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
    </div>
  )
}

// Shown in place of a rail whose AniList data failed, so the rail doesn't
// silently vanish.
function RailError({ onRetry }) {
  return <ErrorNotice compact message="Couldn't load this rail from AniList." onRetry={onRetry} />
}

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
// Manhwa + manhua only (the header says so). Comes from the Dashboard's
// single AniList request (fetchMangaDashboard), which filters by country on
// AniList's side.
function TrendingSection({ dash, isCompact }) {
  const items = (dash.data?.trending || []).slice(0, TRENDING_COUNT)

  // The busy note sits on the first rail; all three share one request
  if (dash.loading || dash.error) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Manhwa & Manhua" rune="ᚦ" isCompact={isCompact} />
      {dash.error ? <RailError onRetry={dash.retry} /> : (
        <>
          <AniListBusyNote style={{ marginBottom: 12 }} />
          <RailSkeleton isCompact={isCompact} />
        </>
      )}
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Manhwa & Manhua" rune="ᚦ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll memoryKey="trending" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 3. CURRENTLY READING ──────────────────────────────────────────────────────
function ReadingCard({ manga, isCompact, behind }) {
  const [hovered, setHovered] = useState(false)
  const type     = manga.type || 'Manga'
  const tColor   = TYPE_COLOR[type] || C.primary
  // Ongoing titles often have no known total: still show the chapter
  // reached, just without a bar.
  const chCur    = manga.chapters?.current || 0
  const chTotal  = manga.chapters?.total > 0 ? manga.chapters.total : null
  const progress = chTotal ? (chCur / chTotal) * 100 : null
  const canNav = !!manga.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  const lift = hovered ? 'translateY(-8px)' : 'none'
  const behindLabel = behind == null ? '' : behind === 0 ? ', caught up' : `, ${behind} chapters behind`

  // A real link when the entry has an AniList page; a plain card otherwise.
  // The ⋯ status menu sits beside it in the wrapper, never inside.
  const Shell = canNav ? Link : 'div'
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start' }}
    >
      <Shell
        {...(canNav ? { to: infoPath(manga.anilistId), className: 'val-card', 'aria-label': manga.title + behindLabel } : {})}
        style={{
          display: 'block', color: 'inherit', textDecoration: 'none',
          width: w, borderRadius: RADIUS,
          cursor: canNav ? 'pointer' : 'default',
          transform: lift,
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
            ? <CoverImg src={manga.coverImage} sizes={`${w}px`} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : placeholder(isCompact ? 26 : 34)
          }
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 30%, transparent 55%, rgba(12,8,6,0.85))' }} />
          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
          {(chTotal || chCur > 0) && (
            <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
              <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>CH</span>
              <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
                {chCur}{chTotal && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {chTotal}</span>}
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
        {behind != null && <BehindChip behind={behind} small style={{ marginTop: 6 }} />}
      </Shell>
      <QuickMenu
        entry={manga} title={manga.title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: 'transform .45s cubic-bezier(.16,1,.3,1)' }}
      />
    </div>
  )
}

function CurrentlyReadingSection({ manga, isCompact, signedIn }) {
  // Most recently updated first (falls back to when it was added)
  const touched = m => new Date(m.updatedAt || m.createdAt || 0).getTime() || 0
  const reading = manga
    .filter(m => m.status === 'Reading')
    .sort((a, b) => touched(b) - touched(a))
  // Latest released chapters (MangaUpdates / AniList), cached for hours
  const latest = useLatestChapters(reading)
  if (!reading.length) {
    // Signed in with nothing on the go: a nudge towards Browse
    if (!signedIn) return null
    return (
      <section className="val-section" style={sectionGap(isCompact)}>
        <SectionHeader title="Currently Reading" rune="ᚹ" isCompact={isCompact} />
        <EmptyHint
          compact
          message="Start a new saga"
          sub="Nothing marked as Reading yet — find your next one."
          action={{ label: 'Browse', to: pagePath('Browse') }}
          style={{ padding: isCompact ? '20px 12px' : '24px 16px', borderRadius: 16, background: 'rgba(26,18,14,0.35)', border: '1px solid rgba(255,255,255,0.05)' }}
        />
      </section>
    )
  }
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Reading" rune="ᚹ" count={reading.length} isCompact={isCompact} />
      <HorizontalScroll memoryKey="reading" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {reading.map(m => <ReadingCard key={m._id} manga={m} isCompact={isCompact} behind={behindOf(m, latest)} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 4. TOP 10 ─────────────────────────────────────────────────────────────────
function Top10SearchModal({ position, existingIds, onClose, onSaved, isCompact }) {
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [failed,  setFailed]  = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [focused, setFocused] = useState(false)
  const inputRef  = useRef(null)
  const dialogRef = useRef(null)
  const requestId = useRef(0)

  const runSearch = useCallback(async (q) => {
    const id = ++requestId.current
    if (!q.trim()) { setResults([]); setFailed(false); setLoading(false); return }
    setLoading(true)
    try {
      const res = await searchManga(q, { includeAdult: readAdultPref() })
      if (id !== requestId.current) return
      // null: AniList unreachable, which is not the same as "no results"
      setResults((res || []).slice(0, 12))
      setFailed(res == null)
    } catch {
      if (id !== requestId.current) return
      setResults([])
      setFailed(true)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  // Debounced search-as-you-type; Enter / the button still trigger instantly.
  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 350)
    return () => clearTimeout(t)
  }, [query, runSearch])

  // Focus goes to the search field, Escape closes, the page behind doesn't
  // scroll, and focus returns to the slot that opened the picker.
  useDialog(dialogRef, onClose, () => inputRef.current)

  const select = async (item) => {
    if (saving || existingIds.includes(item.id)) return
    setSaving(true); setError('')
    try {
      const entry = {
        position,
        anilistId:  item.id,
        title:      getTitle(item),
        coverImage: getCover(item),
        year:       getYear(item),
        type:       detectMangaType(item),
        format:     detectMangaFormat(item),
      }
      const res = await axios.put(`${TOP10}/${position}`, entry)
      onSaved(res?.data, entry)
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
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Choose manga for Top 10 slot ${position}`} style={{
        outline: 'none',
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
            style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.08)`, color: C.textMuted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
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
                width: '100%', height: 44, padding: `0 ${isCompact ? 46 : 36}px 0 40px`, borderRadius: 999,
                background: C.input,
                border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                color: C.text, fontSize: isCompact ? 16 : 14, fontFamily: 'inherit',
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
              color: C.bg, background: `linear-gradient(135deg, ${C.primary}, #E8803C)`,
              border: 'none', borderRadius: 999, padding: '0 20px', minHeight: 44,
              cursor: loading || saving ? 'wait' : 'pointer', opacity: loading || saving ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >{loading ? 'Seeking…' : saving ? 'Saving…' : 'Search'}</button>
        </div>

        {error && <div role="alert" style={{ padding: '0 24px 12px', color: C.red, fontSize: 13 }}>{error}</div>}

        {loading && <div style={{ padding: `0 ${isCompact ? 18 : 24}px 12px` }}><AniListBusyNote /></div>}

        {!loading && failed && query.trim() && (
          <div style={{ padding: `0 ${isCompact ? 18 : 24}px 20px` }}>
            <ErrorNotice compact message="The search couldn't reach AniList." onRetry={() => runSearch(query)} />
          </div>
        )}

        {!loading && !failed && query.trim() && results.length === 0 && (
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
                {...clickable(() => select(item), !dup, 'button')}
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
                  {cardCover(item)
                    ? <img {...apiPosterProps(item, isCompact ? '30vw' : '120px')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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

function MoreIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" />
    </svg>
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

// Edit / Clear while a new Top 10 order saves
const BUSY_BTN = { opacity: 0.5, cursor: 'wait' }

// The same card, with the same controls in the same places, as Alfheim's
// Top 10: ⋯ at the top right; on hover (or after ⋯ / a long press) move
// left and right arrows over the poster, the drag grip at the poster's
// bottom centre, and Edit / Clear under it. A mouse can drag the poster
// itself; on touch screens only the grip starts a drag, so the rail still
// scrolls. The grip also takes the arrow keys.
function Top10Card({ entry, index, onEdit, onClear, onMove, onDragStart, dragStyle, dragActive, slotRef, canMove, busy, isCompact }) {
  const [hovered,     setHovered]     = useState(false)
  const [showActions, setActions]     = useState(false)
  const [confirming,  setConfirming]  = useState(false)
  const menuBtnRef = useRef(null)
  // Closing the actions also backs out of a half-done Clear
  const setShowActions = open => { setActions(open); if (!open) setConfirming(false) }
  const isEmpty   = !entry.anilistId
  const tColor    = entry.type ? (TYPE_COLOR[entry.type] || C.primary) : C.textDim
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

  // Long press (touch) reveals the action buttons without opening the title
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
    color: solid ? C.bg : color, background: solid ? color : 'rgba(16,11,8,0.96)',
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 14px', minHeight: isCompact ? 44 : 30, cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })

  const posterStyle = {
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
      className="val-top10"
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
          WebkitTextStroke: `2.5px ${isEmpty ? rankColor + '26' : rankColor + (hovered ? 'ee' : '88')}`,
          textShadow: hovered && !isEmpty ? `0 0 26px ${rankColor}55` : 'none',
          userSelect: 'none', transition: 'all .35s ease', letterSpacing: '-0.06em',
        }}>{index + 1}</div>
      </div>

      {isEmpty ? (
        <div
          {...clickable(onEdit, true, 'button')}
          aria-label={`Add manga to Top 10 slot ${index + 1}`}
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
          to={infoPath(entry.anilistId)}
          className="val-card"
          onClick={handlePosterClick}
          draggable={false}
          aria-label={`${index + 1}. ${entry.title}`}
          style={{ display: 'block', color: 'inherit', textDecoration: 'none', ...posterStyle }}
        >
          {entry.coverImage
            ? <CoverImg src={entry.coverImage} sizes={`${posterW}px`} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
            <MoreIcon size={15} />
          </span>
        </button>
      )}

      {/* Reorder controls over the poster: move left / right a place, and a
          grip to drag from (on phones the drag starts only here, so the
          rail still scrolls normally). The grip also takes arrow keys. */}
      {!isEmpty && canMove && (
        <div className="val-top10-actions" style={{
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
        <div className="val-top10-actions" style={{
          position: 'absolute', bottom: 0, left: '50%',
          transform: 'translateX(-50%)', display: showActions ? 'flex' : 'none', gap: 6, zIndex: 10, whiteSpace: 'nowrap',
        }}>
          {/* Off while a new order saves, so they can't act on a slot mid-move */}
          <button type="button" disabled={busy} onClick={e => { e.stopPropagation(); editFromMenu() }} style={{ ...actionBtn(C.primary), ...(busy && BUSY_BTN) }}>Edit</button>
          <button
            type="button"
            disabled={busy}
            onClick={e => { e.stopPropagation(); clearFromMenu() }}
            aria-label={confirming ? `Confirm: clear slot ${index + 1}` : `Clear slot ${index + 1}`}
            style={{ ...actionBtn(C.red, confirming), ...(busy && BUSY_BTN) }}
          >{confirming ? 'Confirm' : 'Clear'}</button>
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

function Top10Section({ isCompact }) {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Sign-in comes back here afterwards (ProfilePage reads state.from)
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  // status: 'loading' | 'ready' | 'error'. Slots can only be edited once
  // the real list has loaded, so a failed load can't be overwritten.
  const [state,     setState]     = useState({ status: 'loading', entries: EMPTY_ENTRIES() })
  const [attempt,   setAttempt]   = useState(0)
  const [modalSlot, setModalSlot] = useState(null)
  const [actionErr, setActionErr] = useState('')
  // Drag to reorder: { from, to, dx, w } while a poster is being dragged
  const [drag,       setDrag]       = useState(null)
  const [reordering, setReordering] = useState(false)
  const [liveMsg,    setLiveMsg]    = useState('')
  const slotEls    = useRef([])
  const dragRef    = useRef(null)
  const sectionRef = useRef(null)
  const entriesRef = useRef(state.entries)
  useEffect(() => { entriesRef.current = state.entries }, [state.entries])

  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    // Signed out: nothing to fetch (it would be a guaranteed 401); the empty
    // slots send the reader to sign in.
    const req = user ? axios.get(`${TOP10}/list`).then(res => res.data.entries) : Promise.resolve([])
    req
      .then(entries => { if (!cancelled) setState({ status: 'ready', entries: normaliseEntries(entries) }) })
      .catch(err => {
        console.error('Top10 load error:', err)
        if (!cancelled) setState(s => ({ ...s, status: 'error' }))
      })
    return () => { cancelled = true }
  }, [user, authLoading, attempt])

  // A drag in progress is dropped if the section goes away
  useEffect(() => () => dragRef.current?.abort(), [])

  const reload = useCallback(() => setAttempt(a => a + 1), [])
  const retry = () => { setState(s => ({ ...s, status: 'loading' })); setActionErr(''); reload() }

  // A saved pick updates the rail from the server's reply (or, if the reply
  // has no list, from the pick itself) instead of reloading all ten slots.
  const handleSaved = useCallback((data, entry) => {
    if (Array.isArray(data?.entries)) {
      setState({ status: 'ready', entries: normaliseEntries(data.entries) })
      return
    }
    const saved = data?.position === entry.position && data?.anilistId ? data : entry
    setState(s => ({
      status: 'ready',
      entries: s.entries.map(e => (e.position === entry.position ? { ...EMPTY_SLOT(e.position - 1), ...saved } : e)),
    }))
  }, [])

  // The toast's Undo puts the same pick back (in the same slot if still free)
  const clearSlot = async (pos) => {
    if (!user) { signIn(); return }
    if (state.status !== 'ready' || reordering) return
    setActionErr('')
    const old = entriesRef.current.find(e => e.position === pos)
    try {
      const res = await axios.delete(`${TOP10}/${pos}`)
      if (res.data?.entries) setState({ status: 'ready', entries: normaliseEntries(res.data.entries) })
      else reload()
      if (old?.anilistId) {
        announce(`Removed “${old.title}” from your Top 10`, async () => {
          // Back into its own slot, or the first free one if that was filled since
          const list = entriesRef.current
          const own  = list.find(e => e.position === pos)
          const slot = own && !own.anilistId ? pos : list.find(e => !e.anilistId)?.position
          if (!slot) throw new Error('No free Top 10 slot')
          const pick = {
            position: slot, anilistId: old.anilistId, title: old.title, coverImage: old.coverImage,
            year: old.year, type: old.type, format: old.format,
          }
          const r = await axios.put(`${TOP10}/${slot}`, pick)
          handleSaved(r?.data, pick)
        })
      }
    } catch (err) {
      console.error('Top10 clear error:', err)
      setActionErr(err.response?.data?.message || `Couldn't clear slot ${pos}. Try again.`)
    }
  }

  const openEdit = (pos) => {
    if (!user) { signIn(); return }
    if (state.status !== 'ready' || reordering) return
    setActionErr('')
    setModalSlot(pos)
  }

  const closeModal = useCallback(() => setModalSlot(null), [])

  // anilistIds already occupying a different slot — used to block duplicates
  // in the search modal.
  const existingIdsForSlot = (pos) =>
    state.entries.filter(e => e.position !== pos && e.anilistId).map(e => e.anilistId)

  // ── Reorder ── (the same as Alfheim's Top 10)
  // Moves slot `from` to `to` at once, then saves; a failed save puts the
  // old order back and says so. `focusKey` (keyboard moves) names the
  // control that keeps focus on the moved poster. While a new order saves,
  // further moves wait for it.
  const canMove = !!user && state.status === 'ready'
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
    setState({ status: 'ready', entries: next })
    setActionErr('')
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
      const res = await axios.put(`${TOP10}/reorder`, { order })
      if (Array.isArray(res.data?.entries)) setState({ status: 'ready', entries: normaliseEntries(res.data.entries) })
    } catch (err) {
      console.error('Top10 reorder error:', err)
      entriesRef.current = prev
      setState({ status: 'ready', entries: prev })
      setLiveMsg('')
      setActionErr(err.response?.data?.message || "Couldn't save the new order, so it was put back. Try again.")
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

  const hint = user && state.status === 'ready' && state.entries.some(e => e.anilistId)
    ? (isCompact ? 'Tap ⋯, then drag the grip to reorder' : 'Drag a poster to reorder')
    : null

  return (
    <section ref={sectionRef} className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader
        title="Top 10 Manga" rune="ᛏ" isCompact={isCompact}
        right={hint && (
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textDim }}>{hint}</span>
        )}
      />
      <div aria-live="polite" className="val-sr">{liveMsg}</div>
      {actionErr && state.status === 'ready' && (
        <div role="alert" style={{ marginBottom: 6, color: C.red, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true" style={{ fontFamily: FONT.display }}>ᚾ</span>{actionErr}
        </div>
      )}
      {state.status === 'loading' ? (
        <Top10Skeleton isCompact={isCompact} />
      ) : state.status === 'error' ? (
        <ErrorNotice compact={isCompact} message="Couldn't load your Top 10." onRetry={retry} />
      ) : (
        <HorizontalScroll memoryKey="top10"
          isCompact={isCompact}
          scrollAmount={isCompact ? 380 : 480}
          gap="6px" paddingTop="18px" paddingBottom="6px"
        >
          {state.entries.map((entry, i) => (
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
              busy={reordering}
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
          onSaved={handleSaved}
        />
      )}
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
// Manhwa only (headed "New Manhwa"), newest start dates first; titles that
// haven't started yet are excluded on AniList's side. Shares the Dashboard's
// single request.
function RecentlyReleasedSection({ dash, isCompact }) {
  const items = (dash.data?.recent || []).slice(0, RELEASED_COUNT)

  if (dash.loading || dash.error) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="New Manhwa" rune="ᚾ" isCompact={isCompact} />
      {dash.error ? <RailError onRetry={dash.retry} /> : <RailSkeleton isCompact={isCompact} />}
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="New Manhwa" rune="ᚾ" count={items.length} isCompact={isCompact} />
      <HorizontalScroll memoryKey="new-manhwa" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Eight titles drawn from the bundle's broad Explore pool (see
// utils/explorePick): no duplicates or adult titles, one per franchise,
// nothing already in your list (or a sequel of it), and no repeats on
// "Cast the Runes" until the whole pool has been shown. The draw is kept
// for the tab, so coming back to the Dashboard shows the same eight.
const exploreKeys   = m => franchiseKeys(m.title?.english, m.title?.romaji)
const exploreWeight = m => scoreWeight(m.averageScore)

function ExploreSection({ dash, manga, listReady, isCompact }) {
  const exclude   = useMemo(() => new Set(manga.map(e => Number(e.anilistId)).filter(Boolean)), [manga])
  const avoidKeys = useMemo(() => new Set(manga.flatMap(e => franchiseKeys(e.title))), [manga])
  const explore = useExplorePicks({
    pool: dash.data?.explore || null,
    // Waits for your list, so the first draw already leaves it out
    ready: listReady,
    memoryKey: 'val:explore',
    exclude,
    avoidKeys,
    keysOf: exploreKeys,
    weightOf: exploreWeight,
  })
  const loading = dash.loading || (!!dash.data && !explore.ready)
  const [spinning, setSpinning] = useState(false)
  const spinTimer = useRef(null)
  useEffect(() => () => clearTimeout(spinTimer.current), [])

  const refresh = () => {
    if (!explore.items.length) return
    setSpinning(true)
    explore.refresh()
    clearTimeout(spinTimer.current)
    spinTimer.current = setTimeout(() => setSpinning(false), 450)
  }

  const RefreshButton = (
    <button
      onClick={refresh}
      disabled={loading || !explore.items.length}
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

  if (dash.error) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="Explore" rune="ᚱ" isCompact={isCompact} />
      <RailError onRetry={dash.retry} />
    </section>
  )
  if (!loading && !explore.items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Explore" rune="ᚱ" right={RefreshButton} isCompact={isCompact} />
      <div style={{ opacity: spinning ? 0.4 : 1, transition: 'opacity .2s' }}>
        <HorizontalScroll memoryKey="explore" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {loading
            ? Array.from({ length: EXPLORE_COUNT }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)
            : explore.items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)
          }
        </HorizontalScroll>
      </div>
    </section>
  )
}

// ── 6b. BECAUSE YOU LIKED ─────────────────────────────────────────────────────
// AniList's best-rated recommendations for the reader's three highest-rated
// titles (7 or more), in one request, minus anything already in the list.
// Kept for the tab for an hour (never in localStorage: it reveals the list).
const RECS_TTL   = 60 * 60 * 1000
const RECS_SHOWN = 12
const REC_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  chapters
  genres
  startDate { year }
  isAdult
`

function fetchBecauseYouLiked(ids) {
  return withCache(`anilist:manga:recs:${ids.join(',')}`, RECS_TTL, async () => {
    const q = `
      query ($ids: [Int]) {
        Page(perPage: ${ids.length}) {
          media(id_in: $ids, type: MANGA) {
            id
            recommendations(sort: RATING_DESC, perPage: 15) {
              nodes { rating mediaRecommendation { ${REC_FIELDS} } }
            }
          }
        }
      }
    `
    const data = await anilistFetch(q, { ids })
    if (!data) throw new Uncached(null)
    return data.Page?.media || []
  })
}

function topRatedSources(manga) {
  const touched = m => new Date(m.updatedAt || m.createdAt || 0).getTime() || 0
  return manga
    .filter(m => Number(m.rating) >= 7 && Number(m.anilistId) > 0)
    .sort((a, b) => (b.rating - a.rating) || (touched(b) - touched(a)))
    .slice(0, 3)
}

function BecauseYouLikedSection({ manga, isCompact }) {
  const sources = useMemo(() => topRatedSources(manga), [manga])
  const idKey = sources.map(m => Number(m.anilistId)).join(',')
  const [state, setState] = useState({ key: null, data: null, failed: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!idKey) return
    let cancelled = false
    fetchBecauseYouLiked(idKey.split(',').map(Number))
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ key: idKey, data, failed: !data }) })
    return () => { cancelled = true }
  }, [idKey, attempt])

  // Round-robin across the three sources, best-rated first, skipping
  // titles already in the list, repeats, novels and (unless the reader
  // opted in) adult titles
  const picks = useMemo(() => {
    if (state.key !== idKey || !state.data) return []
    const inList = new Set(manga.map(m => Number(m.anilistId)).filter(Boolean))
    const showAdult = readAdultPref()
    const nameOf = new Map(sources.map(m => [Number(m.anilistId), m.title]))
    const lanes = sources.map(m => Number(m.anilistId)).map(id => {
      const media = state.data.find(d => d.id === id)
      return (media?.recommendations?.nodes || [])
        .filter(n => n.mediaRecommendation && (n.rating ?? 0) > 0)
        .map(n => ({ item: n.mediaRecommendation, because: nameOf.get(id) }))
    })
    const seen = new Set()
    const out = []
    for (let round = 0; out.length < RECS_SHOWN && lanes.some(l => l.length > round); round++) {
      for (const lane of lanes) {
        const rec = lane[round]
        if (!rec || out.length >= RECS_SHOWN) continue
        const it = rec.item
        if (seen.has(it.id) || inList.has(it.id) || it.format === 'NOVEL' || (it.isAdult && !showAdult) || !cardCover(it)) continue
        seen.add(it.id)
        out.push(rec)
      }
    }
    return out
  }, [state, idKey, manga, sources])

  if (!sources.length) return null
  const loading = state.key !== idKey
  if (!loading && !state.failed && !picks.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Because You Liked…" rune="ᚷ" count={picks.length} isCompact={isCompact} />
      {loading ? <RailSkeleton isCompact={isCompact} /> : state.failed ? (
        <RailError onRetry={() => { setState(s => ({ ...s, key: null })); setAttempt(a => a + 1) }} />
      ) : (
        <HorizontalScroll memoryKey="because" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {picks.map(({ item, because }) => <MangaCard key={item.id} item={item} because={because} isCompact={isCompact} />)}
        </HorizontalScroll>
      )}
    </section>
  )
}

// ── 7. RECENTLY ADDED ─────────────────────────────────────────────────────────
function RecentlyAddedCard({ manga, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type   = manga.type || 'Manga'
  const tColor = TYPE_COLOR[type] || C.primary
  const sc     = STATUS_COLOR[manga.status] || C.textMuted
  const canNav = !!manga.anilistId

  const Shell = canNav ? Link : 'div'
  return (
    <Shell
      {...(canNav ? { to: infoPath(manga.anilistId), className: 'val-card' } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        color: 'inherit', textDecoration: 'none',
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
          ? <CoverImg src={manga.coverImage} size="medium" sizes={isCompact ? '36px' : '44px'} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
        <div style={{ fontSize: 11, color: C.textDim, marginTop: 5, display: 'flex', gap: 10, letterSpacing: '0.04em', alignItems: 'center', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <span style={{ color: tColor, opacity: .8, fontFamily: FONT.display, letterSpacing: '0.1em' }}>{type}</span>
          {manga.year && !isCompact && <span>{manga.year}</span>}
          {!isCompact && manga.genres?.[0] && <span>{manga.genres[0]}</span>}
          {manga.pendingSync
            ? <PendingSyncMark entry={manga} small style={{ letterSpacing: 0 }} />
            : <RelTime date={manga.createdAt} prefix="Added " style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 12.5, letterSpacing: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} />}
        </div>
      </div>

      {manga.rating > 0 && (
        <div title={myScoreHint(manga.rating)} style={{
          fontSize: isCompact ? 13 : 16, fontWeight: 700, color: myScoreColor(manga.rating),
          minWidth: isCompact ? 28 : 44, textAlign: 'right',
          textShadow: `0 0 12px ${myScoreColor(manga.rating)}66`, fontFamily: FONT.display, flexShrink: 0,
        }}>
          <span aria-hidden="true">{manga.rating}<span style={{ fontSize: 9, color: C.textDim, fontWeight: 400 }}>/10</span></span>
          <span className="val-sr">My rating: {myScoreHint(manga.rating)}</span>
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
    </Shell>
  )
}

function RecentlyAddedSection({ manga, isCompact }) {
  // Slice recent 10 from already-fetched manga — no second API call needed
  const recent = [...manga]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10)
  if (!recent.length) return null
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Added to My List" rune="ᛊ" count={recent.length} isCompact={isCompact} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {recent.map(m => <RecentlyAddedCard key={m._id} manga={m} isCompact={isCompact} />)}
      </div>
    </section>
  )
}

// ── Root Dashboard ────────────────────────────────────────────────────────────
// The same blueprint as Alfheim's and Midgard's Dashboards (only the
// realm's colours and wording differ).
export default function Dashboard({ isCompact = false }) {
  usePageTitle('Valhalla')
  const { user, loading: authLoading } = useAuth()
  const dash = useDashboardData()
  // Spotlight and Coming soon: one more request, kept for a few hours
  const extras = useDashExtras()

  // The reader's list, shared with My List: the last copy shows at once and
  // is refreshed in the background. Signed out, there is nothing to fetch.
  const { manga, loading, error, retry: retryList } = useMangaList(user, authLoading)

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      <HeroBanner extras={extras} isCompact={isCompact} />
      {/* A failed list load says so, rather than showing zeros */}
      {error ? (
        <ErrorNotice
          compact
          message="Couldn't load your list, so your stats aren't shown."
          onRetry={retryList}
          style={{ marginBottom: isCompact ? 40 : 60 }}
        />
      ) : (
        <StatsRow manga={manga} loading={loading} isCompact={isCompact} />
      )}
      <TrendingSection dash={dash} isCompact={isCompact} />
      {!loading && !error && <CurrentlyReadingSection manga={manga} isCompact={isCompact} signedIn={!!user} />}
      <Top10Section isCompact={isCompact} />
      {/* Signed out (or nothing rated 7+), this hides itself */}
      {user && !loading && !error && <BecauseYouLikedSection manga={manga} isCompact={isCompact} />}
      <RecentlyReleasedSection dash={dash} isCompact={isCompact} />
      <ComingSoon extras={extras} isCompact={isCompact} Header={SectionHeader} />
      <ExploreSection dash={dash} manga={manga} listReady={!authLoading && !loading} isCompact={isCompact} />
      {/* Recently Added — uses manga already fetched above, no extra API call */}
      {!loading && !error && <RecentlyAddedSection manga={manga} isCompact={isCompact} />}
    </div>
  )
}
