// Personal recommendations (the Oracle's picks), built from your own ratings:
// AniList's and TMDB's "people who liked this also liked" lists for the titles
// you rated highest, weighted by how much you liked each, nudged towards the
// genres you rate above your average and away from the ones you drop.
import { anilistFetchCached } from './anilistClient'
import { fetchRecommendations, BLOCKED_GENRES } from './tmdbSearch'

const MEDIA = `
  id type format status isAdult countryOfOrigin averageScore episodes chapters genres
  title { romaji english userPreferred }
  coverImage { extraLarge large medium }
  startDate { year }
`
const QUERY = `
  query ($ids: [Int]) {
    Page(perPage: 10) {
      media(id_in: $ids) {
        id type
        recommendations(sort: RATING_DESC, perPage: 8) { nodes { rating mediaRecommendation { ${MEDIA} } } }
        relations { edges { relationType(version: 2) node { ${MEDIA} } } }
      }
    }
  }
`
const titleOf = m => m?.title?.english || m?.title?.userPreferred || m?.title?.romaji || 'Untitled'
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

/** Your average rating, how far above it each genre sits, and the genres you drop. */
export function tasteProfile(entries) {
  const rated = entries.filter(e => typeof e.rating === 'number')
  const avg = mean(rated.map(e => e.rating)) ?? 7
  const sums = new Map()
  for (const e of rated) {
    for (const g of e.genres || []) {
      const s = sums.get(g) || { d: 0, n: 0 }
      s.d += e.rating - avg
      s.n += 1
      sums.set(g, s)
    }
  }
  const affinity = new Map([...sums].map(([g, s]) => [g, (s.d / s.n) * (s.n / (s.n + 2))]))
  const dropped = new Map()
  for (const e of entries.filter(x => x.status === 'Dropped')) for (const g of e.genres || []) dropped.set(g, (dropped.get(g) || 0) + 1)
  return { avg, affinity, dropped }
}

