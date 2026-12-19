// client/src/pages/Valhalla/BrowsePage.jsx
//
// Browse AniList's manga by Trending / Top Rated / Popular / Recent, with
// type (country), genre and year filters. One page loads at first and
// "Show more" adds the next, so AniList's shared ~30-a-minute budget is
// never spent in a burst. Everything the reader picks lives in the URL,
// and what's been loaded is kept for the tab (sessionStorage, public
// AniList data only), so Back and reloads come back to the same cards
// and the same spot.
import { useState, useEffect, useRef, useId } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { anilistFetchCached } from '../../utils/anilistClient'
import { detectMangaType as detectType } from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { ShieldEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { infoPath, apiPosterProps } from './links'
import { useUrlParams, pick } from './urlState'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useAuth } from '../../context/AuthContext'
import { useMangaList } from './listCache'
import { useListEntry } from './listIndex'
import { InListChip, QuickMenu } from './quickActions'
import BrowseShelves from './BrowseShelves'

// Pages are kept in memory for 15 minutes (page 1 also on this device,
// so Browse still shows something offline), so flipping between tabs
// doesn't spend AniList's budget again.
const BROWSE_TTL = 15 * 60 * 1000

// A view not opened yet this visit waits this long before asking AniList,
// so flicking through tabs doesn't queue requests for ones the reader
// skips (and React's dev-mode double mount sends nothing twice).
const SETTLE_MS = 250
const openedViews = new Set()

const PER_PAGE  = 25
// A page whose titles all drop out (no cover, already shown) is followed
// by at most one more, one after the other — never a burst.
const MIN_NEW   = 10
const MAX_CHAIN = 2
const RADIUS    = 12

// Runes: Thurisaz (the force of the crowd), Tiwaz (glory), Fehu (wealth of
// readers), Naudiz (the newest need).
const SORT_MODES = [
  { key: 'trending', label: 'Trending',          short: 'Trending',  rune: 'ᚦ', sort: 'TRENDING_DESC'   },
  { key: 'toprated', label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC'      },
  { key: 'popular',  label: 'Most Popular',      short: 'Popular',   rune: 'ᚠ', sort: 'POPULARITY_DESC' },
  { key: 'recent',   label: 'Recently Released', short: 'Recent',    rune: 'ᚾ', sort: 'START_DATE_DESC' },
]

const TYPE_FILTERS = [
  { key: 'all',    label: 'All',    color: C.silver,          country: null },
  { key: 'manhwa', label: 'Manhwa', color: TYPE_COLOR.Manhwa, country: 'KR' },
  { key: 'manga',  label: 'Manga',  color: TYPE_COLOR.Manga,  country: 'JP' },
  { key: 'manhua', label: 'Manhua', color: TYPE_COLOR.Manhua, country: 'CN' },
]

// AniList's genres (the adult-only one left out: Browse is all-ages)
const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]
const YEAR_MIN = 1950
const YEAR_MAX = new Date().getFullYear() + 1
const YEARS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MAX - i)

const SORT_KEYS = SORT_MODES.map(m => m.key)
const TYPE_KEYS = TYPE_FILTERS.map(f => f.key)

const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  popularity
  chapters
  genres
  startDate { year }
`

// One query for every view; filters that aren't set are left out of the
// variables, and AniList then doesn't apply them. ID breaks ties, so a
// title can't slip between pages (or show on two) when scores are equal.
const BROWSE_QUERY = `
  query ($page: Int, $sort: [MediaSort], $country: CountryCode, $genres: [String], $after: FuzzyDateInt, $before: FuzzyDateInt) {
    Page(page: $page, perPage: ${PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        type: MANGA
        format_not_in: [NOVEL]
        sort: $sort
        status_not: NOT_YET_RELEASED
        isAdult: false
        countryOfOrigin: $country
        genre_in: $genres
        startDate_greater: $after
        startDate_lesser: $before
      ) { ${MEDIA_FIELDS} }
    }
  }
