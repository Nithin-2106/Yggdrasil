// A story's parts from AniList (Alfheim and Valhalla), for the Story map.
//
// The main story is the chain of prequels and sequels, in release order. A
// title that belongs to another (a side story, a recap) opens that title's
// story instead. Two versions of one part (a film retold as a series) share a
// place; everything else hanging off the chain is a "smaller isle".
import { hasEnded } from '../info/progress'
import { anilistFetchCached } from '../../utils/anilistClient'
import { infoHref } from '../featureTheme'
import { labelOf, nameParts, storyName } from './storyModel'

const NODE = `
  id type format status episodes chapters duration popularity seasonYear countryOfOrigin genres
  title { romaji english userPreferred }
  coverImage { medium large }
  startDate { year month day }
  nextAiringEpisode { episode }
`
const QUERY = `
  query ($ids: [Int]) {
    Page(perPage: 50) {
      media(id_in: $ids) { ${NODE} relations { edges { relationType(version: 2) node { ${NODE} relations { edges { relationType(version: 2) node { id type format } } } } } } }
    }
  }
`
const TTL = 6 * 60 * 60 * 1000
const MAX_STEPS = 14
const MAX_CHAIN = 60

const CHAIN = new Set(['PREQUEL', 'SEQUEL'])
const SIDE = { SIDE_STORY: 'Side story', SPIN_OFF: 'Spin-off', SUMMARY: 'Recap', COMPILATION: 'Recap', ALTERNATIVE: 'Another telling', PARENT: 'Main story', CONTAINS: 'Side story' }
const FORMATS = { TV: 'TV', TV_SHORT: 'TV short', MOVIE: 'Film', SPECIAL: 'Special', OVA: 'OVA', ONA: 'Web series', MANGA: 'Manga', ONE_SHOT: 'One shot', NOVEL: 'Novel' }

const edgesOf = m => (m?.relations?.edges || []).filter(e => e?.node && e.node.format !== 'MUSIC')
const kin = m => edgesOf(m).filter(e => e.node.type === m.type && e.node.format !== 'NOVEL')
const started = m => { const d = m.startDate || {}; return (d.year ?? 9999) * 10000 + (d.month ?? 12) * 100 + (d.day ?? 31) }
const byDate = (a, b) => started(a) - started(b) || a.id - b.id
const titleOf = m => m.title?.english || m.title?.userPreferred || m.title?.romaji || 'Untitled'

/** Whether a title page's own AniList data says there is a story to map. */
export const hasStory = media => kin({ type: media?.type, ...media }).some(e => CHAIN.has(e.relationType) || SIDE[e.relationType])

// Where the chain goes from a title. A side title's own sequels are no part of it
const linksOf = (m, root) => (!root && isPartOf(m) ? [] : kin(m).filter(e => CHAIN.has(e.relationType)).map(e => e.node))

/** Reads the chain outwards from a title, two steps at a time: Map(id → media with relations). */
async function walk(id, load) {
  const seen = new Map()
  let next = [id]
  for (let step = 0; step < MAX_STEPS && next.length && seen.size < MAX_CHAIN; step++) {
    // Part of a story is still worth drawing; nothing at all is a failure
    const got = await load(next).catch(err => { if (!step) throw err })
    if (!got) break
    got.forEach(m => seen.set(m.id, m))
    const near = got.flatMap(m => linksOf(m, m.id === id))
    next = [...new Set([...near, ...near.flatMap(m => linksOf(m))].map(n => n.id))].filter(x => !seen.has(x)).slice(0, 50)
  }
  return seen
}
// AniList marks what belongs to a bigger title with PARENT
const parentsOf = m => kin(m).filter(e => e.relationType === 'PARENT').map(e => e.node)
const isPartOf = m => parentsOf(m).length > 0

const minutes = m => (m.episodes || 1) * (m.duration || 24)
// A short extra at the end of the chain isn't a step of the story, but one that
// links two seasons is
function trimEnds(chain, rootId) {
  const kept = new Map(chain.map(m => [m.id, m]))
  for (let changed = true; changed;) {
    changed = false
    for (const m of kept.values()) {
      const links = kin(m).filter(e => CHAIN.has(e.relationType) && kept.has(e.node.id)).length
      const extra = m.format === 'OVA' || (['SPECIAL', 'ONA', 'TV_SHORT'].includes(m.format) && m.status !== 'NOT_YET_RELEASED' && minutes(m) < 30)
      if (extra && links < 2 && kept.size > 1 && m.id !== rootId) { kept.delete(m.id); changed = true }
    }
  }
  return kept
}

// AniList's own "no image" picture is no cover
const coverOf = m => { const src = m.coverImage?.large || m.coverImage?.medium || ''; return /\/default\.(jpg|png)$/.test(src) ? '' : src }

const length = m => {
  if (m.status === 'NOT_YET_RELEASED') return ''
  if (m.type === 'MANGA') return m.chapters ? `${m.chapters} ${m.chapters === 1 ? 'chapter' : 'chapters'}` : ''
  if (m.format === 'MOVIE' || m.episodes === 1) return m.duration ? `${m.duration >= 60 ? `${Math.floor(m.duration / 60)}h ` : ''}${m.duration % 60 ? `${m.duration % 60}m` : ''}`.trim() : ''
  return m.episodes ? `${m.episodes} episodes` : ''
}

