// client/src/pages/Valhalla/info/infoUtils.js
// Small pure helpers for the Info page: dates, descriptions, relation
// links and the MangaUpdates ledger's "hidden for this title" memory.
import { C, TYPE_COLOR } from '../theme'
import { infoPath } from '../links'

export function typeColor(type) { return TYPE_COLOR[type] || C.primary }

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

// AniList descriptions are HTML: keep line breaks, drop tags, decode entities
export function cleanDescription(html) {
  if (!html) return ''
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

// ── Relation card ─────────────────────────────────────────────────────────────
// Related manga link to their Valhalla Info page, anime to Alfheim's.
export function relationPath(rel) {
  if (!rel?.id) return null
  if (rel.type === 'MANGA') return infoPath(rel.id)
  if (rel.type === 'ANIME') return `/alfheim?page=Info&id=${encodeURIComponent(rel.id)}`
  return null
}

// ── Release Ledger (MangaUpdates) ─────────────────────────────────────────────
// Publishers, English licence, scanlation status and the latest releases,
// which AniList doesn't track. Loads after the page; hidden when MangaUpdates
// has no confident match, or when the reader says the match is the wrong
// series (remembered per AniList id on this device). When MangaUpdates
// can't be reached, a one-line notice offers a retry.
const MU_HIDDEN_KEY = 'val:mu:hidden'
export function readHiddenLedgers() {
  try {
    const ids = JSON.parse(window.localStorage.getItem(MU_HIDDEN_KEY) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch { return [] }
}
export function setLedgerHidden(id, hidden) {
  try {
    const rest = readHiddenLedgers().filter(x => x !== id)
    window.localStorage.setItem(MU_HIDDEN_KEY, JSON.stringify(hidden ? [...rest, id] : rest))
  } catch { /* storage blocked */ }
}
export function ledgerDate(ymd) {
  if (!ymd) return null
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
