// Your own tags and moods on list entries (stored as `customTags`).

// Offered as one-tap suggestions in every realm.
export const MOOD_PRESETS = [
  'cosy', 'cried', 'hype', 'rewatch-worthy', 'mind-bending', 'comfort',
  'dark', 'funny', 'slow burn', 'wholesome', 'tense', 'romantic',
]

export const MAX_TAGS = 30
export const MAX_TAG_LENGTH = 50

/** Trims, collapses spaces and lowercases a tag; '' if nothing is left. */
export function normaliseTag(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, MAX_TAG_LENGTH)
}

/** Adds a tag to a list (no duplicates, capped). Returns a new array. */
export function addTag(tags, raw) {
  const t = normaliseTag(raw)
  const list = Array.isArray(tags) ? tags : []
  if (!t || list.includes(t) || list.length >= MAX_TAGS) return list
  return [...list, t]
}

/** Every tag used in a list of entries, most used first. */
export function collectTags(entries) {
  const counts = new Map()
  for (const e of entries || []) {
    for (const raw of e?.customTags || []) {
      const t = normaliseTag(raw)
      if (t) counts.set(t, (counts.get(t) || 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t)
}

/** Suggestions for an input: your own tags first, then the mood presets. */
export function tagSuggestions(entries, current = [], query = '') {
  const q = normaliseTag(query)
  const own = collectTags(entries)
  const seen = new Set(current.map(normaliseTag))
  const out = []
  for (const t of [...own, ...MOOD_PRESETS]) {
    if (seen.has(t)) continue
    if (q && !t.includes(q)) continue
    seen.add(t)
    out.push(t)
  }
  return out
}

/** True when the entry carries the tag (case-insensitive). */
export function hasTag(entry, tag) {
  const t = normaliseTag(tag)
  return (entry?.customTags || []).some(x => normaliseTag(x) === t)
}
