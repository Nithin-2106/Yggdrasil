// How far along you are in a title and what one step on or back changes in
// your list (no React here).
//
// A title, as the Info pages describe it:
//   { counter: 'episodes' | 'chapters', active: 'Watching' | 'Reading', total, ongoing }
// and a show with seasons also  seasons: [{ n, count, out }], in order.
import { today } from '../story/storyModel'

const num = v => Number(v) || 0

/** AniList: no more is coming. One on a break, or not out yet, hasn't ended. */
export const hasEnded = status => status === 'FINISHED' || status === 'CANCELLED'

/**
 * Your place: { current, total, season, pct, seasonNo }. A show whose season
 * you follow counts that season's episodes (pct is still of the whole show).
 */
export function placeIn(title, entry) {
  const own = entry[title.counter], tracked = num(entry.season?.current)
  const season = tracked > 0 && title.seasons?.find(s => s.n === tracked)
  const known = season ? season.count : tracked ? 0 : title.total
  const current = num(own?.current)
  const total = Math.max(num(known), num(own?.total)) || null
  const out = (title.seasons || []).filter(s => s.out)
  let pct = total ? current / total : null
  if (season && out.length > 1 && out.every(s => s.count > 0)) {
    const sum = list => list.reduce((n, s) => n + s.count, 0)
    pct = (sum(out.filter(s => s.n < tracked)) + current) / sum(out.some(s => s.n === tracked) ? out : [...out, season])
  }
  return {
    current, total, season: season && out.length > 1 ? tracked : null, seasonNo: tracked,
    pct: pct == null ? null : Math.min(100, Math.round(pct * 100)),
  }
}

const upNext = n => Math.floor(n) + 1, downTo = n => Math.max(0, Math.ceil(n) - 1)

/** Where one step takes you, { season, at }, or null at either end. */
export function stepTo(title, entry, by) {
  const { current, total, seasonNo } = placeIn(title, entry)
  if (by > 0) {
    if (!total || current < total) return { season: seasonNo, at: upNext(current) }
    // At a season's end the next one begins
    const next = seasonNo && title.seasons?.find(s => s.n === seasonNo + 1 && s.out)
    return next ? { season: next.n, at: 1 } : null
  }
  if (current > 0) return { season: seasonNo, at: downTo(current) }
  const before = seasonNo > 1 && title.seasons?.find(s => s.n === seasonNo - 1)
  return before ? { season: before.n, at: before.count } : null
}

/** What changes in your entry when you are at episode `at` (of `season`). */
export function placePatch(title, entry, { season, at }) {
  const seasons = title.seasons || [], own = entry[title.counter], tracked = num(entry.season?.current)
  const part = season ? seasons.find(s => s.n === season) : null
  const same = !season || season === tracked
  const total = Math.max(num(part ? part.count : season ? 0 : title.total), same ? num(own?.total) : 0) || null
  const current = total ? Math.min(at, total) : at
  const out = seasons.filter(s => s.out)
  const last = !season || season >= Math.max(...out.map(s => s.n), 0)
  const patch = { [title.counter]: { current, total } }
  if (season) patch.season = { current: season, total: Math.max(out.length, season, num(entry.season?.total)) }

  const on = season > tracked || (same && current > num(own?.current))
  if (total && current >= total && last && !title.ongoing) {
    if (entry.status !== 'Completed') Object.assign(patch, { status: 'Completed', dateStarted: entry.dateStarted || today(), dateCompleted: entry.dateCompleted || today() })
  } else if (on || entry.status === 'Completed') {
    if (entry.status !== title.active) patch.status = title.active
    if (!entry.dateStarted) patch.dateStarted = today()
    if (entry.dateCompleted) patch.dateCompleted = null
  }
  return patch
}

/**
 * How many episodes of season `n` you've watched: a number, or Infinity for
 * all of them. With no season followed, your count runs across the whole show.
 */
export function watchedIn(n, entry, seasons) {
  if (!entry || n === 0) return 0
  const current = num(entry.episodes?.current), tracked = num(entry.season?.current)
  if (entry.status === 'Completed') {
    // Seasons that came out after you finished aren't watched
    const finishedUpTo = Math.max(tracked, num(entry.season?.total)) || Infinity
    return n <= finishedUpTo ? Infinity : 0
  }
  if (tracked > 0) return n < tracked ? Infinity : n === tracked ? current : 0
  const before = seasons.filter(s => s.n < n).reduce((sum, s) => sum + num(s.count), 0)
  return Math.max(0, current - before)
}

/** Your place at episode `at` of season `n`, the way your entry counts. */
export function placeAt(n, at, entry, seasons) {
  const tracked = num(entry.season?.current)
  // One season, or a count that already runs across the show, stays as it is
  if (!tracked && (seasons.length < 2 || num(entry.episodes?.current) > 0)) {
    return { season: 0, at: seasons.filter(s => s.n < n).reduce((sum, s) => sum + num(s.count), 0) + at }
  }
  return { season: n, at }
}

/** The season to show first: the one your next episode is in. */
export function seasonAt(entry, seasons) {
  const first = seasons[0].n
  if (!entry || entry.status === 'Completed') return seasons.some(s => s.n === num(entry?.season?.current)) ? entry.season.current : first
  const next = seasons.find(s => s.out && watchedIn(s.n, entry, seasons) < (num(s.count) || Infinity))
  const tracked = seasons.find(s => s.n === num(entry.season?.current))
  return (next || tracked || seasons.findLast(s => s.out) || seasons[0]).n
}