function shape(m, name, kind) {
  const realm = m.type === 'MANGA' ? 'manga' : 'anime'
  const title = titleOf(m)
  // A side story with the main one's name is no "Season 1" of it
  const own = name ? labelOf(title, name) : title
  const units = m.type === 'MANGA' ? m.chapters : m.episodes
  return {
    key: `${realm}:${m.id}`, id: m.id, realm, title, label: kind && own === 'Season 1' ? title : own, kind,
    cover: coverOf(m),
    meta: [FORMATS[m.format], m.startDate?.year ?? m.seasonYear, length(m)].filter(Boolean).join(' · '),
    n: units || (m.format === 'MOVIE' ? 1 : null), mins: m.duration || 0, out: m.status !== 'NOT_YET_RELEASED', ongoing: !hasEnded(m.status),
    // Episodes out so far, while a season is running
    avail: m.nextAiringEpisode?.episode ? m.nextAiringEpisode.episode - 1 : null,
    href: infoHref(realm, m.id),
    item: { id: m.id, title, cover: coverOf(m), format: m.format, episodes: m.episodes, chapters: m.chapters, year: m.startDate?.year ?? m.seasonYear ?? null, genres: m.genres || [], countryOfOrigin: m.countryOfOrigin },
  }
}

/** The map of a walked story: { name, origin, parts: [[either, or]], side }. */
export function buildStory(seen, rootId) {
  const root = seen.get(rootId)
  if (!root) return null
  const chain = trimEnds([...seen.values()].filter(m => m.type === root.type && (m.id === rootId || !isPartOf(m))), rootId)
  const main = [...chain.values()].sort(byDate)
  const name = storyName(main.map(m => ({ title: titleOf(m), popularity: m.popularity || 0, film: m.format === 'MOVIE' })))

  // Two versions of one part stand together
  const parts = [], placed = new Map()
  for (const m of main) {
    const twin = kin(m).find(e => e.relationType === 'ALTERNATIVE' && placed.has(e.node.id))
    if (twin) { placed.get(twin.node.id).push(m); placed.set(m.id, placed.get(twin.node.id)) }
    else { const p = [m]; parts.push(p); placed.set(m.id, p) }
  }

  const side = new Map(), across = new Map()
  let origin = null
  for (const m of [...main, ...[...seen.values()].filter(x => x.type === root.type && !chain.has(x.id))]) {
    if (!chain.has(m.id)) side.set(m.id, { m, kind: side.get(m.id)?.kind || (isPartOf(m) ? 'Side story' : 'Extra') })
    else for (const { relationType: rel, node } of edgesOf(m)) {
      if (node.format === 'NOVEL') continue
      if (node.type !== root.type) {
        if (rel === 'SOURCE' && !origin) origin = node
        if (rel === 'ADAPTATION' && !across.has(node.id)) across.set(node.id, node)
      } else if (SIDE[rel] && !chain.has(node.id)) side.set(node.id, { m: node, kind: SIDE[rel] })
    }
  }
  const other = root.type === 'ANIME' ? 'The manga, in Valhalla' : 'The anime, in Alfheim'
  const best = [...across.values()].filter(n => n.id !== origin?.id).sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0]
  if (parts.length < 2 && !side.size) return null
  return {
    name,
    origin: origin && { ...shape(origin, null, other), label: origin.type === 'MANGA' ? 'The manga' : 'The anime', abroad: true },
    parts: nameParts(parts.map(p => p.map(m => shape(m, main.length > 1 ? name : null)))),
    side: [
      ...(best ? [{ ...shape(best, null, other), abroad: true, popularity: Infinity }] : []),
      ...[...side.values()].sort((a, b) => byDate(a.m, b.m)).map(({ m, kind }) => ({ ...shape(m, name, kind), popularity: m.popularity || 0 })),
    ],
  }
}

const loadMedia = ids => anilistFetchCached(QUERY, { ids }, { ttl: TTL }).then(d => {
  if (!d) throw new Error('AniList couldn’t be reached')
  return d.Page?.media || []
})

/** The story a title belongs to; null when it stands alone. Rejects when AniList can't be reached. */
export async function fetchStory(rawId, load = loadMedia) {
  let id = Number(rawId)
  if (!(id > 0)) return null
  let first = (await load([id]))?.find(m => m.id === id)
  if (!first) return null
  const been = new Set([id])
  // A side story belongs on its main story's map, unless it is a spin-off
  // with seasons of its own
  for (let hop = 0; hop < 4; hop++) {
    // (nor does a film that retells a season, with nothing before it, stand alone)
    const retold = first.format !== 'MOVIE' || kin(first).some(e => e.relationType === 'PREQUEL') ? [] : kin(first).filter(e => e.relationType === 'ALTERNATIVE' && e.node.popularity > first.popularity).map(e => e.node)
    const up = [...parentsOf(first), ...retold].filter(p => !been.has(p.id)).sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0]
    const parent = up && (await load([up.id]).catch(() => []))?.find(m => m.id === up.id)
    if (!parent) break
    const spin = kin(parent).some(e => e.node.id === first.id && e.relationType === 'SPIN_OFF')
    if (spin && kin(first).some(e => CHAIN.has(e.relationType))) break
    first = parent
    id = parent.id
    been.add(id)
  }
  return buildStory(await walk(id, load), id)
}
