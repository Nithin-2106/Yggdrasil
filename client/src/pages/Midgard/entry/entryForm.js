// client/src/pages/Midgard/entry/entryForm.js
// The add/edit form's pure rules: the starting values, what a status or
// season change does to the form, and the checks before saving (no React
// here, so they can be unit-tested).

export const IMG_BASE = 'https://image.tmdb.org/t/p'

// Fields that choosing Completed may fill in (and leaving it may restore)
const AUTO_KEYS = ['episodes', 'dateCompleted', 'dateStarted']

// The show's real seasons (season 0 = specials is left out), in order
export const realSeasons = seasons => (seasons || [])
  .filter(s => s.season_number > 0)
  .sort((a, b) => a.season_number - b.season_number)

// The form's starting values. For an existing entry, TMDB's fresh episode
// count wins when it is larger: TMDB often only counted aired episodes when
// the drama was added, which leaves a stale, too-low total that blocks
// saving progress past it. (Not when a season is tracked: the total is then
// that season's.)
export function initialEntryForm({ existingEntry, tmdb, tmdbSeasons, isFilm, entryKind, title, poster, type, year }) {
  if (existingEntry) {
    if (existingEntry.season?.current) return existingEntry
    const fresh  = Number(tmdb?.number_of_episodes)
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
    season:        startSeason ? { current: startSeason.season_number, total: seasons.length } : { current: null, total: null },
    title,
    coverImage:    poster,
    status:        'Plan to Watch',
    type,
    format:        isFilm ? 'Movie' : 'Series',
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

// Completed maxes out the episode count and fills an empty completion date
// (and an empty start date) with today; Watching fills an empty start date.
// Dates the user already set are never overwritten. Times-watched is left
// alone (it counts rewatches). Leaving Completed again (before saving)
// restores whatever Completed changed, unless it was edited since.
// `fill` is what Completed last filled in ({ prev, filled }) or null.
// Returns null when the status doesn't change, else { next, fill }.
export function applyStatus(f, newStatus, fill, today) {
  if (newStatus === f.status) return null
  const next = { ...f, status: newStatus }
  let nextFill = fill
  if (f.status === 'Completed' && fill) {
    for (const k of AUTO_KEYS) if (f[k] === fill.filled[k]) next[k] = fill.prev[k]
    nextFill = null
  }
  if (newStatus === 'Completed') {
    if (f.episodes?.total) next.episodes = { ...f.episodes, current: f.episodes.total }
    if (!f.dateCompleted) next.dateCompleted = today
    if (!f.dateStarted) next.dateStarted = today
    nextFill = {
      prev:   Object.fromEntries(AUTO_KEYS.map(k => [k, f[k]])),
      filled: Object.fromEntries(AUTO_KEYS.map(k => [k, next[k]])),
    }
  }
  if (newStatus === 'Watching' && !next.dateStarted) next.dateStarted = today
  return { next, fill: nextFill }
}

// Season n (null = the whole show): the total becomes that season's episode
// count and watched resets to 0 (all of it when Completed), unless it was
// typed (`keepCurrent`).
export function applySeason(f, n, seasonList, showEpisodes, keepCurrent) {
  const s = n == null ? null : seasonList.find(x => x.season_number === n)
  if ((f.season?.current ?? null) === (n ?? null)) return f
  const total = s ? (Number(s.episode_count) || null)
    : (Number(showEpisodes) || seasonList.reduce((sum, x) => sum + (Number(x.episode_count) || 0), 0) || f.episodes?.total || null)
  return {
    ...f,
    season: { current: n ?? null, total: seasonList.length || null },
    episodes: { ...f.episodes, total, current: keepCurrent ? (f.episodes?.current ?? 0) : f.status === 'Completed' ? total ?? 0 : 0 },
  }
}

// The checks that need nothing but the form; '' when it can be saved
export function formError(form, platName, platUrl) {
  if (!(form.title || '').trim()) return 'Title is required'
  const cur = form.episodes?.current, tot = form.episodes?.total
  if (cur != null && tot > 0 && cur > tot) return 'Episodes watched can’t be more than the total'
  if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
    return 'Completion date is before the start date'
  }
  if (!platName.trim() && platUrl.trim()) return 'Give the platform a name, or clear its URL'
  return ''
}
