// The add/edit form's pure rules: the starting values, what a status or
// season change does to the form, and the checks before saving (no React
// here, so they can be unit-tested).
import { todayInputDate } from '../entryShared'

// The fields the user edits in the form
const EDITABLE = ['type', 'format', 'coverImage', 'status', 'rating', 'season', 'episodes', 'rewatchCount', 'dateStarted', 'dateCompleted', 'review', 'platforms', 'customTags']

// What was changed in a form (`from` its starting values), on top of the
// entry the list turned out to have already
export function keepEdits(form, from, stored) {
  const kept = EDITABLE.filter(k => JSON.stringify(form[k] ?? null) !== JSON.stringify(from[k] ?? null))
  return { form: { ...stored, ...Object.fromEntries(kept.map(k => [k, form[k]])) }, any: kept.length > 0 }
}

// The show's real seasons (season 0 = specials is left out), in order
export const realSeasons = seasons => (seasons || [])
  .filter(s => s.season_number > 0)
  .sort((a, b) => a.season_number - b.season_number)

// How many seasons there are to watch: TMDB lists announced ones too, long
// before they air. Never fewer than the one being watched.
export function seasonCount(seasons, picked = 0, today = todayInputDate()) {
  const out = realSeasons(seasons).filter(s => (s.air_date ? s.air_date <= today : s.episode_count > 0))
  return Math.max(out.length, Number(picked) || 0)
}

// The form's starting values. For an existing entry, TMDB's fresh episode
// count wins when it is larger: TMDB often only counted aired episodes when
// the title was added, which leaves a stale, too-low total that blocks
// saving progress past it. (Not when a season is tracked: the total is then
// that season's count, also refreshed when TMDB lists more by now.)
export function initialEntryForm({ existingEntry, tmdb, tmdbSeasons, isFilm, entryKind, title, poster, type, format = isFilm ? 'Movie' : 'Series', year }) {
  if (existingEntry) {
    const tracked = Number(existingEntry.season?.current) || 0
    const fresh  = Number(tracked ? tmdbSeasons?.find(s => s.season_number === tracked)?.episode_count : tmdb?.number_of_episodes)
    const stored = Number(existingEntry.episodes?.total) || 0
    if (Number.isFinite(fresh) && fresh > 0 && fresh > stored) {
      return { ...existingEntry, episodes: { ...(existingEntry.episodes || { current: 0 }), total: fresh } }
    }
    return existingEntry
  }
  // A new multi-season show starts on season 1, counting its episodes
  const seasons = realSeasons(tmdbSeasons)
  const startSeason = !isFilm && seasons.length > 1 ? seasons[0] : null
  return {
    tmdbId:        tmdb?.id ?? null,
    tmdbKind:      entryKind,
    season:        startSeason ? { current: startSeason.season_number, total: seasonCount(seasons, startSeason.season_number) } : { current: null, total: null },
    title,
    coverImage:    poster,
    status:        'Plan to Watch',
    ...(type ? { type } : {}), // a realm without origins has none
    format,
    rating:        null,
    episodes:      { current: 0, total: isFilm ? 1 : (startSeason?.episode_count || tmdb?.number_of_episodes || null) },
    year:          year ? parseInt(year, 10) : null,
    genres:        (tmdb?.genres || []).map(g => g.name),
    review:        '',
    rewatchCount:  0,
    dateStarted:   null,
    dateCompleted: null,
    platforms:     [],
    customTags:    [],
  }
}

// Completed maxes out the episode count and fills in today as the
// completion (and, if empty, start) date; Watching fills in the start date.
// Dates the user set are never overwritten. Times-watched is left alone (it
// counts rewatches).
// auto: what this form filled in by itself (not typed by the user), updated
// in place. Switching to another status takes it back out, so trying a
// status on doesn't leave stray dates or episodes behind.
export function applyStatus(f, newStatus, auto, today) {
  if (newStatus === f.status) return f
  const next = { ...f, status: newStatus }
  for (const k of ['dateStarted', 'dateCompleted']) {
    if (auto[k] && next[k] === auto[k]) next[k] = null
    delete auto[k]
  }
  if (auto.episodes) {
    const { before, filled, season } = auto.episodes
    const now = next.episodes?.current
    if ((next.season?.current ?? null) !== season) {
      // Another season was picked since: none of it is watched yet
      if (now === next.episodes?.total) next.episodes = { ...next.episodes, current: 0 }
    } else if (now === filled) next.episodes = { ...next.episodes, current: before }
    delete auto.episodes
  }
  const fill = k => { if (!next[k]) { next[k] = today; auto[k] = today } }
  if (newStatus === 'Completed') {
    const total = next.episodes?.total
    if (total && next.episodes.current !== total) {
      auto.episodes = { before: next.episodes.current ?? 0, filled: total, season: next.season?.current ?? null }
      next.episodes = { ...next.episodes, current: total }
    }
    fill('dateStarted')
    fill('dateCompleted')
  } else if (newStatus === 'Watching') {
    fill('dateStarted')
  }
  return next
}

// Season n (null = the whole show): the total becomes that season's episode
// count and watched resets to 0 (all of it when Completed), unless it was
// typed (`keepCurrent`). `saved` ({ season, current }) is what the entry had
// when the form opened: coming back to that season brings its count back.
export function applySeason(f, n, seasonList, showEpisodes, keepCurrent, saved) {
  const s = n == null ? null : seasonList.find(x => x.season_number === n)
  if ((f.season?.current ?? null) === (n ?? null)) return f
  const total = s ? (Number(s.episode_count) || null)
    : (Number(showEpisodes) || seasonList.reduce((sum, x) => sum + (Number(x.episode_count) || 0), 0) || f.episodes?.total || null)
  const current = keepCurrent ? (f.episodes?.current ?? 0)
    : f.status === 'Completed' ? total ?? 0
    : saved && saved.season === (n ?? null) ? saved.current
    : 0
  return {
    ...f,
    season: { current: n ?? null, total: seasonCount(seasonList, n) || null },
    episodes: { ...f.episodes, total, current },
  }
}

// The checks that need nothing but the form; '' when it can be saved
export function formError(form, platName, platUrl) {
  if (!(form.title || '').trim()) return 'Title is required'
  const cur = form.episodes?.current, tot = form.episodes?.total
  if ([cur, tot].some(n => n != null && (!Number.isInteger(n) || n < 0))) return 'Episodes must be whole numbers'
  if (cur != null && tot > 0 && cur > tot) return 'Episodes watched can’t be more than the total'
  if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
    return 'Completion date is before the start date'
  }
  if (!platName.trim() && platUrl.trim()) return 'Give the platform a name, or clear its URL'
  return ''
}
