// Turns other trackers' lists into Yggdrasil entries, ready for
// POST /api/account/import. MyAnimeList ids are matched to AniList through
// AniList's idMal; AniList lists already carry AniList ids.
import { anilistFetch } from './anilistClient'
import { detectAnimeFormat, getCover as animeCover } from './anilistAnimeSearch'
import { detectMangaType, detectMangaFormat, getCover as mangaCover } from './anilistSearch'

const MEDIA_FIELDS = `
  id idMal format episodes chapters countryOfOrigin seasonYear
  startDate { year }
  title { romaji english }
  coverImage { extraLarge large }
  genres
`

const titleOf = m => m.title?.english || m.title?.romaji || ''
const yearOf = m => m.seasonYear || m.startDate?.year || null
const clampRating = n => (typeof n === 'number' && n > 0 ? Math.min(10, Math.max(1, Math.round(n * 2) / 2)) : null)
const isoDate = d => {
  if (!d) return null
  if (typeof d === 'object') return d.year ? `${d.year}-${String(d.month || 1).padStart(2, '0')}-${String(d.day || 1).padStart(2, '0')}` : null
  const s = String(d).trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !s.startsWith('0000') ? s.replace(/-00/g, '-01') : null
}

function toAnime(m, own) {
  const total = m.episodes ?? null
  return {
    title: titleOf(m) || own.title || 'Untitled',
    anilistId: m.id,
    coverImage: animeCover(m) || '',
    format: detectAnimeFormat(m),
    year: yearOf(m),
    genres: m.genres || [],
    status: own.status,
    rating: clampRating(own.rating),
    episodes: { current: Math.max(0, Math.min(own.progress || 0, total ?? Infinity)), total },
    rewatchCount: own.repeat || 0,
    dateStarted: isoDate(own.started),
    dateCompleted: isoDate(own.completed),
  }
}

function toManga(m, own) {
  const total = m.chapters ?? null
  return {
    title: titleOf(m) || own.title || 'Untitled',
    anilistId: m.id,
    coverImage: mangaCover(m) || '',
    type: detectMangaType(m),
    format: detectMangaFormat(m),
    year: yearOf(m),
    genres: m.genres || [],
    status: own.status,
    rating: clampRating(own.rating),
    chapters: { current: Math.max(0, Math.min(own.progress || 0, total ?? Infinity)), total },
    rereadCount: own.repeat || 0,
    dateStarted: isoDate(own.started),
    dateCompleted: isoDate(own.completed),
  }
}

// ── MyAnimeList export (.xml or .xml.gz) ──────────────────────────────────────
const MAL_STATUS = {
  anime: { 'Watching': 'Watching', 'Completed': 'Completed', 'On-Hold': 'On Hold', 'Dropped': 'Dropped', 'Plan to Watch': 'Plan to Watch' },
  manga: { 'Reading': 'Reading', 'Completed': 'Completed', 'On-Hold': 'On Hold', 'Dropped': 'Dropped', 'Plan to Read': 'Plan to Read' },
}

export async function readTextFile(file) {
  if (/\.gz$/i.test(file.name) && 'DecompressionStream' in window) {
    const stream = file.stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).text()
  }
  return file.text()
}

/** Parses a MyAnimeList export. Returns { type: 'anime'|'manga', rows }. */
export function parseMalXml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('That file isn’t a MyAnimeList export (it isn’t valid XML).')
  const get = (el, tag) => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? ''
  const anime = [...doc.getElementsByTagName('anime')]
  const manga = [...doc.getElementsByTagName('manga')]
  if (!anime.length && !manga.length) throw new Error('No anime or manga found in that file.')
  const type = anime.length >= manga.length ? 'anime' : 'manga'
  const rows = (type === 'anime' ? anime : manga).map(el => ({
    malId: Number(get(el, type === 'anime' ? 'series_animedb_id' : 'manga_mangadb_id')),
    title: get(el, type === 'anime' ? 'series_title' : 'manga_title'),
    status: MAL_STATUS[type][get(el, 'my_status')] || (type === 'anime' ? 'Plan to Watch' : 'Plan to Read'),
    progress: Number(get(el, type === 'anime' ? 'my_watched_episodes' : 'my_read_chapters')) || 0,
    rating: Number(get(el, 'my_score')) || null,
    repeat: Number(get(el, type === 'anime' ? 'my_times_watched' : 'my_times_read')) || 0,
    started: get(el, 'my_start_date'),
    completed: get(el, 'my_finish_date'),
  })).filter(r => r.malId > 0)
  return { type, rows }
}

