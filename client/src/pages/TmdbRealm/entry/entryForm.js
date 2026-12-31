// The add/edit form's rules for a TMDB title: the starting values, and what
// picking a season does (no React here, so they can be unit-tested). The rest
// is shared: components/entry/entryRules.js.
import { isoDay } from '../../../utils/releaseDates'

// The show's real seasons (season 0 = specials is left out), in order
export const realSeasons = seasons => (seasons || [])
  .filter(s => s.season_number > 0)
  .sort((a, b) => a.season_number - b.season_number)

// How many seasons there are to watch: TMDB lists announced ones too, long
// before they air. Never fewer than the one being watched.
export function seasonCount(seasons, picked = 0, today = isoDay()) {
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
