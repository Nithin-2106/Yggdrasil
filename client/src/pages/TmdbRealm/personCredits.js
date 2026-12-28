// What a person worked on, from TMDB's list of every single credit
import { itemDate } from './entryShared'

/** One row per title: { key, kind, item, parts: [who they played], jobs, episodes }, cast and crew merged. */
function buildCredits(person) {
  const cc = person?.combined_credits || {}
  const byKey = new Map()
  const add = (c, list, role) => {
    if (!c || c.adult || c.id == null) return
    const kind = c.media_type === 'movie' ? 'movie' : c.media_type === 'tv' ? 'tv' : null
    if (!kind) return
    const key = `${kind}:${c.id}`
    let row = byKey.get(key)
    if (!row) {
      row = { key, kind, item: c, parts: [], jobs: [], cast: false, episodes: 0 }
      byKey.set(key, row)
    }
    if (list === 'parts') row.cast = true
    if (role && !row[list].includes(role)) row[list].push(role)
    if (c.episode_count) row.episodes = Math.max(row.episodes, c.episode_count)
  }
  for (const c of cc.cast || []) add(c, 'parts', c.character?.trim())
  for (const c of cc.crew || []) add(c, 'jobs', c.job || c.department)
  return [...byKey.values()]
}

// Talk shows, news and reality TV, where people are themselves
const SHOWS = new Set([10767, 10763, 10764])
const SELF = /^(self|himself|herself|themselves)\b/i

function groupOf({ kind, item, cast, parts }) {
  if (!cast) return 'Behind the camera'
  if ((item.genre_ids || []).some(g => SHOWS.has(g)) || (parts.length > 0 && parts.every(p => SELF.test(p)))) return 'Shows and appearances'
  return kind === 'movie' ? 'Films' : 'Series'
}

// "Self - Guest" → "As themselves, guest"
const partName = p => (SELF.test(p) ? p.replace(SELF, 'As themselves').replace(/ [-–] (\S+)/, (_, what) => `, ${what.toLowerCase()}`) : p)

function rolesOf({ cast, parts, jobs }) {
  const work = jobs.slice(0, 2).join(', ')
  return cast ? [{ name: parts.slice(0, 2).map(partName).join(', '), kind: work }] : [{ name: work || 'Credit' }]
}

// Appearances crowd an actor's most popular credits, but aren't what they are
// known for; nor is a title without a poster
const fameOf = row => (groupOf(row) === 'Shows and appearances' || !row.item.poster_path ? 0 : (row.item.vote_count || 0) * 0.2 + (row.item.popularity || 0))

/** The credits as rows for the tables (components/profile/works.js). toItem: the realm's card data for a title; isOurs: whether the realm lists such titles. */
export const creditWorks = (person, toItem, img, isOurs = () => true) => buildCredits(person).map(row => {
  const { kind, item } = row, card = toItem(item, kind)
  return {
    key: row.key, id: item.id, title: card.title, to: card.to,
    year: Number(itemDate(item).slice(0, 4)) || null,
    // A handful of votes says nothing
    score: item.vote_count >= 5 && item.vote_average > 0 ? item.vote_average.toFixed(1) : null,
    fame: fameOf(row), group: groupOf(row), roles: rolesOf(row), length: row.episodes || null,
    ...img(item.poster_path),
    part: { tmdbKind: kind, id: item.id, item }, foreign: !isOurs(item),
  }
})
