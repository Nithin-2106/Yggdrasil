// client/src/pages/Alfheim/BrowsePage.jsx
//
// Browse AniList by sort (Airing / Top Rated / Popular / Upcoming) with
// format, genre and year filters, all kept in the URL so Back and shared
// links restore them. One page is loaded at first; "Show more" loads the
// next (no automatic infinite scroll: it fired several AniList requests at
// once on load and ran into the rate limit). What's loaded is kept in
// sessionStorage, so Back from a title finds the same items and scroll spot.
import { useState, useEffect, useRef, useMemo, useId } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { anilistFetchCached } from '../../utils/anilistClient'
import { detectAnimeFormat, getCardCover } from '../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../utils/display'
import { C, FONT, FORMAT_COLOR } from './theme'
import { ElvenStar, Filigree, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { infoTo, linkReset } from './infoLink'
import QuickMenu, { InListChip } from './QuickMenu'
import { useListStatus } from './listStore'

// Browse pages are kept in memory for 15 minutes, so flipping between sort
// tabs and filters doesn't spend AniList's ~30-a-minute budget again. Page 1
// of each view is also kept on the device, so Browse shows something offline.
const BROWSE_TTL = 15 * 60 * 1000

const PER_PAGE  = 30
const RADIUS    = 12
// Flicking through tabs: a view only starts loading once it has been open
// this long, so tabs passed on the way don't spend requests
const TAB_SETTLE_MS = 220
// A page can come back with nothing new (all duplicates or no covers):
// look at most this many pages ahead for something to show
const MAX_SKIP = 3

// Runes: Wunjo (joy, now showing), Tiwaz (glory), Thurisaz (force of the
// crowd), Naudiz (the waiting need).
const SORT_MODES = [
  { key: 'airing',     label: 'Currently Airing', short: 'Airing',    rune: 'ᚹ', sort: 'POPULARITY_DESC', status: 'RELEASING' },
  { key: 'toprated',   label: 'Top Rated',        short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC',      statusNot: 'NOT_YET_RELEASED' },
  { key: 'popularity', label: 'Most Popular',     short: 'Popular',   rune: 'ᚦ', sort: 'POPULARITY_DESC', statusNot: 'NOT_YET_RELEASED' },
  { key: 'upcoming',   label: 'Upcoming',         short: 'Upcoming',  rune: 'ᚾ', sort: 'POPULARITY_DESC', status: 'NOT_YET_RELEASED' },
]

const FORMAT_FILTERS = [
  { key: 'all',     label: 'All',     color: C.silver,               formats: null },
  { key: 'tv',      label: 'Series',  color: FORMAT_COLOR.Series,    formats: ['TV', 'TV_SHORT', 'ONA'] },
  { key: 'movie',   label: 'Movie',   color: FORMAT_COLOR.Movie,     formats: ['MOVIE'] },
  { key: 'ova',     label: 'OVA',     color: FORMAT_COLOR.OVA,       formats: ['OVA'] },
  { key: 'special', label: 'Special', color: FORMAT_COLOR.Special,   formats: ['SPECIAL'] },
]

// AniList's genre list (adult-only genres left out)
const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

// Year filter: a single year ("2024") or a decade ("1990s"), by start date
const THIS_YEAR = new Date().getFullYear()
const FIRST_YEAR = 1960
const DECADES = []
for (let d = Math.floor(THIS_YEAR / 10) * 10; d >= FIRST_YEAR; d -= 10) DECADES.push(`${d}s`)
const YEARS = []
for (let y = THIS_YEAR + 1; y >= FIRST_YEAR; y--) YEARS.push(String(y))

function yearRange(value) {
  if (!value) return null
  const decade = /^(\d{4})s$/.exec(value)
  if (decade) return [Number(decade[1]), Number(decade[1]) + 9]
  if (/^\d{4}$/.test(value)) return [Number(value), Number(value)]
  return null
}

const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large }
  format
  status
  averageScore
  popularity
  episodes
  genres
  startDate { year }
`

function buildQuery({ sort: sortKey, format: formatKey, genre, year }, page) {
  const mode    = SORT_MODES.find(m => m.key === sortKey)
  const filter  = FORMAT_FILTERS.find(f => f.key === formatKey)
  const sort    = mode?.sort || 'POPULARITY_DESC'
  const formats = filter?.formats || null
  const decl = ['$page: Int']
  const args = []
  const variables = { page }
  if (mode?.status)         args.push(`status: ${mode.status}`)
  else if (mode?.statusNot) args.push(`status_not: ${mode.statusNot}`)
  if (formats) args.push(`format_in: [${formats.join(',')}]`)
  if (genre) {
    decl.push('$genre: String')
    args.push('genre: $genre')
    variables.genre = genre
  }
  const range = yearRange(year)
  if (range) {
    // FuzzyDate ints (YYYYMMDD); a year-only date is YYYY0000, so the range
    // runs from just after the previous year to just before the next one
    decl.push('$from: FuzzyDateInt', '$to: FuzzyDateInt')
    args.push('startDate_greater: $from', 'startDate_lesser: $to')
    variables.from = (range[0] - 1) * 10000 + 9999
    variables.to   = (range[1] + 1) * 10000
  }

  // ID as the last sort key keeps the order stable between pages, so ties
  // (same score / popularity) can't move across a page boundary and repeat
  // or vanish
  return {
    query: `
      query (${decl.join(', ')}) {
        Page(page: $page, perPage: ${PER_PAGE}) {
          pageInfo { hasNextPage }
          media(
            type: ANIME
            format_not_in: [MUSIC]
            sort: [${sort}, ID]
            isAdult: false
            ${args.join('\n            ')}
          ) { ${MEDIA_FIELDS} }
        }
      }
    `,
    variables,
  }
}

function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

function formatScore(score) {
  if (!score) return null
  return (score / 10).toFixed(1)
}

// ── UI atoms ──────────────────────────────────────────────────────────────────

const EASE = 'cubic-bezier(.16,1,.3,1)'

const placeholder = (size = 30) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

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

function AnimeCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const format   = detectAnimeFormat(item)
  const fColor   = FORMAT_COLOR[format] || C.primary
  const title    = getTitle(item)
  const cover    = getCardCover(item)
  const score    = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0
  const year     = item.startDate?.year || null
  const inList   = useListStatus(item.id)

  // The ⋯ menu is the link's sibling, so using it never opens the title
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', minWidth: 0, borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column',
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: `transform .45s ${EASE}`,
      }}
    >
    <Link
      to={infoTo(item.id)}
      aria-label={inList ? `${title}, in your list: ${inList}` : title}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        ...linkReset,
        minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
        display: 'flex', flexDirection: 'column', flex: 1,
      }}
    >
      <div style={{ position: 'relative' }}>
        {/* hover glow: a separate layer so only its opacity animates */}
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0, borderRadius: RADIUS,
          boxShadow: `0 22px 50px rgba(0,0,0,0.65), 0 0 30px ${fColor}33`,
          opacity: hovered ? 1 : 0, transition: 'opacity .3s ease',
        }} />
        <div style={{
          position: 'relative', aspectRatio: '2 / 3', background: C.surface, borderRadius: RADIUS,
          border: `1px solid ${hovered ? fColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {cover
            ? <img {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 140px' : '(max-width: 1100px) 22vw, 200px')} alt="" loading="lazy" style={{
                width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
              }} />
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
      </div>

      <div style={{ marginTop: 10, padding: '0 2px' }}>
        <div style={{
          fontSize: isCompact ? 12 : 13.5, fontWeight: 600,
          color: hovered ? C.text : C.textMuted, lineHeight: 1.35,
          overflow: 'hidden', overflowWrap: 'anywhere', display: '-webkit-box',
          WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{title}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
          {year && <span style={{ fontSize: 11, color: C.textDim }}>{year}</span>}
          {year && item.episodes > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
          {item.episodes > 0 && (
            <span style={{ fontSize: 10, color: fColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
              {item.episodes} ep{item.episodes === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>
    </Link>
    <QuickMenu media={item} style={{ position: 'absolute', top: 0, right: 0 }} />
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
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(242,207,126,0.08), rgba(242,207,126,0.02))`,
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

function FormatPill({ filter, active, onClick, isCompact }) {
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
        minHeight: isCompact ? 44 : 36, padding: isCompact ? '0 16px' : '0 16px',
        borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 10.5, fontWeight: 600,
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

// Genre / year picker: a native select dressed as one of the realm's pills
function FilterSelect({ label, value, onChange, children, isCompact }) {
  const id = useId()
  const active = !!value
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0, flex: isCompact ? '1 1 0' : '0 0 auto' }}>
      <label htmlFor={id} style={visuallyHidden}>{label}</label>
      <select
        id={id}
        className="alf-br-select"
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
          width: '100%', minWidth: isCompact ? 0 : 150, boxSizing: 'border-box',
          minHeight: 44, padding: isCompact ? '0 34px 0 16px' : '0 40px 0 18px', borderRadius: 999, cursor: 'pointer',
          // Phones: 16px or iOS zooms the page when the picker opens
          ...(isCompact
            ? { fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, fontWeight: 600 }
            : { fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase' }),
          color: active ? C.gold : C.textMuted,
          background: active ? C.goldSoft : 'rgba(10,17,32,0.7)',
          border: `1px solid ${active ? C.gold + '88' : C.borderGold}`,
          textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden',
        }}
      >
        {children}
      </select>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={active ? C.gold : C.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
        style={{ position: 'absolute', right: isCompact ? 14 : 16, pointerEvents: 'none' }}>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  )
}

const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

function ArrowUpIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

function Spinner({ size = 14 }) {
  return (
    <span className="alf-busy-spin" style={{ display: 'inline-flex' }}>
      <ElvenStar size={size} color="currentColor" strokeWidth={1.8} />
    </span>
  )
}

// ── Loading ───────────────────────────────────────────────────────────────────

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * Loads from `startPage` until something new turns up (at most MAX_SKIP
 * pages, one request at a time). Items already in `pool` and items without
 * a cover are skipped. `isStale()` stops before the next request once the
 * user has moved to another view.
 */
async function loadPages(filters, startPage, pool, isStale = () => false) {
  const seen = new Set(pool.map(i => i.id))
  const fresh = []
  let page = startPage
  let exhausted = false
  let failed = false
  for (let i = 0; i < MAX_SKIP; i++) {
    if (isStale()) break
    const { query, variables } = buildQuery(filters, page)
    // Page 1 is kept on the device as well (public data), for offline use
    const data = await anilistFetchCached(query, variables, { ttl: BROWSE_TTL, persist: page === 1 })
    if (!data) { failed = true; break }
    const media = data.Page?.media || []
    for (const m of media) {
      if (!m || seen.has(m.id) || getCardCover(m) === '') continue
      seen.add(m.id)
      fresh.push(m)
    }
    // Advance even if every item was a duplicate, or the same page would be
    // asked for again and again
    page += 1
    // AniList can say there's a next page and then send an empty one: an
    // empty page is the end, not a reason to keep asking
    if (!media.length || !(data.Page?.pageInfo?.hasNextPage ?? false)) { exhausted = true; break }
    if (fresh.length) break
  }
  return { fresh, nextPage: page, exhausted, failed }
}

// ── What's loaded, kept for this tab (sessionStorage) ────────────────────────
// Public AniList data only (nothing about the user's own list). The last few
// views are kept for half an hour, so Back from a title or a reload finds
// the same items straight away.
const SESSION_KEY = 'ygg:alfheim:browse:v2'
const SESSION_TTL = 30 * 60 * 1000
const SESSION_VIEWS = 4

function readSession() {
  try {
    const all = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]')
    return Array.isArray(all) ? all.filter(v => v && Date.now() - v.at < SESSION_TTL) : []
  } catch {
    return []
  }
}
function loadSaved(key) {
  const hit = readSession().find(v => v.key === key)
  return hit && Array.isArray(hit.items) && hit.items.length ? hit : null
}
function saveView(view) {
  let all = [{ ...view, at: Date.now() }, ...readSession().filter(v => v.key !== view.key)].slice(0, SESSION_VIEWS)
  // Storage full: keep fewer views
  while (all.length) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(all)); return } catch { all = all.slice(0, -1) }
  }
}

// status: 'loading' (first page) | 'ready' | 'error'; more: 'idle' | 'loading' | 'error'
function initialState(key, settle) {
  const saved = loadSaved(key)
  if (saved) return { key, items: saved.items, nextPage: saved.nextPage, exhausted: !!saved.exhausted, status: 'ready', more: 'idle', settle: false }
  return { key, items: [], nextPage: 1, exhausted: false, status: 'loading', more: 'idle', settle }
}

const validSort   = v => (SORT_MODES.some(m => m.key === v) ? v : 'airing')
const validFormat = v => (FORMAT_FILTERS.some(f => f.key === v) ? v : 'all')
const validGenre  = v => (GENRES.includes(v) ? v : '')
const validYear   = v => (yearRange(v) ? v : '')

// ── Back to top ───────────────────────────────────────────────────────────────
function BackToTop({ onTop }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      setShown(window.scrollY > Math.max(1200, window.innerHeight * 1.5))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    window.addEventListener('scroll', onScroll, { passive: true })
    check()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])
  return (
    <button
      type="button"
      className="alf-br-top"
      onClick={onTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      style={{
        position: 'fixed', zIndex: 60,
        right: 'max(16px, env(safe-area-inset-right))',
        bottom: 'calc(max(20px, env(safe-area-inset-bottom) + 12px) + 64px)',
        width: 48, height: 48, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center', cursor: 'pointer',
        color: C.gold, background: 'rgba(10,17,32,0.9)',
        border: `1px solid ${C.gold}77`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 18px ${C.gold}22`,
        opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(12px)',
        pointerEvents: shown ? 'auto' : 'none',
        transition: 'opacity .25s ease, transform .35s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <ArrowUpIcon />
    </button>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function BrowsePage() {
  usePageTitle('Browse · Alfheim')
  // Sort and filters live in the URL (?browse=…&format=…&genre=…&year=…),
  // so Back and shared links restore them
  const [searchParams, setSearchParams] = useSearchParams()
  const sortMode     = validSort(searchParams.get('browse'))
  const formatFilter = validFormat(searchParams.get('format'))
  const genre        = validGenre(searchParams.get('genre'))
  const year         = validYear(searchParams.get('year'))
  const isCompact = useIsCompact()
  const tabsRef = useRef(null)

  const filters = useMemo(
    () => ({ sort: sortMode, format: formatFilter, genre, year }),
    [sortMode, formatFilter, genre, year],
  )

  // Default values are left out of the URL
  const setParams = patch => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (k === 'format' && v === 'all')) next.delete(k)
      else next.set(k, v)
    }
    return next
  }, { replace: true })
  const filtered = formatFilter !== 'all' || !!genre || !!year
  const clearFilters = () => setParams({ format: null, genre: null, year: null })

  const key = `${sortMode}__${formatFilter}__${genre || '-'}__${year || '-'}`
  const [st, setSt] = useState(() => initialState(key, false))
  // A new view starts from its own (possibly saved) state; switching waits a
  // moment before loading so views only passed through cost nothing
  if (st.key !== key) setSt(initialState(key, true))

  // The view on screen, for replies that arrive after the user moved on
  const activeKey = useRef(key)
  const moreSeq   = useRef(0)
  useEffect(() => { activeKey.current = key }, [key])

  // Keep what's loaded for Back / reload
  useEffect(() => {
    if (st.status === 'ready' && st.items.length) {
      saveView({ key: st.key, items: st.items, nextPage: st.nextPage, exhausted: st.exhausted })
    }
  }, [st.status, st.items, st.nextPage, st.exhausted, st.key])

  // First page of this view (also re-run by Retry). Under StrictMode the
  // effect runs twice: the first timer is cleared before it fires, so only
  // one request is sent.
  useEffect(() => {
    if (st.status !== 'loading' || st.key !== key) return
    let cancelled = false
    const timer = setTimeout(() => {
      loadPages(filters, 1, [], () => cancelled).then(res => {
        if (cancelled) return
        setSt(s => (s.key !== key || s.status !== 'loading' ? s : {
          ...s,
          items:     res.fresh,
          nextPage:  res.nextPage,
          exhausted: res.exhausted,
          status:    res.failed && !res.fresh.length ? 'error' : 'ready',
          more:      'idle',
        }))
      })
    }, st.settle ? TAB_SETTLE_MS : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [st.status, st.key, st.settle, key, filters])

  const loadMore = () => {
    if (st.status !== 'ready' || st.more === 'loading' || st.exhausted) return
    const reqKey = key
    const seq = ++moreSeq.current
    const { nextPage, items } = st
    setSt(s => (s.key !== reqKey ? s : { ...s, more: 'loading' }))
    loadPages(filters, nextPage, items, () => activeKey.current !== reqKey).then(res => {
      // A reply for a view the user has left, or for an older click, is dropped
      setSt(s => {
        if (s.key !== reqKey || seq !== moreSeq.current) return s
        // The view was put back from storage meanwhile: this page may be stale
        if (s.nextPage !== nextPage) return { ...s, more: 'idle' }
        const seen = new Set(s.items.map(i => i.id))
        const add = res.fresh.filter(i => !seen.has(i.id))
        return {
          ...s,
          items:     add.length ? [...s.items, ...add] : s.items,
          nextPage:  res.nextPage,
          exhausted: res.exhausted,
          // A failure keeps what's loaded and offers Retry; it never ends the list
          more:      res.failed && !add.length ? 'error' : 'idle',
        }
      })
    })
  }

  const retryFirst = () => setSt(s => ({ ...s, status: 'loading', settle: false }))

  const backToTop = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    // Keyboard users land on the sort tabs, not wherever focus was
    tabsRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }

  const { items, status, more, exhausted } = st
  const loading      = status === 'loading'
  const error        = status === 'error'
  const count        = items.length
  const activeFilter = FORMAT_FILTERS.find(f => f.key === formatFilter)
  const activeColor  = activeFilter?.color || C.primary
  const activeMode   = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const canLoadMore  = status === 'ready' && !exhausted

  return (
    <div className="alf-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .alf-br-select option, .alf-br-select optgroup { color: ${C.text}; background: ${C.surface}; text-transform: none; letter-spacing: 0; font-family: system-ui, sans-serif; }
        .alf-br-select:hover { border-color: ${C.gold}aa !important; }
        .alf-br-more { transition: border-color .2s, background .2s, box-shadow .2s, transform .2s; }
        .alf-br-more:not(:disabled):hover { border-color: ${C.gold} !important; background: ${C.goldSoft} !important; box-shadow: 0 0 22px ${C.gold}33; }
        .alf-br-more:not(:disabled):active { transform: scale(.98); }
        .alf-br-top:hover { border-color: ${C.gold} !important; background: rgba(21,32,57,0.95) !important; }
        @media (prefers-reduced-motion: reduce) {
          .alf-br-more, .alf-br-top { transition: none !important; }
        }
      `}</style>

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        ref={tabsRef}
        role="group"
        aria-label="Sort anime"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {SORT_MODES.map(mode => (
          <SortTab
            key={mode.key} mode={mode}
            active={sortMode === mode.key}
            onClick={() => setParams({ browse: mode.key })}
            isCompact={isCompact}
          />
        ))}
      </div>

      {/* ── Format filter row — single scrollable line on mobile ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Format</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div
          role="group"
          aria-label="Filter by format"
          className={isCompact ? 'hide-scroll' : undefined}
          style={{
            display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, flex: 1,
            flexWrap: isCompact ? 'nowrap' : 'wrap',
            overflowX: isCompact ? 'auto' : 'visible',
            // room so focus rings and glows aren't clipped by the scroller
            padding: isCompact ? '5px 4px' : 0, margin: isCompact ? '-5px -4px' : 0,
          }}
        >
          {FORMAT_FILTERS.map(f => (
            <FormatPill key={f.key} filter={f} active={formatFilter === f.key} onClick={() => setParams({ format: f.key })} isCompact={isCompact} />
          ))}
        </div>
      </div>

      {/* ── Genre + year, and the way back to everything ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 8 : 12, flexWrap: 'wrap', marginBottom: isCompact ? 18 : 22, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Refine</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div style={{ display: 'flex', gap: 8, minWidth: 0, flex: isCompact ? '1 1 100%' : '0 1 auto' }}>
          <FilterSelect label="Genre" value={genre} onChange={v => setParams({ genre: v })} isCompact={isCompact}>
            <option value="">All genres</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </FilterSelect>
          <FilterSelect label="Year" value={year} onChange={v => setParams({ year: v })} isCompact={isCompact}>
            <option value="">Any year</option>
            <optgroup label="Decades">
              {DECADES.map(d => <option key={d} value={d}>{d}</option>)}
            </optgroup>
            <optgroup label="Years">
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </optgroup>
          </FilterSelect>
        </div>
        {filtered && (
          <button
            type="button"
            onClick={clearFilters}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0,
              minHeight: 44, padding: '0 16px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
              color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Clear filters
          </button>
        )}
      </div>

      {/* ── Heading + count, over a knot rule ── */}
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
            ) : !error && (
              <>
                <span>Showing <span style={{ color: activeColor, fontWeight: 700 }}>{count.toLocaleString()}</span></span>
                {exhausted && count > 0 && (
                  <>
                    <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />
                    <span>all loaded</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        <BusyNote active={loading || more === 'loading'} style={{ marginTop: 14 }} />
      </div>

      {/* ── Grid ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
        marginBottom: 32,
      }}>
        {loading
          ? Array.from({ length: isCompact ? 12 : 18 }).map((_, i) => <SkeletonCard key={i} />)
          : items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)
        }
      </div>

      {/* ── Failed before anything loaded ── */}
      {error && (
        <ErrorNotice
          message={isOffline()
            ? 'You’re offline, and these titles haven’t been saved on this device yet.'
            : 'AniList could not be reached. These titles did not load.'}
          onRetry={retryFirst}
          compact={isCompact}
        />
      )}

      {/* ── Empty state ── */}
      {status === 'ready' && count === 0 && exhausted && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.5), rgba(14,21,38,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <ElvenStar size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No tales shine beneath these stars.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
            No titles found for this combination
          </div>
          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 4,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: C.gold, background: 'rgba(242,207,126,0.06)',
                border: `1px solid ${C.borderGold}`, borderRadius: 999,
                padding: '0 22px', minHeight: 44, cursor: 'pointer',
              }}
            >
              <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ── Show more / its failure / the end. overflow-anchor: none keeps
          the browser from scrolling to follow this button as cards are
          added above it ── */}
      <div style={{ overflowAnchor: 'none' }}>
        {canLoadMore && more === 'error' && (
          <InlineError
            message={isOffline() ? 'You’re offline. Connect to load more titles.' : 'Couldn’t load more titles from AniList.'}
            onRetry={loadMore}
            style={{ margin: '0 0 64px' }}
          />
        )}

        {canLoadMore && more !== 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '8px 0 64px' }}>
            <button
              type="button"
              className="alf-br-more"
              onClick={loadMore}
              disabled={more === 'loading'}
              aria-busy={more === 'loading'}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                minHeight: 48, minWidth: isCompact ? '100%' : 240, padding: '0 28px', boxSizing: 'border-box',
                borderRadius: 999, cursor: more === 'loading' ? 'progress' : 'pointer',
                fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase',
                color: C.gold, background: 'linear-gradient(180deg, rgba(21,32,57,0.8), rgba(14,21,38,0.7))',
                border: `1px solid ${C.gold}66`,
                boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >
              {more === 'loading' ? <Spinner /> : <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />}
              {more === 'loading' ? 'Loading…' : count === 0 ? 'Look further' : 'Show more'}
            </button>
          </div>
        )}

        {status === 'ready' && exhausted && count > 0 && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
            padding: '28px 0 64px', textAlign: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
              <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
              <ElvenStar size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
              <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
            </div>
            <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
              Here ends the realm.
            </div>
          </div>
        )}
      </div>

      <BackToTop onTop={backToTop} />
    </div>
  )
}
