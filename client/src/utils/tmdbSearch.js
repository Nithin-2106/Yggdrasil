// client/src/utils/tmdbSearch.js
// Robust TMDB drama search with fallback, scoring, and typo tolerance
import { withCache } from './apiCache'

const TTL_SEARCH = 5 * 60 * 1000

const BASE = '/api/tmdb'

// ── Country / language allowlist ──────────────────────────────────────────────
const ALLOWED_COUNTRIES = new Set(['KR', 'CN', 'TW', 'HK', 'JP'])
const ALLOWED_LANGUAGES = new Set(['ko', 'zh', 'ja'])

// ── Genre blocklist (non-drama content) ──────────────────────────────────────
// 16 = Animation, 10764 = Reality, 10767 = Talk Show, 10763 = News.
// 10766 (Soap) is NOT blocked: TMDB tags many long-running dramas with it.
export const BLOCKED_GENRES = new Set([16, 10764, 10767, 10763])

// ── Safe fetch with timeout ───────────────────────────────────────────────────
// Resolves the JSON body; rejects on a non-2xx status or when the request
// takes longer than `timeoutMs` (aborted, "Request timed out"). Exported so
// the Info page and Dashboard rails can't hang on a stalled proxy either.
export async function safeFetch(url, timeoutMs = 6000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (err) {
    clearTimeout(timer)
    if (err.name === 'AbortError') throw new Error('Request timed out', { cause: err })
    throw err
  }
}

// ── Fetch one page of TV (or film) search results (rejects on failure) ─────
async function fetchPage(query, page = 1, kind = 'tv') {
  const data = await safeFetch(
    `${BASE}?path=search/${kind === 'movie' ? 'movie' : 'tv'}&query=${encodeURIComponent(query)}&include_adult=false&page=${page}`
  )
  return { results: data.results || [], totalPages: Number(data.total_pages) || 0 }
}

