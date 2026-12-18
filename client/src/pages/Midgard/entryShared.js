// Helpers shared by the Info page and the add/edit entry modal.
// Kept out of the .jsx files so those only export components (fast refresh).
import { detectDramaType } from '../../utils/tmdbSearch'
import { C, STATUS_COLOR } from './theme'
import { ratingColor } from '../../utils/display'

export const API = '/api/media/drama'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Watching':      { color: STATUS_COLOR.Watching,         rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,        rune: 'ᚲ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,          rune: 'ᛞ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'], rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],       rune: 'ᛁ' },
}
export const STATUSES = Object.keys(STATUS_CONFIG)

// Editable in the modal so a mis-detected origin or format can be corrected
export const DRAMA_TYPES = [
  { key: 'Kdrama', label: 'Korean' },
  { key: 'Cdrama', label: 'Chinese' },
  { key: 'Jdrama', label: 'Japanese' },
]
export const FORMATS = ['Series', 'Movie', 'Special']

// How a drama type reads on badges: "Korean" (or "KR" in `compact` corners,
// where the full word would collide with an adjacent badge).
const TYPE_SHORT = { Kdrama: 'KR', Cdrama: 'CN', Jdrama: 'JP' }
export function typeLabel(type, compact = false) {
  if (compact) return TYPE_SHORT[type] || type
  return DRAMA_TYPES.find(t => t.key === type)?.label || type
}

// Today as the date inputs store it ('YYYY-MM-DD', local calendar day)
export function todayInputDate() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Shared detection; the backend enum has no generic 'Drama', so fall back to Kdrama.
export function detectType(item) {
  const type = detectDramaType(item)
  return type === 'Drama' ? 'Kdrama' : type
}

// The user's own score, on the colour scale every realm shares
export function myRatingColor(r) {
  if (!r) return C.textDim
  return ratingColor(r) || C.textDim
}

// Episode progress for display. `hasTotal` is false when the total is
// unknown (null/0) — callers then show "EP n" / "n / ?" without a bar.
export function episodeProgress(episodes) {
  const current = Number(episodes?.current) || 0
  const total   = Number(episodes?.total) || 0
  const hasTotal = total > 0
  return {
    current,
    total: hasTotal ? total : null,
    hasTotal,
    show: hasTotal || current > 0,
    pct: hasTotal ? Math.min(100, (current / total) * 100) : null,
  }
}

// ── Navigation ────────────────────────────────────────────────────────────────
// Location state carried by every navigation made inside Midgard. The Info
// page's Back only steps back through history when its entry has this flag
// (i.e. the previous page was a Midgard page); otherwise it goes to the
// Midgard Dashboard instead of leaving the realm.
export const MID_NAV = { midgard: true }

// Relative link target for a drama's Info page (keeps the realm's path).
// Films carry `&kind=movie`; no kind means a series.
export const infoPath = (id, kind = 'tv') =>
  `?page=Info&id=${encodeURIComponent(id)}${kind === 'movie' ? '&kind=movie' : ''}`

// ── Series vs film ────────────────────────────────────────────────────────────
// TMDB keeps films and series in separate id ranges. Entries saved before
// films existed have no tmdbKind: they are series.
export const kindOf = entry => (entry?.tmdbKind === 'movie' ? 'movie' : 'tv')
export const normKind = kind => (kind === 'movie' ? 'movie' : 'tv')
// Key for "is this title in my list?" lookups
export const listKey = (kind, id) => `${normKind(kind)}:${id}`

// A TMDB list item's title / first date, whichever kind it is
export const itemTitle = item => item?.name || item?.title || item?.original_name || item?.original_title || ''
export const itemDate  = item => item?.first_air_date || item?.release_date || ''
export const itemYear  = item => {
  const y = parseInt(itemDate(item).slice(0, 4), 10)
  return Number.isFinite(y) ? y : null
}

// ── TMDB image sizes ──────────────────────────────────────────────────────────
// Small cards and rails use w185/w342; only the Info hero uses w500 and up.
const TMDB_IMG = 'https://image.tmdb.org/t/p'
export const tmdbImg = (path, size = 'w342') => (path ? `${TMDB_IMG}/${size}${path}` : '')

