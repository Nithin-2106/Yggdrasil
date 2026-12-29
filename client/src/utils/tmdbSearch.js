// client/src/utils/tmdbSearch.js
// TMDB search for the realms it fills, kept to a realm's own titles (its
// `rules`, see tmdbRules.js) and ranked by the shared search brain in
// searchRank.js, with a looser retry when nothing matches
import { withCache } from './apiCache'
import { readAdult } from './adultPref'
import { rankResults, fallbackTerms, keepRelevant } from './searchRank'
import { ASIAN, inRealm } from './tmdbRules'

const TTL_SEARCH = 5 * 60 * 1000

const BASE = '/api/tmdb'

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
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
    return await res.json()
  } catch (err) {
    clearTimeout(timer)
    if (err.name === 'AbortError') throw new Error('Request timed out', { cause: err })
    throw err
  }
}

// ── Fetch one page of TV (or film) search results (rejects on failure) ─────
async function fetchPage(query, page, kind, adult) {
  const data = await safeFetch(
    `${BASE}?path=search/${kind === 'movie' ? 'movie' : 'tv'}&query=${encodeURIComponent(query)}&include_adult=${adult}&page=${page}`
  )
  return { results: data.results || [], totalPages: Number(data.total_pages) || 0 }
}

// ── Deduplicate by TMDB id ────────────────────────────────────────────────────
function dedupe(items) {
  const seen = new Set()
  return items.filter(item => {
    if (!item || item.id == null || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

// ── Ranking (the app-wide search brain in searchRank.js) ─────────────────────
// Titles: the English (or requested-language) name and the original one.
// Popularity blends TMDB's day-to-day popularity with the vote count, the
// steadier sign of a well-known title.
const TMDB_RANK = {
  titles: item => [item.name || item.title, item.original_name || item.original_title].filter(Boolean),
  popularity: item => Math.log10(1 + (Number(item.popularity) || 0)) + Math.log10(1 + (Number(item.vote_count) || 0)),
}

// At most this many TMDB requests for one search (page 1, maybe page 2 or a
// looser retry)
const MAX_SEARCH_REQUESTS = 3
// The realm's rules can remove most of page 1: with fewer titles than this
// left, page 2 is loaded straight away
const FEW_VALID = 8

// ── Search (the Top 10 picker's; the Search page has its own finder) ─────────
// TMDB's first page (and the second when the first held few of the realm's
// titles), filtered by the realm's rules and re-ranked by how well the titles
// match what was typed; [] when nothing did. With no match it retries with a
// looser form of the query ("crash landing on u" → "crash landing"): at most
// three requests. TMDB's search also matches alternative titles ("goblin"
// finds "Guardian: The Lonely and Great God"); those stay in, placed by TMDB's
// own order and popularity after any title that matches by name.
// `kind` 'movie' searches films. Rejects when TMDB couldn't be reached.
export async function searchTmdb(query, kind = 'tv', rules = ASIAN) {
  const q = String(query ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
  if (!q) return []
  const adult = readAdult() !== 'no'
  return withCache(`tmdb:search:${adult ? '' : 'no18:'}${rules.cachePart}${kind === 'movie' ? 'movie:' : ''}${q}`, TTL_SEARCH, async () => {
    let requests = 0
    for (const term of [q, ...fallbackTerms(q)]) {
      if (requests >= MAX_SEARCH_REQUESTS) break
      requests++
      // The typed query must reach TMDB (a failure there is an error, not
      // "no results"); a fallback that fails just ends the retries
      let first
      try {
        first = await fetchPage(term, 1, kind, adult)
      } catch (err) {
        if (term === q) throw err
        break
      }
      let raw = first.results
      if (raw.filter(item => inRealm(rules, item, adult)).length < FEW_VALID && first.totalPages > 1 && requests < MAX_SEARCH_REQUESTS) {
        requests++
        // A failed second page just means fewer results
        raw = [...raw, ...(await fetchPage(term, 2, kind, adult).catch(() => ({ results: [] }))).results]
      }
      const valid = dedupe(raw).filter(item => inRealm(rules, item, adult))
      if (!valid.length) continue
      const ranked = rankResults(q, valid, TMDB_RANK)
      return term === q ? ranked : keepRelevant(q, ranked, TMDB_RANK.titles)
    }
    return []
  })
}

// ── Per-title helpers for the Dashboard and entry editor ───────────────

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

// The few fields of tv/{id} the season picker, the gaps and the Dashboard's week need,
// kept for this browser session (sessionStorage), so the Dashboard doesn't
// refetch every listed show on each visit.
const SLIM_TTL = 6 * 60 * 60 * 1000
const SLIM_PREFIX = 'mid:tv-slim:2:'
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

const slimEpisode = e => (e ? { air_date: e.air_date, episode_number: e.episode_number, season_number: e.season_number } : null)

// Resolves { id, status, last_episode_to_air, next_episode_to_air, number_of_episodes, number_of_seasons, seasons }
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
        last_episode_to_air: slimEpisode(d.last_episode_to_air),
        next_episode_to_air: slimEpisode(d.next_episode_to_air),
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
