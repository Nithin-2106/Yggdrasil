// Helpers shared by the Info page and the add/edit entry modal.
// Kept out of the .jsx files so those only export components (fast refresh).
import { detectDramaType } from '../../utils/tmdbSearch'
import { C, STATUS_COLOR } from './theme'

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

export function myRatingColor(r) {
  if (!r) return C.textDim
  if (r >= 8) return C.gold
  if (r >= 6) return C.primary
  if (r >= 4) return C.aurora
  return C.red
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

// Relative link target for a drama's Info page (keeps the realm's path)
export const infoPath = id => `?page=Info&id=${encodeURIComponent(id)}`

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
