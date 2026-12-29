// When a series' next episodes are out, from TMDB (no React here)
import { withCache } from '../../../utils/apiCache'
import { fetchTvSlim, safeFetch } from '../../../utils/tmdbSearch'
import { kindOf } from '../entryShared'

const HOUR = 60 * 60 * 1000
const DAYS = 7
const MOST = 200 // series asked about: a list can plan more than TMDB answers in a minute

/** What you're watching, then the series you planned last: their TMDB ids. */
export function followedIds(entries) {
  const series = entries.filter(e => e.tmdbId != null && kindOf(e) === 'tv')
  const planned = series.filter(e => e.status === 'Plan to Watch').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return [...new Set([...series.filter(e => e.status === 'Watching'), ...planned].map(e => String(e.tmdbId)))].slice(0, MOST)
}

const dayOf = e => {
  const [y, m, d] = (e?.air_date || '').split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d).getTime() : null
}
const morning = now => new Date(now).setHours(0, 0, 0, 0)
/** Midnight, a week from this morning. */
export const weekEnd = now => { const d = new Date(morning(now)); return d.setDate(d.getDate() + DAYS) }

/** TMDB's episodes as [{ ep, season, at }], from today on, the soonest first and none twice. */
export function upcoming(episodes, now) {
  const seen = new Map()
  for (const e of episodes) {
    const at = dayOf(e)
    if (at == null || at < morning(now)) continue
    const key = `${e.season_number}:${e.episode_number}`
    if (!seen.has(key)) seen.set(key, { ep: e.episode_number, season: e.season_number, at, timed: false })
  }
  return [...seen.values()].sort((a, b) => a.at - b.at || a.ep - b.ep)
}

const fetchSeason = (id, n) => withCache(`tmdb:season-days:${id}:${n}`, 6 * HOUR, async () => {
  const d = await safeFetch(`/api/tmdb?path=tv/${id}/season/${n}`, 8000)
  return (d.episodes || []).map(e => ({ air_date: e.air_date, episode_number: e.episode_number, season_number: n }))
})

/**
 * A series' episodes from today on. TMDB names only the last and the next one;
 * when either is out this week its season is read too, as many series have two
 * or more a week.
 */
export async function fetchEpisodes(id, now = Date.now()) {
  const tv = await fetchTvSlim(id)
  const named = upcoming([tv.last_episode_to_air, tv.next_episode_to_air], now)
  if (!named.length || named[0].at >= weekEnd(now)) return named
  const { season } = named[0]
  if (!tv.seasons.some(s => s.season_number === season)) return named
  const all = await fetchSeason(id, season).catch(() => [])
  return upcoming([tv.last_episode_to_air, tv.next_episode_to_air, ...all], now)
}