/** The titles to build from: your highest-rated, else your most recent finishes. */
export function pickSeeds(entries, idKey, max) {
  const usable = entries.filter(e => e[idKey] != null && ['Completed', 'Watching', 'Reading', 'On Hold'].includes(e.status))
  const { avg } = tasteProfile(entries)
  const loved = usable
    .filter(e => typeof e.rating === 'number' && e.rating >= Math.max(7, avg))
    .sort((a, b) => b.rating - a.rating || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .slice(0, max)
    .map(e => ({ entry: e, weight: clamp((e.rating - avg + 1.5) / 3, 0.35, 1.25) }))
  if (loved.length) return loved
  return usable
    .filter(e => e.status === 'Completed')
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .slice(0, Math.min(max, 6))
    .map(e => ({ entry: e, weight: 0.5 }))
}

function genreBonus(genres, profile) {
  const vals = (genres || []).map(g => profile.affinity.get(g)).filter(v => v != null)
  const bonus = vals.length ? 0.25 * clamp(mean(vals), -2, 2) : 0
  const drop = (genres || []).filter(g => (profile.dropped.get(g) || 0) >= 2).length * 0.12
  return bonus - drop
}

const shapeAniList = m => ({
  id: m.id,
  type: m.type,
  format: m.format,
  title: titleOf(m),
  cover: m.coverImage?.extraLarge || m.coverImage?.large || m.coverImage?.medium || '',
  thumb: m.coverImage?.large || m.coverImage?.medium || '',
  genres: m.genres || [],
  score: m.averageScore != null ? m.averageScore / 10 : null,
  year: m.startDate?.year ?? null,
  episodes: m.episodes ?? null,
  chapters: m.chapters ?? null,
  countryOfOrigin: m.countryOfOrigin || '',
})

/**
 * Anime and manga picks plus cross-realm links (source manga, anime
 * adaptations). lists: { anime: [...], manga: [...] }; hidden: Set of
 * "realm:id" you dismissed.
 */
export async function recommendAniList(lists, hidden = new Set(), perRealm = 12) {
  const realms = { ANIME: 'anime', MANGA: 'manga' }
  const owned = {
    anime: new Set((lists.anime || []).map(e => Number(e.anilistId)).filter(Boolean)),
    manga: new Set((lists.manga || []).map(e => Number(e.anilistId)).filter(Boolean)),
  }
  const profiles = { anime: tasteProfile(lists.anime || []), manga: tasteProfile(lists.manga || []) }
  const seeds = [
    ...pickSeeds(lists.anime || [], 'anilistId', 10).map(s => ({ ...s, realm: 'anime' })),
    ...pickSeeds(lists.manga || [], 'anilistId', 10).map(s => ({ ...s, realm: 'manga' })),
  ]
  const byId = new Map(seeds.map(s => [Number(s.entry.anilistId), s]))
  const ids = [...byId.keys()]
  const media = []
  let failed = false
  for (let i = 0; i < ids.length; i += 10) {
    const data = await anilistFetchCached(QUERY, { ids: ids.slice(i, i + 10) }, { ttl: 6 * 60 * 60 * 1000 }).catch(() => null)
    if (!data?.Page?.media) { failed = true; continue }
    media.push(...data.Page.media)
  }

  const pools = { anime: new Map(), manga: new Map() }
  const cross = new Map()
  for (const m of media) {
    const seed = byId.get(m.id)
    if (!seed) continue
    for (const node of m.recommendations?.nodes || []) {
      const r = node.mediaRecommendation
      const realm = realms[r?.type]
      if (!r || !realm || r.isAdult || r.format === 'MUSIC' || r.format === 'NOVEL') continue
      if (owned[realm].has(r.id) || hidden.has(`${realm}:${r.id}`)) continue
      const votes = Math.max(0, node.rating || 0)
      const strength = 0.4 + Math.min(1, Math.log10(1 + votes) / 2.5)
      const add = seed.weight * strength
      const cur = pools[realm].get(r.id) || { item: shapeAniList(r), score: 0, because: [] }
      cur.score += add
      cur.because.push({ title: seed.entry.title, add })
      pools[realm].set(r.id, cur)
    }
    // The same story in the other realm.
    for (const edge of m.relations?.edges || []) {
      const n = edge.node
      const realm = realms[n?.type]
      if (!n || !realm || realm === seed.realm || n.isAdult || n.format === 'NOVEL' || n.format === 'MUSIC') continue
      if (!['SOURCE', 'ADAPTATION'].includes(edge.relationType)) continue
      if (owned[realm].has(n.id) || hidden.has(`${realm}:${n.id}`) || cross.has(n.id)) continue
      cross.set(n.id, {
        item: shapeAniList(n),
        realm,
        reason: realm === 'manga' ? 'Read the story behind' : 'Watch the anime of',
        seedTitle: seed.entry.title,
        seedCover: seed.entry.coverImage,
        seedRealm: seed.realm,
        score: seed.weight,
      })
    }
  }

  const finish = realm => [...pools[realm].values()]
    .map(c => {
      const quality = c.item.score != null ? (c.item.score - 7) / 10 : 0
      const top = c.because.sort((a, b) => b.add - a.add)[0]
      return { ...c, realm, total: c.score + genreBonus(c.item.genres, profiles[realm]) + quality, seedTitle: top?.title, seeds: c.because.length }
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, perRealm)

  return {
    anime: finish('anime'),
    manga: finish('manga'),
    cross: [...cross.values()].sort((a, b) => b.score - a.score).slice(0, 10),
    seeds: { anime: seeds.filter(s => s.realm === 'anime').length, manga: seeds.filter(s => s.realm === 'manga').length },
    failed,
  }
}

const DRAMA_LANGS = new Set(['ko', 'zh', 'cn', 'ja'])

/** Drama and film picks from TMDB recommendations of your top-rated titles. */
export async function recommendDramas(list, hidden = new Set(), perRealm = 12) {
  const owned = new Set((list || []).map(e => `${e.tmdbKind || 'tv'}:${e.tmdbId}`))
  const seeds = pickSeeds(list || [], 'tmdbId', 6)
  const pool = new Map()
  let failed = 0
  for (const s of seeds) {
    const kind = s.entry.tmdbKind === 'movie' ? 'movie' : 'tv'
    const results = await fetchRecommendations(kind, s.entry.tmdbId).catch(() => { failed++; return [] })
    for (const r of results) {
      const k = r.media_type === 'movie' || r.media_type === 'tv' ? r.media_type : kind
      const key = `${k}:${r.id}`
      if (owned.has(key) || hidden.has(`drama:${key}`)) continue
      if (!DRAMA_LANGS.has(String(r.original_language || '').toLowerCase())) continue
      if ((r.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) continue
      const cur = pool.get(key) || { item: { ...r, kind: k }, score: 0, because: [] }
      const add = s.weight * (0.6 + (Number(r.vote_average) || 0) / 20)
      cur.score += add
      cur.because.push({ title: s.entry.title, add })
      pool.set(key, cur)
    }
  }
  const items = [...pool.entries()].map(([key, c]) => {
    const top = c.because.sort((a, b) => b.add - a.add)[0]
    return { key, realm: 'drama', item: c.item, total: c.score + Math.min(0.3, (Number(c.item.popularity) || 0) / 500), seedTitle: top?.title, seeds: c.because.length }
  }).sort((a, b) => b.total - a.total).slice(0, perRealm)
  return { items, seeds: seeds.length, failed: failed > 0 && failed === seeds.length }
}
