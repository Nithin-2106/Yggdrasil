// Every name a list entry carries (the stored title plus any romaji,
// English, native, original or alternative titles), for My List's title
// filter. Matching itself is the app-wide matcher in searchRank.js.
import { matchesQuery } from './searchRank'

const FIELDS = ['title', 'romajiTitle', 'englishTitle', 'nativeTitle', 'originalTitle', 'original_name', 'original_title']
const LISTS = ['altTitles', 'alternativeTitles', 'synonyms']

export function entryTitles(entry) {
  if (!entry) return []
  const out = []
  for (const k of FIELDS) if (typeof entry[k] === 'string' && entry[k].trim()) out.push(entry[k])
  for (const k of LISTS) {
    const v = entry[k]
    if (Array.isArray(v)) for (const t of v) if (typeof t === 'string' && t.trim()) out.push(t)
  }
  return [...new Set(out)]
}

/** Does the entry match what was typed in My List's filter? */
export function entryMatchesQuery(entry, query) {
  return matchesQuery(query, entryTitles(entry))
}
