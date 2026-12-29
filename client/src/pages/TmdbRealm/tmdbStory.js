// A story's parts from TMDB (Midgard and Jotunheim), for the Story map: a
// show's seasons, or the films of a collection. The shape is storyModel.js's.
import { infoHref } from '../../components/featureTheme'
import { labelOf } from '../../components/story/storyModel'
import { fetchRuntime, fetchTitle, filmRuntime } from './info/infoData'
import { fetchCollection, sortParts } from './dramaGaps'
import { realSeasons } from './entry/entryForm'
import { isoDay } from '../../utils/releaseDates'
import { itemTitle, itemYear, tmdbImg } from './entryShared'

/** Whether a title's own TMDB data says there is a story to map. */
export const hasStory = (data, kind) => (kind === 'movie' ? !!data?.belongs_to_collection : realSeasons(data?.seasons).length > 1)

export function seasonStory(show, realm, day = isoDay()) {
  const seasons = realSeasons(show.seasons)
  const mins = show.episode_run_time?.[0] || show.last_episode_to_air?.runtime || 0
  const next = show.next_episode_to_air
  return {
    name: show.name || show.original_name, origin: null, side: [], show, seasons: seasons.length,
    parts: seasons.map(s => {
      const n = Number(s.episode_count) || null
      // Undated: only out if it has episodes
      const out = s.air_date ? s.air_date <= day : !!n
      const running = out && next?.season_number === s.season_number
      const label = s.name || `Season ${s.season_number}`
      return [{
        key: `${realm}:${show.id}:${s.season_number}`, id: show.id, realm, season: s.season_number, title: label, label,
        cover: tmdbImg(s.poster_path || show.poster_path), meta: [s.air_date?.slice(0, 4), out && n && `${n} episode${n === 1 ? '' : 's'}`].filter(Boolean).join(' · '),
        n, mins, out, ongoing: running, avail: running ? next.episode_number - 1 : null, href: infoHref(realm, show.id), item: show, tmdbKind: 'tv',
      }]
    }),
  }
}

/** A show's seasons as your progress counts them (info/progress.js); the newest may still be airing. */
export function countedSeasons(show, realm) {
  const parts = seasonStory(show, realm).parts.flat()
  return { seasons: parts.map(p => ({ n: p.season, count: p.n, out: p.out })), ongoing: parts.some(p => p.ongoing) }
}

export function filmStory(collection, realm, word, runtimes = {}, day = isoDay()) {
  const name = (collection.name || '').replace(/\s*(-|–)?\s*(the )?collection$/i, '').trim()
  return {
    name, origin: null, side: [],
    parts: sortParts(collection.parts).map(f => {
      const title = itemTitle(f), mins = runtimes[f.id] || 0
      // One film may carry the collection's own name
      const label = labelOf(title, name)
      return [{
        key: `${realm}:movie:${f.id}`, id: f.id, realm, title, label: label === 'Season 1' ? title : label, cover: tmdbImg(f.poster_path),
        meta: [word, itemYear(f), filmRuntime(mins)].filter(Boolean).join(' · '), n: 1, mins, out: !!f.release_date && f.release_date <= day,
        ongoing: false, avail: null, href: infoHref(realm, f.id, 'movie'), item: f, tmdbKind: 'movie',
      }]
    }),
  }
}

/** The story of a show or film; null when it stands alone. Rejects when TMDB can't be reached. */
export async function fetchStory(id, kind, realm, word) {
  const data = await fetchTitle(kind, id)
  if (!hasStory(data, kind)) return null
  if (kind !== 'movie') return seasonStory(data, realm)
  const collection = await fetchCollection(data.belongs_to_collection.id)
  // A collection lists its films without their lengths
  const films = (collection.parts || []).filter(f => f.release_date && f.id !== data.id).slice(0, 30)
  const lengths = await Promise.all(films.map(async f => [f.id, await fetchRuntime(f.id)]))
  return filmStory(collection, realm, word, { ...Object.fromEntries(lengths), [data.id]: data.runtime })
}
