// TMDB helpers for the realms it fills (Archive, Person, Coming soon,
// Info episodes and recommendations). What belongs in a
// realm is decided by its rules (utils/tmdbRules.js).
import { withCache, Uncached } from '../../utils/apiCache'
import { isoDay } from '../../utils/releaseDates'
import { ASIAN, EROTIC, isRealmItem, itemKey, withoutBlocked } from '../../utils/tmdbRules'

const TMDB_BASE = '/api/tmdb'
const TIMEOUT = 9000

// ── Requests ──────────────────────────────────────────────────────────────────
const abortError = () => {
  const e = new Error('Aborted')
  e.name = 'AbortError'
  return e
}

/**
 * GET /api/tmdb with `path` and query params. The caller's `signal` cancels
 * it (AbortError); a stalled proxy rejects with "Request timed out".
 */
export async function tmdbGet(path, params = {}, signal) {
  if (signal?.aborted) throw abortError()
  const q = new URLSearchParams({ path })
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') q.set(k, String(v))
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, TIMEOUT)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const r = await fetch(`${TMDB_BASE}?${q}`, { signal: ctrl.signal })
    if (!r.ok) {
      const e = new Error(`HTTP ${r.status}`)
      e.status = r.status
      throw e
    }
    return await r.json()
  } catch (err) {
    if (timedOut) throw new Error('Request timed out', { cause: err })
    if (signal?.aborted) throw abortError()
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

export const MINUTE = 60 * 1000
export const HOUR = 60 * MINUTE

// ── Genres ────────────────────────────────────────────────────────────────────
// Every TMDB genre id with its name (list items only carry ids)
export const GENRE_NAME = {
  10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 37: 'Western',
  28: 'Action', 12: 'Adventure', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War',
}

// ── Dates ─────────────────────────────────────────────────────────────────────
export { isoDay }

/** Whole days from today to a 'YYYY-MM-DD' day (negative: past), or null. */
export function daysUntil(day) {
  if (!day || typeof day !== 'string') return null
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((new Date(y, m - 1, d) - today) / 86400000)
}

/** "today", "tomorrow", "in 12 days", "in 3 weeks", "in 2 months". */
export function countdownText(day) {
  const n = daysUntil(day)
  if (n == null) return ''
  if (n <= 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n < 21) return `in ${n} days`
  if (n < 60) return `in ${Math.round(n / 7)} weeks`
  return `in ${Math.round(n / 30)} months`
}

/** "12 Jan 2026" for a TMDB day. */
export function formatDay(day) {
  if (!day) return ''
  const [y, m, d] = day.split('-').map(Number)
  if (!y) return ''
  const date = new Date(y, (m || 1) - 1, d || 1)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Years between a birthday and today (or a deathday). */
export function ageFrom(birthday, until) {
  if (!birthday) return null
  const [y, m, d] = birthday.split('-').map(Number)
  if (!y) return null
  // By calendar day: `new Date('2020-05-10')` is the 9th west of Greenwich
  const [endY, endM, endD] = (until || isoDay()).split('-').map(Number)
  let age = endY - y
  const before = endM < (m || 1) || (endM === (m || 1) && endD < (d || 1))
  if (before) age -= 1
  return age >= 0 && age < 130 ? age : null
}

// ── Person links ──────────────────────────────────────────────────────────────
export const personPath = id => `?page=Person&id=${encodeURIComponent(id)}`

// ── Erotic titles ─────────────────────────────────────────────────────────────
/**
 * Lists TMDB can't filter (its weekly chart, recommendations) are checked
 * against the realm's best-known erotic titles: a Set of itemKeys. Its `whole`
 * is false when TMDB couldn't name them all.
 */
export const eroticKeys = rules => withCache(`tmdb:dash:${rules.cachePart}erotic:v2`, 24 * HOUR, async () => {
  const asked = await Promise.allSettled(['tv', 'movie'].flatMap(kind => [1, 2].map(page =>
    tmdbGet(`discover/${kind}`, { with_original_language: rules.languages.join('|'), with_keywords: EROTIC.join('|'), sort_by: 'popularity.desc', page }))))
  const keys = asked.flatMap(r => r.value?.results || []).map(itemKey), whole = asked.every(r => r.value)
  if (!whole) throw new Uncached({ keys, whole })
  return { keys, whole }
}, { persist: true, early: true }).then(({ keys, whole }) => Object.assign(new Set(keys), { whole }))

/** Do TMDB's keywords of a title say it is erotic? */
export const isErotic = (kind, id) => withCache(`tmdb:erotic:${kind}:${id}`, 24 * HOUR, async () => {
  const d = await tmdbGet(`${kind}/${id}/keywords`)
  return (d.keywords || d.results || []).some(k => EROTIC.includes(k.id))
})

// ── Dashboard: the Explore pool ───────────────────────────────────────────────
// Explore draws from a broad pool built from four differently made slices of
// each of the realm's languages (Jotunheim: of its series and its movies):
// well-known, critically liked, one random genre and one random era. Every
// slice keeps the realm's rules and leaves out titles rated below 6.5 or
// with too few votes to tell. A random page of each is read; the pool is
// kept for a few hours.
const EXPLORE_GENRES = {
  tv: [10759, 35, 80, 9648, 10765, 10768, 10751],
  movie: [28, 12, 35, 80, 14, 27, 9648, 10749, 878, 53, 10751],
}
const EXPLORE_ERAS = [['1990-01-01', '2004-12-31'], ['2005-01-01', '2012-12-31'], ['2013-01-01', '2018-12-31'], ['2019-01-01', null]]
const randomOf = list => list[Math.floor(Math.random() * list.length)]
const randomPage = max => Math.floor(Math.random() * max) + 1

export function loadExplorePool(rules) {
  return withCache(`tmdb:dash:${rules.cachePart}explore:v4`, 3 * HOUR, async () => {
    const kinds = rules === ASIAN ? ['tv'] : ['tv', 'movie']
    const randomGenre = Object.fromEntries(kinds.map(k => [k, randomOf(EXPLORE_GENRES[k])]))
    const [from, to] = randomOf(EXPLORE_ERAS)
    const base = { without_genres: withoutBlocked(rules), include_adult: 'false', without_keywords: EROTIC.join(), 'vote_average.gte': 6.5 }
    const slices = (kind, date) => [
      { sort_by: 'popularity.desc', 'vote_count.gte': 40, page: randomPage(8) },
      { sort_by: 'vote_average.desc', 'vote_count.gte': 150, page: randomPage(4) },
      { sort_by: 'popularity.desc', 'vote_count.gte': 25, with_genres: randomGenre[kind], page: randomPage(3) },
      { sort_by: 'popularity.desc', 'vote_count.gte': 25, [`${date}.gte`]: from, [`${date}.lte`]: to || isoDay(), page: randomPage(3) },
    ]
    const settled = await Promise.allSettled(kinds.flatMap(kind => rules.languages.flatMap(lang =>
      slices(kind, kind === 'movie' ? 'primary_release_date' : 'first_air_date')
        .map(slice => tmdbGet(`discover/${kind}`, { ...base, ...slice, with_original_language: lang })))))
    if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
    const seen = new Set()
    const pool = settled
      .flatMap(r => (r.status === 'fulfilled' ? r.value.results || [] : []))
      .filter(it => isRealmItem(rules, it) && !seen.has(it.id) && seen.add(it.id))
    // An empty pool isn't kept, so the next visit tries again
    if (!pool.length) throw new Uncached([])
    return pool
  }, { persist: true, early: true })
}
