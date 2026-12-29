// The TMDB realms' gap check (My List → Find gaps), run by the shared GapsDialog:
//   series you finished or are on whose episode count changed on TMDB (and
//   new seasons), and films in a collection you haven't added: later parts
//   go under "Next up", earlier ones under "Skipped".
// Resolves { nextUp, skipped, totals, checked, failed }.
import { withCache } from '../../utils/apiCache'
import { safeFetch, fetchTvSlim, mapLimit } from '../../utils/tmdbSearch'
import { isoDay } from '../../utils/releaseDates'
import { kindOf, tmdbImg, itemTitle, itemDate, itemYear } from './entryShared'

const TMDB_BASE = '/api/tmdb'
const TTL = 30 * 60 * 1000
const MAX_ENTRIES = 80
const SERIES_STATUSES = new Set(['Completed', 'Watching', 'On Hold'])

// Only the collection link of a film (the Info page caches the full film)
const fetchFilmCollection = id =>
  withCache(`tmdb:movie:${id}:collection`, TTL, async () => {
    const d = await safeFetch(`${TMDB_BASE}?path=movie/${encodeURIComponent(id)}`, 8000)
    if (!d?.id) throw new Error(`Failed to load movie/${id}`)
    return { releaseDate: d.release_date || '', collection: d.belongs_to_collection?.id ?? null }
  })

/** A TMDB collection: { id, name, parts } (shared with the Story map). */
export const fetchCollection = id =>
  withCache(`tmdb:collection:${id}`, TTL, async () => {
    const d = await safeFetch(`${TMDB_BASE}?path=collection/${encodeURIComponent(id)}`, 8000)
    if (!d?.id) throw new Error(`Failed to load collection/${id}`)
    return { id: d.id, name: d.name || '', parts: Array.isArray(d.parts) ? d.parts : [] }
  })

/** Collection parts in release order; undated ones last. */
export function sortParts(parts) {
  return [...(parts || [])].sort((a, b) => {
    const da = itemDate(a), db = itemDate(b)
    if (!da && !db) return 0
    if (!da) return 1
    if (!db) return -1
    return da.localeCompare(db)
  })
}

const aborted = signal => {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

const time = v => (v ? new Date(v).getTime() || 0 : 0)

export async function runDramaGaps(entries, { onProgress, signal } = {}) {
  const list = Array.isArray(entries) ? entries : []
  const inList = new Set(list.filter(e => kindOf(e) === 'movie' && e.tmdbId != null).map(e => Number(e.tmdbId)))

  // The most recently touched titles first, capped so a long list stays quick
  const eligible = list
    .filter(e => e.tmdbId != null && (kindOf(e) === 'movie' ? e.status === 'Completed' : SERIES_STATUSES.has(e.status)))
    .sort((a, b) => time(b.updatedAt || b.createdAt) - time(a.updatedAt || a.createdAt))
  const jobs = eligible.slice(0, MAX_ENTRIES)

  const totals = []
  const filmsByCollection = new Map() // collection id -> [{ entry, releaseDate }]
  let done = 0
  onProgress?.(0, jobs.length)

  const results = await mapLimit(jobs, 2, async entry => {
    aborted(signal)
    try {
      if (kindOf(entry) === 'movie') {
        const { releaseDate, collection } = await fetchFilmCollection(entry.tmdbId)
        if (collection != null) {
          if (!filmsByCollection.has(collection)) filmsByCollection.set(collection, [])
          filmsByCollection.get(collection).push({ entry, releaseDate })
        }
        return
      }
      const tv = await fetchTvSlim(entry.tmdbId)
      const row = seriesRow(entry, tv)
      if (row) totals.push(row)
    } finally {
      done += 1
      if (!signal?.aborted) onProgress?.(done, jobs.length)
    }
  })
  aborted(signal)
  let failed = results.filter(r => r?.status === 'rejected').length
  if (failed && failed === jobs.length) throw new Error('TMDB didn’t answer')

  // One collection lookup per series of films, however many you finished
  const nextUp = []
  const skipped = []
  const collections = [...filmsByCollection.entries()]
  const colResults = await mapLimit(collections, 2, async ([colId, finished]) => {
    aborted(signal)
    const col = await fetchCollection(colId)
    const ordered = [...finished].sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'))
    // The last dated film you finished (an undated one only if none have dates)
    const dated = ordered.filter(f => f.releaseDate)
    const latest = dated.length ? dated[dated.length - 1] : ordered[ordered.length - 1]
    for (const part of sortParts(col.parts)) {
      if (inList.has(Number(part.id))) continue
      const date = itemDate(part)
      const node = {
        id: part.id,
        kind: 'movie',
        title: itemTitle(part),
        cover: tmdbImg(part.poster_path, 'w185'),
        year: itemYear(part),
        item: part,
        note: col.name || undefined,
      }
      if (!date || date > isoDay()) node.status = 'NOT_YET_RELEASED'
      // After the last one you finished: next up. Otherwise it came before a
      // film you watched, so it was skipped.
      if (!date || !latest.releaseDate || date > latest.releaseDate) {
        nextUp.push({ entry: latest.entry, node })
      } else {
        const after = ordered.find(f => f.releaseDate && f.releaseDate > date) || latest
        skipped.push({ entry: after.entry, node })
      }
    }
  })
  aborted(signal)
  failed += colResults.filter(r => r?.status === 'rejected').length

  return { nextUp, skipped, totals, checked: jobs.length, skippedForCap: eligible.length - jobs.length, failed }
}

// A series whose episode count on TMDB differs from the saved one, or with
// a season newer than the ones saved; null when nothing changed.
function seriesRow(entry, tv) {
  const seasonNo = Number(entry.season?.current) || 0
  const savedSeasons = Number(entry.season?.total) || 0
  // The newest season that has started: TMDB lists announced ones too
  const tmdbSeasons = Array.isArray(tv?.seasons)
    ? Math.max(0, ...tv.seasons.filter(s => s.air_date && s.air_date <= isoDay()).map(s => s.season_number))
    : Number(tv?.number_of_seasons) || 0
  const oldTotal = Number(entry.episodes?.total) || null
  // A tracked season counts that season's episodes; otherwise the whole show
  const season = seasonNo ? (tv?.seasons || []).find(s => s.season_number === seasonNo) : null
  const fresh = seasonNo ? (Number(season?.episode_count) || null) : (Number(tv?.number_of_episodes) || null)
  const note = savedSeasons > 0 && tmdbSeasons > savedSeasons ? `Season ${tmdbSeasons} is out` : undefined

  if (fresh && fresh !== oldTotal) {
    return {
      entry,
      oldTotal,
      newTotal: fresh,
      newSince: entry.status === 'Completed' && oldTotal != null && fresh > oldTotal,
      note,
    }
  }
  if (note) {
    // Same count for your season, but there's more of the show now
    return { entry, oldTotal, newTotal: null, aired: Number(tv?.number_of_episodes) || '?', newSince: entry.status === 'Completed', note }
  }
  return null
}
