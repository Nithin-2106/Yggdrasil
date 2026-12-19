// client/src/pages/Alfheim/search/searchUtil.js
// Search's format filters, the in-memory record of recent searches (for
// Back) and per-format counts (no React here)
import { detectAnimeFormat } from '../../../utils/anilistAnimeSearch'
import { C, FORMAT_COLOR } from '../theme'

export const FILTERS = [
  { label: 'All',     display: 'All',     color: C.primary },
  { label: 'Series',  display: 'Series',  color: FORMAT_COLOR.Series },
  { label: 'Movie',   display: 'Movie',   color: FORMAT_COLOR.Movie },
  { label: 'OVA',     display: 'OVA',     color: FORMAT_COLOR.OVA },
  { label: 'Special', display: 'Special', color: FORMAT_COLOR.Special },
]

export const RADIUS = 12
export const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
export const EASE = 'cubic-bezier(.16,1,.3,1)'

export function formatColor(format) { return FORMAT_COLOR[format] || C.primary }

// The last few searches stay in memory for the tab's lifetime (like
// Browse's lists), so Back from a title finds the same results, the pages
// already loaded and the format filter, and the page is tall enough for
// the scroll position to come back.
const memory = new Map() // normalized query -> { query, results, page, hasNext, activeFilter }
export const MEMORY_LIMIT = 6
export const memoryKey = q => (q || '').trim().toLowerCase().replace(/\s+/g, ' ')

export function recall(q) {
  return q ? memory.get(memoryKey(q)) || null : null
}

export function remember(entry) {
  const key = memoryKey(entry.query)
  memory.delete(key)
  memory.set(key, entry)
  if (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value)
}

// Per-format counts for the filter pill chips
export function formatCounts(results) {
  const out = { All: results.length }
  for (const item of results) {
    const f = detectAnimeFormat(item)
    out[f] = (out[f] || 0) + 1
  }
  return out
}
