// client/src/pages/Valhalla/search/searchModel.js
// Search's type filters, shared style values and small pure helpers.
import { C, TYPE_COLOR } from '../theme'

// "Load more" pages kept in the URL (?pages=), capped so a hand-edited link
// can't fire dozens of requests.
export const MAX_RESTORE_PAGES = 10

export const FILTERS = [
  { label: 'All',    display: 'All',    color: C.primary },
  { label: 'Manhwa', display: 'Manhwa', color: TYPE_COLOR.Manhwa },
  { label: 'Manga',  display: 'Manga',  color: TYPE_COLOR.Manga },
  { label: 'Manhua', display: 'Manhua', color: TYPE_COLOR.Manhua },
]

export const RADIUS = 12
export const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
export const EASE = 'cubic-bezier(.16,1,.3,1)'

export function typeColor(type) { return TYPE_COLOR[type] || C.primary }

export const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

export const NO_RECENT = { recent: [], remember: () => {}, forget: () => {}, clear: () => {} }

/** How many "Load more" pages a saved search reopens (?pages=, 1 to MAX_RESTORE_PAGES). */
export function pagesToRestore(params) {
  return Math.min(MAX_RESTORE_PAGES, Math.max(1, parseInt(params.get('pages'), 10) || 1))
}

// Adds the titles of `more` not already in `list` (AniList pages can overlap)
export function appendNew(list, more) {
  const seen = new Set(list.map(i => i.id))
  return [...list, ...more.filter(i => !seen.has(i.id))]
}

/** Results per type ("Manhwa", "Manga"…), plus All, for the filter pills. */
export function countByType(results, typeOf) {
  const out = { All: results.length }
  for (const item of results) {
    const t = typeOf(item)
    out[t] = (out[t] || 0) + 1
  }
  return out
}