`

const clampYear = v => {
  const n = parseInt(v, 10)
  return Number.isInteger(n) && n >= YEAR_MIN && n <= YEAR_MAX ? n : null
}

/** The view the URL asks for. */
function readFilters(params) {
  const genres = (params.get('genres') || '').split(',').filter(g => GENRES.includes(g))
  let from = clampYear(params.get('from'))
  let to   = clampYear(params.get('to'))
  if (from && to && from > to) [from, to] = [to, from]
  return {
    sort:   pick(params, 'sort', SORT_KEYS, 'trending'),
    type:   pick(params, 'type', TYPE_KEYS, 'all'),
    genres: [...new Set(genres)].sort(),
    from, to,
  }
}
const viewKey = f => JSON.stringify([f.sort, f.type, f.genres, f.from, f.to])
const keyToFilters = key => {
  const [sort, type, genres, from, to] = JSON.parse(key)
  return { sort, type, genres, from, to }
}

function variablesFor(f, page) {
  const mode    = SORT_MODES.find(m => m.key === f.sort) || SORT_MODES[0]
  const country = TYPE_FILTERS.find(t => t.key === f.type)?.country
  // Recently Released only makes sense for titles with a start date
  // (undated ones would otherwise sort first), so it always has a floor.
  let after = f.from ? (f.from - 1) * 10000 + 1231 : null
  if (!after && f.sort === 'recent') after = 10000101
  const vars = { page, sort: [mode.sort, 'ID_DESC'] }
  if (country) vars.country = country
  if (f.genres.length) vars.genres = f.genres
  if (after) vars.after = after
  if (f.to) vars.before = (f.to + 1) * 10000
  return vars
}

function fetchBrowsePage(filters, page) {
  return anilistFetchCached(BROWSE_QUERY, variablesFor(filters, page), { ttl: BROWSE_TTL, persist: page === 1 })
}

// ── Kept for the tab: loaded cards per view, and scroll per history entry ──
const SAVE_KEY   = 'val:browse:v2'
const SAVE_VIEWS = 4
const SAVE_MAX   = 300

function readSaved() {
  try { return JSON.parse(window.sessionStorage.getItem(SAVE_KEY) || '{}') || {} } catch { return {} }
}
function writeSaved(data) {
  try { window.sessionStorage.setItem(SAVE_KEY, JSON.stringify(data)) } catch { /* full or blocked */ }
}
function savedView(key) {
  const v = readSaved().views?.[key]
  if (!v || !Array.isArray(v.items) || !v.items.length || Date.now() - v.at > BROWSE_TTL) return null
  return v
}
function saveView(key, view) {
  const data = readSaved()
  const views = { ...(data.views || {}) }
  delete views[key]
  views[key] = { items: view.items.slice(0, SAVE_MAX), nextPage: view.nextPage, ended: view.ended, at: Date.now() }
  const keys = Object.keys(views)
  keys.slice(0, Math.max(0, keys.length - SAVE_VIEWS)).forEach(k => delete views[k])
  writeSaved({ ...data, views })
}
function saveScroll(locKey, y) {
  const data = readSaved()
  const scroll = { ...(data.scroll || {}), [locKey]: y }
  const keys = Object.keys(scroll)
  keys.slice(0, Math.max(0, keys.length - 20)).forEach(k => delete scroll[k])
  writeSaved({ ...data, scroll })
}

/** A view's starting state: what was loaded before, or nothing yet. */
function startView(key) {
  const saved = savedView(key)
  return saved
    ? { key, items: saved.items, nextPage: saved.nextPage, ended: saved.ended, status: 'idle', restored: true }
    : { key, items: [], nextPage: 1, ended: false, status: 'loading', restored: false }
}

// Keeps titles worth a card: with a cover, not shown already, and dated
// when the view is Recently Released.
function keepNew(media, seen, sortKey) {
  const out = []
  for (const i of media) {
    if (!i?.id || seen.has(i.id)) continue
    if (!getCover(i)) continue
    if (sortKey === 'recent' && !i.startDate?.year) continue
    seen.add(i.id)
    out.push(i)
  }
  return out
}

/**
 * Loads the next page of a view (and, if it brought fewer than MIN_NEW new
 * cards, one more after it). Resolves `{ items, nextPage, ended, error }`,
 * or null when `isCancelled()` turns true meanwhile.
 */
async function loadMore(key, base, isCancelled) {
  const filters = keyToFilters(key)
  const seen = new Set(base.items.map(i => i.id))
  let items = base.items
  let page = base.nextPage
  let added = 0
  for (let n = 0; n < MAX_CHAIN; n++) {
    const data = await fetchBrowsePage(filters, page)
    if (isCancelled()) return null
    if (!data?.Page) return { items, nextPage: page, ended: false, error: added === 0 }
    const fresh = keepNew(data.Page.media || [], seen, filters.sort)
    items = fresh.length ? [...items, ...fresh] : items
    added += fresh.length
    page += 1
    if (!data.Page.pageInfo?.hasNextPage) return { items, nextPage: page, ended: true, error: false }
    if (added >= MIN_NEW) break
  }
  return { items, nextPage: page, ended: false, error: false }
}

function typeColor(item) {
  return TYPE_COLOR[detectType(item)] || C.primary
}

function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

// Grid posters are 100–200px wide, so AniList's `large` cover (~230px) is
// the default; the srcset only fetches extraLarge on high-density screens.
function getCover(item) {
  return item.coverImage?.large || item.coverImage?.extraLarge || ''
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
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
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

function MangaCard({ item, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const { entry } = useListEntry(item.id)
  const type     = detectType(item)
  const tColor   = typeColor(item)
  const title    = getTitle(item)
  const cover    = getCover(item)
  const score    = formatScore(item.averageScore)
  const hasScore = score && parseFloat(score) > 0
  const year     = item.startDate?.year || null

  const lift = hovered ? 'translateY(-8px)' : 'none'

  // The link and the ⋯ quick menu are siblings, so the menu never opens
  // the Info page
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <Link
        to={infoPath(item.id)}
        className="val-card"
        aria-label={entry ? `${title} (in your list: ${entry.status})` : title}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        style={{
          color: 'inherit', textDecoration: 'none',
          minWidth: 0, cursor: 'pointer', borderRadius: RADIUS,
          display: 'flex', flexDirection: 'column', flex: 1,
          transform: lift,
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
            {cover
              ? <img {...apiPosterProps(item, '(max-width: 1023px) 30vw, 200px')} alt="" loading="lazy" style={{
                  width: '100%', height: '100%', objectFit: 'cover', display: 'block',
                  transform: hovered ? 'scale(1.06)' : 'none', transition: `transform .6s ${EASE}`,
                }} />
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
            {year && item.chapters > 0 && <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />}
            {item.chapters > 0 && (
              <span style={{ fontSize: 10, color: tColor, opacity: .85, fontFamily: FONT.display, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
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
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(245,207,120,0.08), rgba(245,207,120,0.02))`,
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

