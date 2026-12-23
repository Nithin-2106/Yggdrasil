// Helpers shared by the Info page and the add/edit entry modal.
// Kept out of the .jsx files so those only export components (fast refresh).
import { ASIAN } from '../../utils/tmdbRules'
import { GENRE_NAME } from './tmdb'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_RUNE = {
  'Watching':      'ᚹ',
  'Completed':     'ᚲ',
  'Dropped':       'ᛞ',
  'Plan to Watch': 'ᛈ',
  'On Hold':       'ᛁ',
}
export const STATUSES = Object.keys(STATUS_RUNE)

// Editable in the modal so a mis-detected format can be corrected
export const FORMATS = ['Series', 'Movie', 'Special']

// Today as the date inputs store it ('YYYY-MM-DD', local calendar day)
export function todayInputDate() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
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
// Relative link target for a title's Info page (keeps the realm's path).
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

// ── Quick add from a poster card ─────────────────────────────────────────────
// The entry a quick "Add as …" creates for a TMDB list item
export function quickAddPayload(item, kind, status, rules = ASIAN) {
  const k = normKind(kind)
  const genres = (item.genre_ids || []).map(id => GENRE_NAME[id]).filter(Boolean)
  if (!genres.length && Array.isArray(item.genres)) genres.push(...item.genres.map(g => g.name).filter(Boolean))
  const total = k === 'movie' ? 1 : (Number(item.number_of_episodes) || null)
  const payload = {
    title:        itemTitle(item),
    tmdbId:       item.id,
    tmdbKind:     k,
    coverImage:   tmdbImg(item.poster_path, 'w500'),
    status,
    ...rules.entryFields(item, k),
    year:         itemYear(item),
    genres,
    episodes:     { current: status === 'Completed' && total ? total : 0, total },
  }
  if (status === 'Watching') payload.dateStarted = todayInputDate()
  return payload
}

// A removed entry's data, ready to POST again (Undo)
// (pendingSync is the offline outbox's own marker, never sent back).
// createdAt goes back, so the entry keeps its place in the "Added" order.
const SERVER_FIELDS = new Set(['_id', 'userId', 'updatedAt', '__v', 'id', 'pendingSync'])
export function restorable(entry) {
  return Object.fromEntries(Object.entries(entry || {}).filter(([k, v]) => !SERVER_FIELDS.has(k) && v !== undefined))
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
