// What a person worked on, from TMDB's list of every single credit
import { itemDate } from './entryShared'

/** One row per title: { key, kind, item, roles, episodes }, roles from cast and crew merged. */
export function buildCredits(person) {
  const cc = person?.combined_credits || {}
  const byKey = new Map()
  const add = (c, role) => {
    if (!c || c.adult || c.id == null) return
    const kind = c.media_type === 'movie' ? 'movie' : c.media_type === 'tv' ? 'tv' : null
    if (!kind) return
    const key = `${kind}:${c.id}`
    let row = byKey.get(key)
    if (!row) {
      row = { key, kind, item: c, roles: [], episodes: 0 }
      byKey.set(key, row)
    }
    if (role && !row.roles.includes(role)) row.roles.push(role)
    if (c.episode_count) row.episodes = Math.max(row.episodes, c.episode_count)
  }
  for (const c of cc.cast || []) add(c, c.character?.trim() ? `as ${c.character.trim()}` : '')
  for (const c of cc.crew || []) add(c, c.job || c.department || '')
  return [...byKey.values()]
}

/** "as Seong Gi-hun, Producer · 9 eps" */
export const partIn = ({ roles, episodes }) =>
  [roles.slice(0, 2).join(', '), episodes > 0 && `${episodes} ep${episodes === 1 ? '' : 's'}`].filter(Boolean).join(' · ') || 'Credit'

/** Newest first; undated (usually upcoming) titles at the top. */
export function byYearDesc(a, b) {
  const da = itemDate(a.item), db = itemDate(b.item)
  if (!da && db) return -1
  if (da && !db) return 1
  return db.localeCompare(da) || (b.item.popularity || 0) - (a.item.popularity || 0)
}

// Talk shows, news and reality TV crowd an actor's most popular credits;
// they still appear among all their works, just not under "Known for".
const NOT_KNOWN_FOR = new Set([10767, 10763, 10764])
const fame = r => (r.item.vote_count || 0) * 0.2 + (r.item.popularity || 0)

/** The titles most people know them from, at most 14. */
export const knownFor = credits => credits
  .filter(r => r.item.poster_path && !(r.item.genre_ids || []).some(g => NOT_KNOWN_FOR.has(g)))
  .sort((a, b) => fame(b) - fame(a))
  .slice(0, 14)
