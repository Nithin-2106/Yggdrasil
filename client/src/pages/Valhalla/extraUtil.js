// Small helpers shared by Valhalla's newer pages (characters,
// people): the reader's 18+ choice, roles.
import { readAdult } from '../../utils/adultPref'
import { getCover } from '../../utils/anilistSearch'

/** What the reader may see: adult titles unless they chose to leave them out, and only ones with a cover. `mediaOf` finds an item's title. */
export function visibleMedia(list, mediaOf = m => m) {
  const adult = readAdult() !== 'no'
  const seen = new Set()
  return (list || []).filter(item => {
    const m = mediaOf(item)
    if (!m || seen.has(m.id)) return false
    if (m.isAdult && !adult) return false
    if (!getCover(m)) return false
    seen.add(m.id)
    return true
  })
}

/** A staff role grouped as Story / Art / Story and art / Other. */
export function roleGroup(role) {
  const r = String(role || '')
  const story = /story|original (creator|work|author|concept|plan)|^original$|writer|script/i.test(r)
  const art = /\bart\b|artist|illustrat/i.test(r)
  if (story && art) return 'Story and art'
  if (story) return 'Story'
  if (art) return 'Art'
  return 'Other'
}

/** "Story" and "Art" for the same title merge into "Story and art". */
export function mergeRoles(groups) {
  const set = new Set(groups)
  if (set.has('Story and art') || (set.has('Story') && set.has('Art'))) return 'Story and art'
  if (set.has('Story')) return 'Story'
  if (set.has('Art')) return 'Art'
  return 'Other'
}