const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

function FilterIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.9">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  )
}
function XIcon({ size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.4">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}
function ChevronIcon({ size = 12, up = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.2" style={{ transform: up ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}
function ArrowUpIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

// A filter that's on, shown as a removable chip under the filter row
function ActiveChip({ label, onRemove }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove filter: ${label}`}
      className="val-br-chip"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 36, padding: '0 12px 0 14px',
        borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap', maxWidth: '100%',
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.12em',
        color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55`,
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <XIcon />
    </button>
  )
}

const selectStyle = {
  minHeight: 44, padding: '0 34px 0 14px', borderRadius: 12, boxSizing: 'border-box', width: '100%',
  fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.06em', color: C.text,
  background: `${C.input} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23F5CF78' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center`,
  border: `1px solid ${C.borderGold}`, appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer',
}

// Genres and years: AniList filters these itself, so every page is full
function FilterPanel({ id, filters, onToggleGenre, onYear, onClear, hasFilters, isCompact }) {
  const genreLabel = useId()
  const fromId = useId()
  const toId = useId()
  return (
    <div id={id} role="group" aria-label="Genre and year filters" style={{
      position: 'relative', borderRadius: 16, padding: isCompact ? '16px 14px' : '18px 20px', marginBottom: isCompact ? 18 : 22,
      background: 'linear-gradient(180deg, rgba(38,26,19,0.66), rgba(26,18,14,0.5))',
      border: '1px solid rgba(255,255,255,0.07)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
    }}>
      <div id={genreLabel} style={{ ...tinyLabel, marginBottom: 10 }}>Genres</div>
      <div role="group" aria-labelledby={genreLabel} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        {GENRES.map(g => {
          const on = filters.genres.includes(g)
          return (
            <button
              key={g}
              type="button"
              aria-pressed={on}
              onClick={() => onToggleGenre(g)}
              className="val-br-genre"
              style={{
                minHeight: isCompact ? 44 : 34, padding: '0 13px', borderRadius: 999, cursor: 'pointer',
                fontFamily: FONT.story, fontSize: isCompact ? 15 : 14.5, fontWeight: 600, whiteSpace: 'nowrap',
                color: on ? C.bg : C.textMuted,
                background: on ? C.gold : 'rgba(255,255,255,0.03)',
                border: `1px solid ${on ? C.gold : 'rgba(255,255,255,0.1)'}`,
                boxShadow: on ? `0 0 14px ${C.gold}44` : 'none',
              }}
            >{g}</button>
          )
        })}
      </div>

      <div style={{ ...tinyLabel, marginBottom: 10 }} aria-hidden="true">First published</div>
      <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr 1fr' : 'repeat(2, minmax(0, 160px)) 1fr', gap: 10, alignItems: 'end' }}>
        <label htmlFor={fromId} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>From</span>
          <select id={fromId} value={filters.from ?? ''} onChange={e => onYear('from', e.target.value)} style={selectStyle}>
            <option value="">Any year</option>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label htmlFor={toId} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>To</span>
          <select id={toId} value={filters.to ?? ''} onChange={e => onYear('to', e.target.value)} style={selectStyle}>
            <option value="">Any year</option>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        {hasFilters && (
          <button type="button" onClick={onClear} style={{
            gridColumn: isCompact ? '1 / -1' : 'auto', justifySelf: isCompact ? 'stretch' : 'end',
            minHeight: 44, padding: '0 18px', borderRadius: 999, cursor: 'pointer',
            fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase',
            color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
          }}>Clear filters</button>
        )}
      </div>
    </div>
  )
}

function ShowMoreButton({ onClick, busy, isCompact }) {
  return (
    <button
      type="button"
      // aria-disabled (not disabled) keeps keyboard focus here while it loads
      onClick={busy ? undefined : onClick}
      aria-disabled={busy}
      aria-busy={busy}
      className="val-br-more"
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        width: isCompact ? '100%' : 'auto', maxWidth: 360, minHeight: 50, padding: '0 34px',
        borderRadius: 999, cursor: busy ? 'progress' : 'pointer',
        fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase',
        color: C.gold,
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}22, transparent 65%), linear-gradient(180deg, rgba(38,26,19,0.85), rgba(26,18,14,0.75))`,
        border: `1px solid ${C.gold}66`, boxShadow: `0 0 22px ${C.gold}1a, inset 0 1px 0 rgba(255,255,255,0.06)`,
        opacity: busy ? 0.8 : 1,
      }}
    >
      {busy
        ? <span className="val-br-spin" aria-hidden="true" style={{ display: 'inline-flex' }}><ShieldEmblem size={16} color={C.gold} strokeWidth={1.6} /></span>
        : <ChevronIcon size={14} />}
      {busy ? 'Summoning more…' : 'Show more'}
    </button>
  )
}

function BackToTop({ onClick, isCompact }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back to top"
      title="Back to top"
      className="val-br-top"
      style={{
        position: 'fixed', zIndex: 80,
        right: 'max(16px, env(safe-area-inset-right, 0px))',
        bottom: isCompact ? 'calc(max(16px, env(safe-area-inset-bottom, 0px)) + 60px)' : 'calc(max(16px, env(safe-area-inset-bottom, 0px)) + 64px)',
        width: 48, height: 48, borderRadius: '50%', padding: 0, display: 'grid', placeItems: 'center',
        color: C.gold, background: 'rgba(16,11,8,0.88)', border: `1px solid ${C.gold}66`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 16px ${C.gold}22`, cursor: 'pointer',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        animation: 'val-rise .3s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <ArrowUpIcon />
    </button>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function BrowsePage() {
  usePageTitle('Browse · Valhalla')
  // The reader's list, for the "in my list" chips and the ⋯ menus
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  // Sort, type, genres and years live in the URL
  // (?sort=&type=&genres=&from=&to=), so Back and links restore them
  const [params, updateParams] = useUrlParams()
  const filters = readFilters(params)
  const key = viewKey(filters)
  const isCompact = useIsCompact()
  const location = useLocation()
  const navType  = useNavigationType()
  const panelId  = useId()
  const headingRef = useRef(null)
  const gridRef    = useRef(null)
  const focusFrom  = useRef(null)

  // The loaded cards for the view on screen. A new view starts from what
  // this tab loaded for it before (Back, reload), or from nothing.
  const [view, setView] = useState(() => startView(key))
  if (view.key !== key) setView(startView(key))
  const current = view.key === key ? view : null

  const genreYearCount = filters.genres.length + (filters.from || filters.to ? 1 : 0)
  const hasFilters = filters.type !== 'all' || genreYearCount > 0
  const [panelOpen, setPanelOpen] = useState(false)

  // ── First page of a view ──
  const needsFirst = !!current && current.status === 'loading'
  useEffect(() => {
    if (!needsFirst) return
    let cancelled = false
    const timer = setTimeout(() => {
      openedViews.add(key)
      loadMore(key, { items: [], nextPage: 1 }, () => cancelled).then(res => {
        if (!res) return
        setView(v => (v.key !== key || v.status !== 'loading' || v.items.length) ? v : {
          ...v, items: res.items, nextPage: res.nextPage, ended: res.ended,
          status: res.error ? 'error' : 'idle',
        })
      })
    }, openedViews.has(key) ? 0 : SETTLE_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [key, needsFirst])

  // ── "Show more": the next page, appended. Only one at a time; an answer
  // for a view that's no longer on screen is dropped. ──
  const showMore = () => {
    if (!current || (current.status !== 'idle' && current.status !== 'moreError') || current.ended) return
    const snap = current
    setView(v => (v === snap ? { ...v, status: 'more' } : v))
    loadMore(snap.key, snap, () => false).then(res => {
      setView(v => (v.key !== snap.key || v.status !== 'more' || v.items !== snap.items) ? v : {
        ...v, items: res.items, nextPage: res.nextPage, ended: res.ended,
        status: res.error ? 'moreError' : 'idle',
      })
      if (!res.error && res.items.length > snap.items.length) focusFrom.current = { key: snap.key, index: snap.items.length }
    })
  }
  const retryFirst = () => setView(v => (v.key === key && v.status === 'error' ? { ...v, status: 'loading' } : v))

  // Keyboard and screen-reader users land on the first new card
  useEffect(() => {
    const f = focusFrom.current
    if (!f || !current || f.key !== current.key || current.status !== 'idle') return
    focusFrom.current = null
    gridRef.current?.querySelectorAll('a.val-card')[f.index]?.focus({ preventScroll: true })
  }, [current])

  // Remember what's loaded, for Back and reloads
  useEffect(() => {
    if (current && current.status === 'idle' && current.items.length) saveView(current.key, current)
  }, [current])

  // ── Scroll: remembered per history entry (so a reload comes back to the
  // same spot), and the Back to top button once far down ──
  const [farDown, setFarDown] = useState(false)
  useEffect(() => {
    let timer = 0
    const onScroll = () => {
      setFarDown(window.scrollY > 1400)
      if (!timer) timer = setTimeout(() => { timer = 0; saveScroll(location.key, window.scrollY) }, 300)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(timer) }
  }, [location.key])

  const restoredOnce = useRef(false)
  const restoredView = !!view.restored
  useEffect(() => {
    if (restoredOnce.current) return
    restoredOnce.current = true
    if (navType !== 'POP' || !restoredView) return
    const y = readSaved().scroll?.[location.key]
    if (!(y > 0)) return
    let r2 = 0
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - y) > 4) window.scrollTo({ top: y, behavior: 'instant' })
      })
    })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, [navType, restoredView, location.key])

  const backToTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }

  // ── Filter changes (each replaces the URL entry, so Back leaves Browse) ──
  const setSortMode   = k => updateParams({ sort: k === 'trending' ? null : k })
  const setTypeFilter = k => updateParams({ type: k === 'all' ? null : k })
  const toggleGenre = g => {
    const next = filters.genres.includes(g) ? filters.genres.filter(x => x !== g) : [...filters.genres, g].sort()
    updateParams({ genres: next.join(',') || null })
  }
  const setYear = (which, value) => {
    const y = clampYear(value)
    let from = which === 'from' ? y : filters.from
    let to   = which === 'to'   ? y : filters.to
    if (from && to && from > to) [from, to] = [to, from]
    updateParams({ from, to })
  }
  const clearFilters = () => updateParams({ type: null, genres: null, from: null, to: null })

  const items      = current?.items || []
  const status     = current?.status || 'loading'
  const ended      = !!current?.ended
  const firstLoad  = status === 'loading'
  const loadingMore = status === 'more'
  const activeType  = TYPE_FILTERS.find(f => f.key === filters.type)
  const activeColor = activeType?.color || C.primary
  const activeMode  = SORT_MODES.find(m => m.key === filters.sort) || SORT_MODES[0]
  const yearLabel = filters.from && filters.to
    ? (filters.from === filters.to ? String(filters.from) : `${filters.from}–${filters.to}`)
    : filters.from ? `From ${filters.from}` : filters.to ? `Up to ${filters.to}` : null

  return (
    <div className="val-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .val-br-spin { animation: val-br-turn 2.4s linear infinite; }
        @keyframes val-br-turn { to { transform: rotate(360deg); } }
        .val-br-more:not([aria-disabled="true"]):hover { background: ${C.goldSoft} !important; border-color: ${C.gold}aa !important; }
        .val-br-chip:hover, .val-br-genre:hover { filter: brightness(1.15); }
        .val-br-top:hover { background: rgba(38,26,19,0.95) !important; }
        @media (prefers-reduced-motion: reduce) { .val-br-spin { animation: none; } }
      `}</style>

      {/* ── Ready-made shelves (only while no filter is on) ── */}
      {!hasFilters && <BrowseShelves isCompact={isCompact} />}

      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        role="group"
        aria-label="Sort manga"
        className={isCompact ? undefined : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
          background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {SORT_MODES.map(mode => (
          <SortTab
            key={mode.key} mode={mode}
            active={filters.sort === mode.key}
            onClick={() => setSortMode(mode.key)}
            isCompact={isCompact}
          />
        ))}
      </div>

      {/* ── Realm (type) filter row, plus the genre & year toggle ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 14 : 18, minWidth: 0 }}>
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
            <TypePill key={f.key} filter={f} active={filters.type === f.key} onClick={() => setTypeFilter(f.key)} isCompact={isCompact} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen(o => !o)}
          aria-expanded={panelOpen}
          aria-controls={panelOpen ? panelId : undefined}
          aria-label={`Genre and year filters${genreYearCount ? ` (${genreYearCount} on)` : ''}`}
          style={{
            flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
            minHeight: isCompact ? 44 : 36, padding: isCompact ? '0 14px' : '0 16px', borderRadius: 999, cursor: 'pointer',
            fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: panelOpen || genreYearCount ? C.gold : C.textMuted,
            background: panelOpen || genreYearCount ? C.goldSoft : 'rgba(16,11,8,0.6)',
            border: `1px solid ${panelOpen || genreYearCount ? C.gold + '66' : C.borderGold}`,
          }}
        >
          <FilterIcon size={14} />
          {isCompact ? null : 'Genre & year'}
          {genreYearCount > 0 && (
            <span aria-hidden="true" style={{
              display: 'inline-grid', placeItems: 'center', minWidth: 18, height: 18, borderRadius: 999, padding: '0 4px', boxSizing: 'border-box',
              fontSize: 10, fontWeight: 700, letterSpacing: 0, color: C.bg, background: C.gold,
            }}>{genreYearCount}</span>
          )}
          <ChevronIcon up={panelOpen} />
        </button>
      </div>

      {panelOpen && (
        <FilterPanel
          id={panelId}
          filters={filters}
          onToggleGenre={toggleGenre}
          onYear={setYear}
          onClear={clearFilters}
          hasFilters={hasFilters}
          isCompact={isCompact}
        />
      )}

      {/* Filters that are on, each removable, and Clear filters */}
      {!panelOpen && genreYearCount > 0 && (
        <div role="group" aria-label="Filters on" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: isCompact ? 16 : 20 }}>
          {filters.genres.map(g => <ActiveChip key={g} label={g} onRemove={() => toggleGenre(g)} />)}
          {yearLabel && <ActiveChip label={yearLabel} onRemove={() => updateParams({ from: null, to: null })} />}
          <button type="button" onClick={clearFilters} style={{
            minHeight: 36, padding: '0 12px', borderRadius: 999, cursor: 'pointer', background: 'transparent', border: 'none',
            fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, textDecoration: 'underline', textUnderlineOffset: 3,
          }}>Clear filters</button>
        </div>
      )}

      {/* ── Heading + count, over a knot rule ── */}
      <div style={{ marginBottom: isCompact ? 22 : 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
            <h2 ref={headingRef} tabIndex={-1} style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0, outline: 'none',
              textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{activeMode.label}</h2>
          </div>
          <div aria-live="polite" style={{
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
          }}>
            {firstLoad ? (
              <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Consulting the runes…</span>
            ) : status === 'error' ? null : (
              <span>Showing <span style={{ color: activeColor, fontWeight: 700 }}>{items.length.toLocaleString()}</span>{ended && items.length ? ' · all' : ''}</span>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        {(firstLoad || loadingMore) && <AniListBusyNote style={{ marginTop: 14 }} />}
      </div>

      {/* ── First load failed ── */}
      {status === 'error' && (
        <ErrorNotice message="Couldn't load these titles from AniList." onRetry={retryFirst} />
      )}

      {/* ── Grid ── */}
      {(firstLoad || items.length > 0) && (
        <div ref={gridRef} aria-busy={firstLoad || loadingMore} style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
          gap: isCompact ? '18px 10px' : '28px 18px',
          marginBottom: 32,
        }}>
          {firstLoad && !items.length
            ? Array.from({ length: isCompact ? 12 : 24 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)
          }
        </div>
      )}

      {/* ── Nothing for this combination ── */}
      {status === 'idle' && ended && items.length === 0 && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(38,26,19,0.5), rgba(26,18,14,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <ShieldEmblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No sagas are sung beneath these rafters.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
            No titles found for this combination
          </div>
          {hasFilters && (
            <button type="button" onClick={clearFilters} style={{
              minHeight: 44, padding: '0 22px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55`,
            }}>Clear filters</button>
          )}
        </div>
      )}

      {/* ── Show more / its error / the end ── */}
      {(status === 'idle' || loadingMore) && !ended && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0 56px' }}>
          {items.length === 0 && (
            <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, textAlign: 'center' }}>
              Nothing with a cover on the first pages yet.
            </div>
          )}
          <ShowMoreButton onClick={showMore} busy={loadingMore} isCompact={isCompact} />
        </div>
      )}
      {status === 'moreError' && (
        <ErrorNotice compact message="Couldn't load more titles." onRetry={showMore} style={{ margin: '0 0 56px' }} />
      )}
      {status === 'idle' && ended && items.length > 0 && (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
          padding: '28px 0 64px', textAlign: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
            <ShieldEmblem size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
            <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
          </div>
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
            Here ends the saga.
          </div>
        </div>
      )}

      {farDown && <BackToTop onClick={backToTop} isCompact={isCompact} />}
    </div>
  )
}