// ── Cache-key normalisation ──────────────────────────────────────────────────
// "Goblin", " goblin " and "GOBLIN  " are the same search: trim, collapse
// runs of whitespace and lowercase, so they share one cache entry (and one
// set of requests). TMDB's search is case-insensitive, so the normalised
// form is also what gets sent.
export function normalizeSearchQuery(query) {
  return String(query ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

// ── Check if an item is a valid Asian drama ───────────────────────────────────
// Film results usually carry no origin_country, so films are judged by their
// original language, Cantonese ('cn') included.
function isValidDrama(item, kind = 'tv') {
  const countries = (item.origin_country || []).map(c => c.toUpperCase())
  const lang      = (item.original_language || '').toLowerCase()
  const genres    = item.genre_ids || []

  const validOrigin =
    countries.some(c => ALLOWED_COUNTRIES.has(c)) ||
    ALLOWED_LANGUAGES.has(lang) ||
    (kind === 'movie' && lang === 'cn')

  if (!validOrigin) return false
  if (genres.some(g => BLOCKED_GENRES.has(g))) return false
  return true
}

// ── Deduplicate by TMDB id ────────────────────────────────────────────────────
function dedupe(items) {
  const seen = new Set()
  return items.filter(item => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

// ── Simple Levenshtein distance for typo tolerance ───────────────────────────
function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

// ── Score an item against the query ──────────────────────────────────────────
function scoreItem(item, query) {
  const q      = query.toLowerCase().trim()
  const titles = [
    (item.name           || item.title          || '').toLowerCase(),
    (item.original_name  || item.original_title || '').toLowerCase(),
  ].filter(Boolean)

  let score = 0

  for (const title of titles) {
    if (title === q)           { score += 10000; break }
    if (title.startsWith(q))   { score += 5000;  break }
    if (title.includes(q))     { score += 2000;  break }

    const words        = q.split(/\s+/)
    const matchedWords = words.filter(w => title.includes(w))
    score += (matchedWords.length / words.length) * 1500

    const dist = levenshtein(q, title.slice(0, q.length + 3))
    if (dist <= 2) score += Math.max(0, 800 - dist * 300)
  }

  // Trust signal: blend popularity, rating, and vote count
  const pop        = Math.min(item.popularity  || 0, 500)
  const voteAvg    = item.vote_average          || 0
  const voteCount  = Math.min(item.vote_count  || 0, 50000)
  score += pop * 0.4 + voteAvg * 20 + (voteCount / 1000) * 5

  return score
}

// ── Build fallback query variants ─────────────────────────────────────────────
function buildQueryVariants(query) {
  const q        = query.trim()
  const variants = new Set([q])
  const words    = q.split(/\s+/)

  if (words.length > 2) variants.add(words.slice(0, 2).join(' '))
  if (words.length > 3) variants.add(words.slice(0, 3).join(' '))

  const noiseWords = ['season', 'part', 'ep', 'episode', 'ost', 'special']
  const cleaned    = words.filter(w => !noiseWords.includes(w.toLowerCase())).join(' ')
  if (cleaned && cleaned !== q) variants.add(cleaned)

  return [...variants]
}

// ── Main exported search function ─────────────────────────────────────────────
// Resolves { results, totalPages, nextPage }: the first two TMDB pages of the
// query (plus fallback variants), filtered and ranked. `nextPage` is the next
// TMDB page searchDramasPage() can load, or null when there is none.
// `kind` 'movie' searches films instead of series.
const searchKey = (q, kind) => (kind === 'movie' ? `tmdb:search:movie:${q}` : `tmdb:search:${q}`)

export async function searchDramasWithMeta(query, kind = 'tv') {
  const q = normalizeSearchQuery(query)
  if (!q) return { results: [], totalPages: 0, nextPage: null }

  return withCache(searchKey(q, kind), TTL_SEARCH, async () => {
    const variants = buildQueryVariants(q)

    const fetches = [
      fetchPage(variants[0], 1, kind),
      fetchPage(variants[0], 2, kind),
      ...variants.slice(1).map(v => fetchPage(v, 1, kind)),
    ]

    const pages      = await Promise.allSettled(fetches)
    // Every request failed (offline, proxy down): reject so the caller can
    // show an error instead of "no results" (rejections are never cached).
    if (pages.every(p => p.status === 'rejected')) {
      throw new Error('Search failed', { cause: pages[0].reason })
    }
    const allResults = pages.flatMap(p => p.status === 'fulfilled' ? p.value.results : [])
    const totalPages = Math.max(0, ...pages.slice(0, 2).map(p => (p.status === 'fulfilled' ? p.value.totalPages : 0)))

    const unique = dedupe(allResults)
    const valid  = unique.filter(item => isValidDrama(item, kind))
    const scored = valid.map(item => ({ item, score: scoreItem(item, q) }))
    scored.sort((a, b) => b.score - a.score)

    return { results: scored.map(s => s.item), totalPages, nextPage: totalPages > 2 ? 3 : null }
  })
}

// Same results as searchDramasWithMeta, as a plain array (Top 10 picker etc.)
export async function searchDramas(query) {
  const { results } = await searchDramasWithMeta(query)
  return results
}

// One further TMDB page of a search ("Load more"). Resolves
// { results, totalPages, nextPage } with that page's valid dramas, ranked.
export async function searchDramasPage(query, page, kind = 'tv') {
  const q = normalizeSearchQuery(query)
  if (!q || !(page > 0)) return { results: [], totalPages: 0, nextPage: null }
  return withCache(`${searchKey(q, kind)}:p${page}`, TTL_SEARCH, async () => {
    const { results, totalPages } = await fetchPage(q, page, kind)
    const scored = dedupe(results).filter(item => isValidDrama(item, kind))
      .map(item => ({ item, score: scoreItem(item, q) }))
      .sort((a, b) => b.score - a.score)
    return {
      results: scored.map(s => s.item),
      totalPages,
      nextPage: page < totalPages ? page + 1 : null,
    }
  })
}

// ── Helper to detect drama type from a result item ────────────────────────────
// The original language wins (a Korean-language co-production with a Chinese
// studio is a Kdrama); origin country is only the fallback.
export function detectDramaType(item) {
  const countries = (item.origin_country || []).map(c => c.toUpperCase())
  const lang      = (item.original_language || '').toLowerCase()

  if (lang === 'ko') return 'Kdrama'
  if (lang === 'zh' || lang === 'cn') return 'Cdrama'
  if (lang === 'ja') return 'Jdrama'
  if (countries.includes('KR')) return 'Kdrama'
  if (['CN', 'TW', 'HK'].some(c => countries.includes(c))) return 'Cdrama'
  if (countries.includes('JP')) return 'Jdrama'
  return 'Drama'
}

// ── Per-title helpers for Midgard's Dashboard and entry editor ───────────────

// Runs `fn` over `items` with at most `limit` calls in flight; resolves the
// settled results in order (like Promise.allSettled).
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      try { out[i] = { status: 'fulfilled', value: await fn(items[i], i) } }
      catch (reason) { out[i] = { status: 'rejected', reason } }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

// The few fields of tv/{id} the airing schedule and season picker need,
// kept for this browser session (sessionStorage), so the Dashboard doesn't
// refetch every listed show on each visit.
const SLIM_TTL = 6 * 60 * 60 * 1000
const SLIM_PREFIX = 'mid:tv-slim:'
const slimMemory = new Map()
const slimPending = new Map()

function readSlim(id) {
  const now = Date.now()
  const mem = slimMemory.get(id)
  if (mem && now - mem.at < SLIM_TTL) return mem.value
  try {
    const raw = JSON.parse(sessionStorage.getItem(SLIM_PREFIX + id) || 'null')
    if (raw && now - raw.at < SLIM_TTL) { slimMemory.set(id, raw); return raw.value }
  } catch { /* storage unavailable */ }
  return undefined
}

function writeSlim(id, value) {
  const rec = { at: Date.now(), value }
  slimMemory.set(id, rec)
  try { sessionStorage.setItem(SLIM_PREFIX + id, JSON.stringify(rec)) } catch { /* storage full or blocked */ }
}

// Resolves { id, status, next_episode_to_air, number_of_episodes, number_of_seasons, seasons }
export function fetchTvSlim(id, timeoutMs = 8000) {
  const key = String(id)
  const cached = readSlim(key)
  if (cached !== undefined) return Promise.resolve(cached)
  if (slimPending.has(key)) return slimPending.get(key)
  const p = safeFetch(`${BASE}?path=tv/${encodeURIComponent(key)}`, timeoutMs)
    .then(d => {
      if (!d?.id) throw new Error(`Failed to load tv/${key}`)
      const value = {
        id: d.id,
        status: d.status || '',
        next_episode_to_air: d.next_episode_to_air
          ? {
              air_date: d.next_episode_to_air.air_date,
              episode_number: d.next_episode_to_air.episode_number,
              season_number: d.next_episode_to_air.season_number,
            }
          : null,
        number_of_episodes: d.number_of_episodes ?? null,
        number_of_seasons: d.number_of_seasons ?? null,
        seasons: (d.seasons || []).map(s => ({
          season_number: s.season_number, episode_count: s.episode_count, air_date: s.air_date, name: s.name,
        })),
      }
      writeSlim(key, value)
      return value
    })
    .finally(() => slimPending.delete(key))
  slimPending.set(key, p)
  return p
}

// TMDB's recommendations for a series or film (first page), cached briefly.
const TTL_RECS = 30 * 60 * 1000
export function fetchRecommendations(kind, id, timeoutMs = 8000) {
  const k = kind === 'movie' ? 'movie' : 'tv'
  return withCache(`tmdb:recs:${k}:${id}`, TTL_RECS, async () => {
    const d = await safeFetch(`${BASE}?path=${k}/${encodeURIComponent(id)}/recommendations&page=1`, timeoutMs)
    return d.results || []
  })
}
