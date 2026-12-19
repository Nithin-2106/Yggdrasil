// TMDB helpers for Midgard's newer pages (Rankings, Person, Browse shelves,
// Coming soon, Search people/trending, Info episodes and recommendations).
// Every list here goes through the same realm rules as Browse and the
// Dashboard: Korean / Chinese / Japanese titles only, no animation, reality,
// talk or news, nothing adult, and posters required for cards.
import { withCache, Uncached } from '../../utils/apiCache'
import { BLOCKED_GENRES, detectDramaType } from '../../utils/tmdbSearch'

const TMDB_BASE = '/api/tmdb'
const TIMEOUT = 9000

// ── Requests ──────────────────────────────────────────────────────────────────
const abortError = () => {
  const e = new Error('Aborted')
  e.name = 'AbortError'
  return e
}
export const isAbort = err => err?.name === 'AbortError'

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

/** tmdbGet through the shared cache (`persist` keeps it across reloads). */
export function tmdbCached(key, ttl, path, params, signal, persist = false) {
  return withCache(key, ttl, () => tmdbGet(path, params, signal), { persist })
}

export const MINUTE = 60 * 1000
export const HOUR = 60 * MINUTE

// ── Realm rules ───────────────────────────────────────────────────────────────
// The realm's origins, as Browse names them. `langs` drive discover queries
// (the original language decides the type, as detectDramaType does);
// `countries` are the origin countries Browse uses.
export const ORIGINS = [
  { key: 'Kdrama', label: 'Korean',   short: 'KR', langs: ['ko'],       countries: ['KR'] },
  { key: 'Cdrama', label: 'Chinese',  short: 'CN', langs: ['zh', 'cn'], countries: ['CN', 'TW', 'HK'] },
  { key: 'Jdrama', label: 'Japanese', short: 'JP', langs: ['ja'],       countries: ['JP'] },
]
export const ORIGIN_KEYS = new Set(ORIGINS.map(o => o.key))
export const originOf = key => ORIGINS.find(o => o.key === key) || null

const BLOCKED_PARAM = [...BLOCKED_GENRES].join(',')
export const WITHOUT_BLOCKED = BLOCKED_PARAM

/** The title's realm type ('Kdrama' | 'Cdrama' | 'Jdrama') or null when it isn't one. */
export function realmType(item) {
  const t = detectDramaType(item || {})
  return t === 'Drama' ? null : t
}

/** Can this TMDB list item show in the realm? */
export function isRealmItem(item, { needPoster = true } = {}) {
  if (!item || item.id == null || item.adult) return false
  if (needPoster && !item.poster_path) return false
  if ((item.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) return false
  return !!realmType(item)
}

// ── Genres ────────────────────────────────────────────────────────────────────
// Same lists as Browse (animation, reality, talk and news left out)
export const GENRES = {
  tv: [
    { id: 10759, label: 'Action & Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 9648,  label: 'Mystery' },
    { id: 10765, label: 'Sci-Fi & Fantasy' },
    { id: 10766, label: 'Soap' },
    { id: 10768, label: 'War & Politics' },
  ],
  movie: [
    { id: 28,    label: 'Action' },
    { id: 12,    label: 'Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 14,    label: 'Fantasy' },
    { id: 36,    label: 'History' },
    { id: 27,    label: 'Horror' },
    { id: 10402, label: 'Music' },
    { id: 9648,  label: 'Mystery' },
    { id: 10749, label: 'Romance' },
    { id: 878,   label: 'Science Fiction' },
    { id: 53,    label: 'Thriller' },
    { id: 10752, label: 'War' },
  ],
}

// Every TMDB genre id with its name (list items only carry ids)
export const GENRE_NAME = {
  10759: 'Action & Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary',
  18: 'Drama', 10751: 'Family', 10762: 'Kids', 9648: 'Mystery', 10763: 'News', 10764: 'Reality',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10767: 'Talk', 10768: 'War & Politics', 37: 'Western',
  28: 'Action', 12: 'Adventure', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War',
}

// ── Dates ─────────────────────────────────────────────────────────────────────
// Local calendar days as TMDB writes them ('YYYY-MM-DD')
export function isoDay(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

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
  const end = until ? new Date(until) : new Date()
  let age = end.getFullYear() - y
  const before = end.getMonth() + 1 < (m || 1) || (end.getMonth() + 1 === (m || 1) && end.getDate() < (d || 1))
  if (before) age -= 1
  return age >= 0 && age < 130 ? age : null
}

// ── Person links ──────────────────────────────────────────────────────────────
export const personPath = id => `?page=Person&id=${encodeURIComponent(id)}`

// ── Dashboard: the Explore pool ───────────────────────────────────────────────
// Explore draws from a broad pool built from four differently made slices
// for each of Korean, Chinese and Japanese: well-known, critically liked, one
// random genre and one random era. Every slice keeps the realm rules (no
// animation, reality, talk or news, nothing adult) and leaves out titles
// rated below 6.5 or with too few votes to tell. A random page of each is
// read; the pool is kept for a few hours (12 requests when it's rebuilt).
const EXPLORE_LANGS = ['ko', 'zh', 'ja']
const EXPLORE_GENRES = [10759, 35, 80, 9648, 10765, 10768, 10751]
const EXPLORE_ERAS = [['1990-01-01', '2004-12-31'], ['2005-01-01', '2012-12-31'], ['2013-01-01', '2018-12-31'], ['2019-01-01', null]]
const randomOf = list => list[Math.floor(Math.random() * list.length)]
const randomPage = max => Math.floor(Math.random() * max) + 1

export function loadExplorePool() {
  return withCache('tmdb:dash:explore:v2', 3 * HOUR, async () => {
    const genre = randomOf(EXPLORE_GENRES)
    const [from, to] = randomOf(EXPLORE_ERAS)
    const base = { without_genres: WITHOUT_BLOCKED, include_adult: 'false', 'vote_average.gte': 6.5 }
    const slices = [
      { sort_by: 'popularity.desc', 'vote_count.gte': 40, page: randomPage(8) },
      { sort_by: 'vote_average.desc', 'vote_count.gte': 150, page: randomPage(4) },
      { sort_by: 'popularity.desc', 'vote_count.gte': 25, with_genres: genre, page: randomPage(3) },
      { sort_by: 'popularity.desc', 'vote_count.gte': 25, 'first_air_date.gte': from, 'first_air_date.lte': to || isoDay(), page: randomPage(3) },
    ]
    const settled = await Promise.allSettled(EXPLORE_LANGS.flatMap(lang =>
      slices.map(slice => tmdbGet('discover/tv', { ...base, ...slice, with_original_language: lang }))))
    if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
    const seen = new Set()
    const pool = settled
      .flatMap(r => (r.status === 'fulfilled' ? r.value.results || [] : []))
      .filter(it => isRealmItem(it) && !seen.has(it.id) && seen.add(it.id))
    // An empty pool isn't kept, so the next visit tries again
    if (!pool.length) throw new Uncached([])
    return pool
  }, { persist: true })
}
