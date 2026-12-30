// TMDB data behind the Dashboard's boxes: cached loaders, kept to a realm's own
// titles by its rules.
import { safeFetch } from '../../../utils/tmdbSearch'
import { withCache, Uncached } from '../../../utils/apiCache'
import { EXPLORE_COUNT } from '../../../utils/explorePick'
import { ASIAN, EROTIC, isRealmItem, withoutBlocked, itemKey } from '../../../utils/tmdbRules'
import { itemDate } from '../entryShared'
import { eroticKeys, loadExplorePool, isoDay } from '../tmdb'

const TMDB_BASE  = '/api/tmdb'

// TMDB list helpers. A single page rejects on failure; settledResults() then
// keeps whatever pages did load and only rejects when every one failed, so a
// rail can tell "TMDB is unreachable" apart from "nothing matched". A page
// that stalls is given up after 8s, so a rail shows Retry instead of
// shimmering forever.
const TMDB_TIMEOUT = 8000
const tmdbList = (path, query) =>
  safeFetch(`${TMDB_BASE}?path=${path}&${query}`, TMDB_TIMEOUT)
    .then(d => d.results || [])
const discover = (query, kind = 'tv') => tmdbList(`discover/${kind}`, `without_keywords=${EROTIC}&${query}`)

async function settledResults(promises) {
  const settled = await Promise.allSettled(promises)
  if (settled.length && settled.every(p => p.status === 'rejected')) {
    throw new Error('Could not reach TMDB', { cause: settled[0].reason })
  }
  return settled.flatMap(p => (p.status === 'fulfilled' ? p.value : []))
}

function dedupe(items) {
  const seen = new Set()
  return items.filter(item => {
    const key = itemKey(item)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Each rail's finished list is kept in the browser for a few hours, so a
// reload doesn't refire its dozen TMDB requests. An empty result (every
// request failed) is never cached.
const RAIL_TTL = 3 * 60 * 60 * 1000
// An empty list (genuinely nothing matched) isn't cached either; a total
// failure rejects so the rail can offer Retry.
const cachedRail = (key, build) =>
  withCache(key, RAIL_TTL, async () => {
    const list = await build()
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true, early: true })

const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0)
const newestFirst = (a, b) => itemDate(b).localeCompare(itemDate(a))
const RAIL_SIZE = 45

// Midgard's rails hold series. TMDB's chart is global and holds few of them,
// so the ones people follow now among the last half year's new dramas come
// after the chart's own. (Asked for at the same time: the chart alone is never enough.)
async function asianTrending(valid) {
  const [chart, extra] = await Promise.all([
    settledResults([1, 2, 3, 4, 5, 6].map(page => tmdbList('trending/tv/week', `page=${page}`))),
    settledResults(ASIAN.languages.flatMap(lang => [1, 2].map(page =>
      discover(`with_original_language=${encodeURIComponent(lang)}&first_air_date.gte=${isoDay(-180)}&first_air_date.lte=${isoDay()}&without_genres=${withoutBlocked(ASIAN)}&sort_by=popularity.desc&page=${page}`)
    ))).catch(() => []),
  ])
  return dedupe([...chart.filter(valid), ...extra.filter(valid).sort(byPopularity)])
}

// The last ~three months of first episodes
const asianRecent = async valid => {
  const results = await settledResults(['KR', 'CN', 'JP', 'TW'].flatMap(country =>
    [1, 2, 3].map(page =>
      discover(`with_origin_country=${country}&first_air_date.gte=${isoDay(-90)}&first_air_date.lte=${isoDay()}&sort_by=first_air_date.desc&page=${page}`)
    )
  ))
  return dedupe(results).filter(valid).sort(newestFirst)
}

// Jotunheim's hold series and movies, taken in turn: their charts can't be
// compared by number.
async function englishTrending(valid) {
  const charts = await Promise.allSettled(['tv', 'movie'].map(kind =>
    settledResults([1, 2, 3].map(page => tmdbList(`trending/${kind}/week`, `page=${page}`)))))
  if (charts.every(c => c.status === 'rejected')) throw charts[0].reason
  const [series, movies] = charts.map(c => (c.status === 'fulfilled' ? c.value.filter(valid) : []))
  const mixed = Array.from({ length: Math.max(series.length, movies.length) }, (_, i) => [series[i], movies[i]]).flat().filter(Boolean)
  return dedupe(mixed)
}

// The newest of the last three months' better-known titles: most English
// releases are uploads nobody has heard of
async function englishRecent(valid, rules) {
  const results = await settledResults(['tv', 'movie'].flatMap(kind => {
    const date = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
    return [1, 2].map(page =>
      discover(`with_original_language=en&${date}.gte=${isoDay(-90)}&${date}.lte=${isoDay()}&without_genres=${withoutBlocked(rules)}&sort_by=popularity.desc&page=${page}`, kind))
  }))
  return dedupe(results).filter(valid).sort(newestFirst)
}

// The most anticipated titles that haven't premiered yet, the soonest first
async function comingSoon(valid, rules) {
  const today = isoDay()
  const kinds = rules === ASIAN ? ['tv'] : ['tv', 'movie']
  const settled = await Promise.allSettled(kinds.flatMap(kind => rules.languages.map(lang =>
    discover(`with_original_language=${encodeURIComponent(lang)}&${kind === 'movie' ? 'primary_release_date' : 'first_air_date'}.gte=${today}&without_genres=${withoutBlocked(rules)}&include_adult=false&sort_by=popularity.desc`, kind))))
  if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
  return dedupe(settled.flatMap(r => (r.status === 'fulfilled' ? r.value.slice(0, 12) : [])))
    .filter(item => itemDate(item) >= today && valid(item))
    .sort((a, b) => itemDate(a).localeCompare(itemDate(b)) || byPopularity(a, b))
    .slice(0, 24)
}

export function createRails(rules) {
  const valid = item => isRealmItem(rules, item)
  const asian = rules === ASIAN
  // Trending: TMDB's weekly chart, kept to the realm's titles
  const loadTrending = () => cachedRail(`tmdb:dash:${rules.cachePart}trending-week:v3`, async () => {
    const [erotic, all] = await Promise.all([eroticKeys(rules), (asian ? asianTrending : englishTrending)(valid)])
    const list = all.filter(item => !erotic.has(itemKey(item))).slice(0, RAIL_SIZE)
    // Not kept for hours when an erotic title may have slipped in
    if (!erotic.whole) throw new Uncached(list)
    return list
  })
  const loadRecentlyReleased = () => cachedRail(`tmdb:dash:${rules.cachePart}recent:v2`, async () =>
    (await (asian ? asianRecent : englishRecent)(valid, rules)).slice(0, RAIL_SIZE))
  // A kept list can be from yesterday: what came out since is no longer coming
  const loadComingSoon = async () =>
    (await cachedRail(`tmdb:dash:${rules.cachePart}coming:v3`, () => comingSoon(valid, rules))).filter(item => itemDate(item) >= isoDay())
  // Explore's pool (tmdb.js, loadExplorePool), minus what Trending and
  // Recently Released already show
  const loadExplore = async () => {
    const [pool, trending, recent] = await Promise.all([
      loadExplorePool(rules),
      loadTrending().catch(() => []),
      loadRecentlyReleased().catch(() => []),
    ])
    const onRails = new Set([...trending, ...recent].map(itemKey))
    const fresh = pool.filter(i => !onRails.has(itemKey(i)))
    return fresh.length >= EXPLORE_COUNT * 2 ? fresh : pool
  }
  return { loadTrending, loadRecentlyReleased, loadComingSoon, loadExplore }
}
