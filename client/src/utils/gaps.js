// The gap check for Alfheim and Valhalla: sequels you haven't added, earlier
// parts you skipped, and totals that changed on AniList after you saved them.
// Uses batched AniList requests (25 titles each), kept in memory only.
import { anilistFetchCached } from './anilistClient'

const QUERY = `
  query ($ids: [Int]) {
    Page(perPage: 25) {
      media(id_in: $ids) {
        id type format status episodes chapters
        nextAiringEpisode { episode }
        relations { edges { relationType(version: 2) node {
          id type format status episodes chapters countryOfOrigin genres
          title { romaji english userPreferred }
          coverImage { medium large }
          startDate { year month }
        } } }
      }
    }
  }
`
const BATCH = 25
const SKIP_FORMATS = new Set(['MUSIC', 'NOVEL'])
const titleOf = m => m?.title?.english || m?.title?.userPreferred || m?.title?.romaji || 'Untitled'
const progressOf = e => e?.episodes?.current ?? e?.chapters?.current ?? 0
const storedTotal = e => e?.episodes?.total ?? e?.chapters?.total ?? null

const node = n => ({
  id: n.id, type: n.type, format: n.format, status: n.status,
  title: titleOf(n), cover: n.coverImage?.large || n.coverImage?.medium || '',
  year: n.startDate?.year ?? null, episodes: n.episodes ?? null, chapters: n.chapters ?? null,
  countryOfOrigin: n.countryOfOrigin || '', genres: n.genres || [],
})

/**
 * entries: the realm's list. onProgress(done, total) is called per batch.
 * Resolves { nextUp, skipped, totals, checked, failed }.
 *  nextUp:  [{ entry, node }]  a sequel of something you finished, not in your list
 *  skipped: [{ entry, node }]  an earlier part of something you're on, not in your list
 *  totals:  [{ entry, oldTotal, newTotal, newSince }]  AniList's total differs
 */
export async function findGaps(entries, { onProgress, signal } = {}) {
  const withId = (entries || []).filter(e => Number.isInteger(Number(e.anilistId)) && e.anilistId != null)
  const inList = new Set(withId.map(e => Number(e.anilistId)))
  const byId = new Map(withId.map(e => [Number(e.anilistId), e]))
  const ids = [...byId.keys()]
  const media = new Map()
  let failed = 0
  for (let i = 0; i < ids.length; i += BATCH) {
    if (signal?.aborted) break
    const chunk = ids.slice(i, i + BATCH)
    const data = await anilistFetchCached(QUERY, { ids: chunk }, { ttl: 30 * 60 * 1000 }).catch(() => null)
    if (!data?.Page?.media) failed += chunk.length
    for (const m of data?.Page?.media || []) media.set(m.id, m)
    onProgress?.(Math.min(i + BATCH, ids.length), ids.length)
  }

  if (failed && failed === ids.length) throw new Error('AniList didn’t answer')

  const nextUp = []
  const skipped = []
  const totals = []
  const seenNext = new Set()
  const seenSkip = new Set()
  for (const [id, entry] of byId) {
    const m = media.get(id)
    if (!m) continue
    for (const edge of m.relations?.edges || []) {
      const n = edge.node
      if (!n || n.type !== m.type || SKIP_FORMATS.has(n.format) || inList.has(n.id)) continue
      if (edge.relationType === 'SEQUEL' && entry.status === 'Completed' && !seenNext.has(n.id)) {
        seenNext.add(n.id)
        nextUp.push({ entry, node: node(n) })
      }
      if (edge.relationType === 'PREQUEL' && ['Watching', 'Reading', 'Completed', 'On Hold'].includes(entry.status) && !seenSkip.has(n.id)) {
        seenSkip.add(n.id)
        skipped.push({ entry, node: node(n) })
      }
    }
    const remote = m.type === 'MANGA' ? m.chapters : m.episodes
    const old = storedTotal(entry)
    const aired = m.nextAiringEpisode?.episode ? m.nextAiringEpisode.episode - 1 : null
    if (typeof remote === 'number' && remote > 0 && remote !== old) {
      totals.push({ entry, oldTotal: old, newTotal: remote, newSince: entry.status === 'Completed' && remote > progressOf(entry) })
    } else if (remote == null && aired && entry.status === 'Completed' && aired > progressOf(entry)) {
      totals.push({ entry, oldTotal: old, newTotal: null, aired, newSince: true })
    }
  }
  const byYear = (a, b) => (a.node.year ?? 9999) - (b.node.year ?? 9999)
  nextUp.sort(byYear)
  skipped.sort(byYear)
  totals.sort((a, b) => Number(b.newSince) - Number(a.newSince))
  return { nextUp, skipped, totals, checked: media.size, failed }
}