// Stored covers are often full w500 TMDB URLs: rewrite them to a smaller size
// for thumbnails. Custom (non-TMDB) covers are returned unchanged.
export function sizedCover(url, size = 'w342') {
  if (typeof url !== 'string' || !url.includes('image.tmdb.org/t/p/')) return url
  return url.replace(/\/t\/p\/[^/]+\//, `/t/p/${size}/`)
}

// ── Text matching ─────────────────────────────────────────────────────────────
// Lowercase, strip diacritics, turn punctuation into spaces and collapse them:
// "Hotel Del Luna!" and "hotel del-luna" both fold to "hotel del luna".
export function foldText(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

// Does a list entry match a typed filter? Checks the stored title and any
// original-language names the entry carries, ignoring case, accents and
// punctuation (spaces too, so "hoteldelluna" still finds it).
export function entryMatches(entry, query) {
  const q = foldText(query)
  if (!q) return true
  const qTight = q.replace(/ /g, '')
  const names = [
    entry?.title, entry?.originalTitle, entry?.original_name, entry?.nativeTitle,
    ...(Array.isArray(entry?.altTitles) ? entry.altTitles : []),
  ].filter(Boolean)
  return names.some(name => {
    const f = foldText(name)
    return f.includes(q) || f.replace(/ /g, '').includes(qTight)
  })
}

// ── Quick add from a poster card ─────────────────────────────────────────────
// TMDB genre ids (series and films share most of them)
const GENRE_NAMES = {
  10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 37: 'Western',
  28: 'Action', 12: 'Adventure', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War',
}

// Origin country first (KR → Kdrama, CN/TW/HK → Cdrama, JP → Jdrama), then
// the shared language-based detection.
export function typeFromOrigin(item) {
  const countries = (item?.origin_country || []).map(c => String(c).toUpperCase())
  if (countries.includes('KR')) return 'Kdrama'
  if (['CN', 'TW', 'HK'].some(c => countries.includes(c))) return 'Cdrama'
  if (countries.includes('JP')) return 'Jdrama'
  return detectType(item)
}

// The entry a quick "Add as …" creates for a TMDB list item
export function quickAddPayload(item, kind, status) {
  const k = normKind(kind)
  const genres = (item.genre_ids || []).map(id => GENRE_NAMES[id]).filter(Boolean)
  if (!genres.length && Array.isArray(item.genres)) genres.push(...item.genres.map(g => g.name).filter(Boolean))
  const total = k === 'movie' ? 1 : (Number(item.number_of_episodes) || null)
  const payload = {
    title:        itemTitle(item),
    tmdbId:       item.id,
    tmdbKind:     k,
    coverImage:   tmdbImg(item.poster_path, 'w500'),
    status,
    type:         typeFromOrigin(item),
    format:       k === 'movie' ? 'Movie' : 'Series',
    year:         itemYear(item),
    genres,
    episodes:     { current: status === 'Completed' && total ? total : 0, total },
  }
  if (status === 'Watching') payload.dateStarted = todayInputDate()
  return payload
}

// A removed entry's data, ready to POST again (Undo)
// (pendingSync is the offline outbox's own marker, never sent back)
const SERVER_FIELDS = new Set(['_id', 'userId', 'createdAt', 'updatedAt', '__v', 'id', 'pendingSync'])
export function restorable(entry) {
  return Object.fromEntries(Object.entries(entry || {}).filter(([k, v]) => !SERVER_FIELDS.has(k) && v !== undefined))
}

// Fields a quick status change also fills in (mirrors the editor: Completed
// maxes out the episodes and dates an empty completion; Watching dates an
// empty start). Dates the user set are never overwritten.
export function statusPatch(entry, status) {
  const patch = { status }
  const today = todayInputDate()
  if (status === 'Completed') {
    const total = Number(entry?.episodes?.total) || 0
    if (total) patch.episodes = { ...(entry.episodes || {}), current: total }
    if (!entry?.dateCompleted) patch.dateCompleted = today
    if (!entry?.dateStarted) patch.dateStarted = today
  }
  if (status === 'Watching' && !entry?.dateStarted) patch.dateStarted = today
  return patch
}

// ── Progress text with seasons ───────────────────────────────────────────────
// "S2 · Ep 5/16" on a multi-season show, "Ep 5/16" otherwise, "Ep 5" with
// an unknown total; null when there is nothing to show (and for films).
export function progressLabel(entry) {
  if (kindOf(entry) === 'movie') return null
  const ep = episodeProgress(entry?.episodes)
  const s = Number(entry?.season?.current) || 0
  const multi = s > 0 && (Number(entry?.season?.total) || 0) > 1
  const epText = ep.hasTotal ? `Ep ${ep.current}/${ep.total}` : ep.current > 0 ? `Ep ${ep.current}` : null
  if (multi) return epText ? `S${s} · ${epText}` : `S${s}`
  return epText
}

// ── Air dates ─────────────────────────────────────────────────────────────────
// TMDB air dates are plain 'YYYY-MM-DD' days; compared as local calendar days.
export function localDay(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function dayDiff(isoDay) {
  if (!isoDay) return null
  const [y, m, d] = isoDay.split('-').map(Number)
  if (!y || !m || !d) return null
  const then = new Date(y, m - 1, d)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((then - today) / 86400000)
}

// "Today", "Tomorrow", "Fri" (within a week) or "12 Jan"
export function airDayLabel(isoDay) {
  const diff = dayDiff(isoDay)
  if (diff == null) return ''
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  const [y, m, d] = isoDay.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (diff > 1 && diff < 7) return date.toLocaleDateString('en-GB', { weekday: 'short' })
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// Accessible name for a poster card's link that shows the "in my list" chip
export function cardLabel(title, entry) {
  return entry ? `${title}, in your list: ${entry.status}` : title
}
