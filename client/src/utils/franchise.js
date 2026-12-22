// Franchise view: every season, film, OVA and spin-off of a title, found by
// walking AniList's relations (one request per step outwards, at most 4).
import { anilistFetchCached } from './anilistClient'

const NODE = `
  id type format status episodes chapters volumes seasonYear countryOfOrigin genres
  title { romaji english userPreferred }
  coverImage { medium large }
  startDate { year month day }
`
const QUERY = `
  query ($ids: [Int]) {
    Page(perPage: 50) {
      media(id_in: $ids) {
        ${NODE}
        relations { edges { relationType(version: 2) node { id type format } } }
      }
    }
  }
`

// Followed outwards: the main line and its side stories.
const FOLLOW = new Set(['PREQUEL', 'SEQUEL', 'PARENT', 'SIDE_STORY'])
// Shown but not followed further (they open whole other franchises).
const SHOW_ONLY = new Set(['SPIN_OFF', 'ALTERNATIVE'])
// The same story in the other realm.
const CROSS = new Set(['ADAPTATION', 'SOURCE'])
const SKIP_FORMATS = new Set(['MUSIC'])
const MAX_NODES = 40
const MAX_STEPS = 4

const titleOf = m => m?.title?.english || m?.title?.userPreferred || m?.title?.romaji || 'Untitled'
const startKey = m => {
  const s = m?.startDate || {}
  return (s.year ?? 9999) * 10000 + (s.month ?? 12) * 100 + (s.day ?? 31)
}

/**
 * Resolves { items, cross } for an AniList id, or null when AniList can't be
 * reached. items: same-type entries in release order (the title itself
 * included, marked `isSelf`); cross: the adaptation or source in the other
 * type (anime ↔ manga).
 */
export async function fetchFranchise(rootId) {
  const id = Number(rootId)
  if (!Number.isInteger(id)) return null
  const seen = new Map() // id -> media
  const relationOf = new Map([[id, 'SELF']])
  const crossIds = new Map()
  let frontier = [id]
  let rootType = null

  for (let step = 0; step < MAX_STEPS && frontier.length; step++) {
    const data = await anilistFetchCached(QUERY, { ids: frontier }, { ttl: 6 * 60 * 60 * 1000 })
      .catch(() => null)
    const media = data?.Page?.media
    if (!media) { if (step === 0) return null; break }
    const next = []
    for (const m of media) {
      seen.set(m.id, m)
      if (m.id === id) rootType = m.type
      // Spin-offs and alternatives are shown, but what they link to isn't
      if (relationOf.get(m.id) !== 'SELF' && !FOLLOW.has(relationOf.get(m.id))) continue
      for (const edge of m.relations?.edges || []) {
        const n = edge.node
        const rel = edge.relationType
        if (!n || SKIP_FORMATS.has(n.format)) continue
        if (CROSS.has(rel) && n.type !== (rootType || m.type)) {
          if (!crossIds.has(n.id)) crossIds.set(n.id, rel)
          continue
        }
        if (n.type !== (rootType || m.type)) continue
        if (!FOLLOW.has(rel) && !SHOW_ONLY.has(rel)) continue
        if (relationOf.has(n.id)) continue
        if (relationOf.size >= MAX_NODES) continue
        relationOf.set(n.id, rel)
        next.push(n.id)
      }
    }
    frontier = next.filter(x => !seen.has(x))
  }

  // Anything found but not yet fetched (the last step's edges) gets one more
  // request for its details, without following it further.
  const missing = [...relationOf.keys()].filter(x => !seen.has(x))
  const crossMissing = [...crossIds.keys()].filter(x => !seen.has(x)).slice(0, 6)
  const extra = [...missing, ...crossMissing].slice(0, 50)
  if (extra.length) {
    const data = await anilistFetchCached(QUERY, { ids: extra }, { ttl: 6 * 60 * 60 * 1000 }).catch(() => null)
    for (const m of data?.Page?.media || []) seen.set(m.id, m)
  }

  const shape = (m, relation) => ({
    id: m.id,
    type: m.type,
    format: m.format,
    status: m.status,
    title: titleOf(m),
    cover: m.coverImage?.large || m.coverImage?.medium || '',
    year: m.startDate?.year ?? m.seasonYear ?? null,
    episodes: m.episodes ?? null,
    chapters: m.chapters ?? null,
    countryOfOrigin: m.countryOfOrigin || '',
    genres: m.genres || [],
    relation,
    isSelf: m.id === id,
  })

  const items = [...relationOf.entries()]
    .map(([mid, rel]) => (seen.has(mid) ? shape(seen.get(mid), rel) : null))
    .filter(Boolean)
    .filter(x => !SKIP_FORMATS.has(x.format))
    .sort((a, b) => startKey(seen.get(a.id)) - startKey(seen.get(b.id)) || a.id - b.id)
  const cross = [...crossIds.entries()]
    .map(([mid, rel]) => (seen.has(mid) ? shape(seen.get(mid), rel) : null))
    .filter(Boolean)
    .filter(x => !SKIP_FORMATS.has(x.format) && x.format !== 'NOVEL')
    .sort((a, b) => startKey(seen.get(a.id)) - startKey(seen.get(b.id)))
  return { items, cross }
}

export const FORMAT_LABEL = {
  TV: 'TV', TV_SHORT: 'TV short', MOVIE: 'Film', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA',
  MANGA: 'Manga', ONE_SHOT: 'One-shot', NOVEL: 'Novel',
}
export const RELATION_LABEL = {
  SELF: 'This title', PREQUEL: 'Prequel', SEQUEL: 'Sequel', PARENT: 'Main story', SIDE_STORY: 'Side story',
  SPIN_OFF: 'Spin-off', ALTERNATIVE: 'Alternative', ADAPTATION: 'Adaptation', SOURCE: 'Source',
}

/** "3 of 5 done": counts Completed entries among the franchise items. */
export function franchiseProgress(items, statusOfId) {
  const counted = items.filter(i => i.relation !== 'ALTERNATIVE')
  const done = counted.filter(i => statusOfId(i.id) === 'Completed').length
  const tracked = counted.filter(i => statusOfId(i.id)).length
  return { done, tracked, total: counted.length }
}
