// client/src/pages/Alfheim/info/infoUtil.js
// Pure helpers for the Info page: dates, runtime, synopsis text, where a
// related title opens, and which staff / characters / tags are shown.
import { C, FORMAT_COLOR } from '../theme'
import { infoTo } from '../infoLink'

export function formatColor(format) { return FORMAT_COLOR[format] || C.primary }

export function formatDate(iso) {
  if (!iso) return null
  // Stored dates are UTC midnight — format in UTC so they don't shift a day
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function anilistDateToString(dateObj) {
  if (!dateObj?.year) return null
  const { year, month, day } = dateObj
  if (!month) return String(year)
  return new Date(year, month - 1, day || 1)
    .toLocaleDateString('en-GB', { day: day ? '2-digit' : undefined, month: 'short', year: 'numeric' })
}

export function formatRuntime(duration, format) {
  if (!duration) return null
  return format === 'Movie' ? `${duration}m` : `${duration}m/ep`
}

// AniList descriptions are HTML: keep line breaks, drop tags, decode entities
export function cleanDescription(html) {
  if (!html) return ''
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

// ── Relation card ─────────────────────────────────────────────────────────────
// ANIME relations open in Alfheim; MANGA relations in Valhalla's Info page
export function relationTo(rel) {
  if (!rel?.id) return null
  if (rel.type === 'ANIME') return infoTo(rel.id)
  if (rel.type === 'MANGA') return `/valhalla?page=Info&id=${encodeURIComponent(rel.id)}`
  return null
}

// Roles often carry a suffix like "Script (eps 1-3)" — match on the base role
const STAFF_ROLES = ['Director', 'Series Composition', 'Character Design', 'Music', 'Original Creator', 'Script', 'Episode Director', 'Sound Director']
export function pickStaff(data) {
  return (data.staff?.edges || []).filter((e) =>
    STAFF_ROLES.includes(e.role?.replace(/\s*\(.*\)\s*$/, ''))
  ).slice(0, 8)
}

// Main characters first, then supporting, then background; at most 24
export function orderCharacters(data) {
  return [...(data.characters?.edges || [])]
    .sort((a, b) => {
      const order = { MAIN: 0, SUPPORTING: 1, BACKGROUND: 2 }
      return (order[a.role] ?? 2) - (order[b.role] ?? 2)
    })
    .slice(0, 24)
}

// Highest-ranked first
export function sortTags(data) {
  return [...(data.tags || [])].sort((a, b) => (b.rank || 0) - (a.rank || 0))
}