/**
 * Matches MyAnimeList rows to AniList (50 per request). Returns
 * { entries, unmatched } where unmatched lists titles AniList doesn't know.
 */
export async function malRowsToEntries(type, rows, onProgress) {
  const entries = []
  const unmatched = []
  const query = `query ($ids: [Int], $type: MediaType) { Page(perPage: 50) { media(idMal_in: $ids, type: $type) { ${MEDIA_FIELDS} } } }`
  for (let i = 0; i < rows.length; i += 50) {
    const chunk = rows.slice(i, i + 50)
    const data = await anilistFetch(query, { ids: chunk.map(r => r.malId), type: type === 'anime' ? 'ANIME' : 'MANGA' })
    if (!data) throw new Error('Couldn’t reach AniList to match the titles. Please try again in a minute.')
    const byMal = new Map((data?.Page?.media || []).map(m => [m.idMal, m]))
    for (const row of chunk) {
      const m = byMal.get(row.malId)
      if (!m) { unmatched.push(row.title); continue }
      entries.push(type === 'anime' ? toAnime(m, row) : toManga(m, row))
    }
    onProgress?.(Math.min(rows.length, i + 50), rows.length)
  }
  return { entries, unmatched }
}

// ── AniList username ─────────────────────────────────────────────────────────
const ANILIST_STATUS = {
  anime: { CURRENT: 'Watching', REPEATING: 'Watching', COMPLETED: 'Completed', PAUSED: 'On Hold', DROPPED: 'Dropped', PLANNING: 'Plan to Watch' },
  manga: { CURRENT: 'Reading', REPEATING: 'Reading', COMPLETED: 'Completed', PAUSED: 'On Hold', DROPPED: 'Dropped', PLANNING: 'Plan to Read' },
}

/** A public AniList user's anime or manga list as Yggdrasil entries. */
export async function anilistUserEntries(userName, type) {
  const query = `query ($user: String, $type: MediaType) {
    MediaListCollection(userName: $user, type: $type) {
      lists { entries {
        status progress repeat
        score(format: POINT_10_DECIMAL)
        startedAt { year month day }
        completedAt { year month day }
        media { ${MEDIA_FIELDS} }
      } }
    }
  }`
  // AniList answers an unknown or private profile with an error, which the
  // client turns into null.
  const data = await anilistFetch(query, { user: userName.trim(), type: type === 'anime' ? 'ANIME' : 'MANGA' })
  const lists = data?.MediaListCollection?.lists
  if (!lists) throw new Error('Couldn’t read that AniList list. Check the name, and that the profile is public.')
  const seen = new Set()
  const entries = []
  for (const list of lists) {
    for (const e of list.entries || []) {
      if (!e.media || seen.has(e.media.id)) continue
      seen.add(e.media.id)
      const own = {
        status: ANILIST_STATUS[type][e.status] || ANILIST_STATUS[type].PLANNING,
        progress: e.progress || 0, rating: e.score || null, repeat: e.repeat || 0,
        started: e.startedAt, completed: e.completedAt,
      }
      entries.push(type === 'anime' ? toAnime(e.media, own) : toManga(e.media, own))
    }
  }
  return entries
}

// ── Yggdrasil backup ─────────────────────────────────────────────────────────
/** Reads a file made by "Download backup". Returns { anime, manga, drama, screen }. */
export function parseBackup(text) {
  let data
  try { data = JSON.parse(text) } catch { throw new Error('That file isn’t a Yggdrasil backup (it isn’t valid JSON).') }
  if (data?.app !== 'Yggdrasil') throw new Error('That file isn’t a Yggdrasil backup.')
  const clean = arr => (Array.isArray(arr) ? arr : []).map(e => {
    const { _id, __v, userId, updatedAt, ...rest } = e || {} // eslint-disable-line no-unused-vars
    for (const k of ['dateStarted', 'dateCompleted']) if (rest[k]) rest[k] = String(rest[k]).slice(0, 10)
    return rest
  })
  return { anime: clean(data.anime), manga: clean(data.manga), drama: clean(data.drama), screen: clean(data.screen) }
}
