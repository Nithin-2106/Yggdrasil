// client/src/utils/anilistClient.js
//
// Shared, rate-limited, retrying client for the AniList GraphQL API.
//
// WHY THIS EXISTS: AniList enforces ONE budget per client IP across the
// entire GraphQL endpoint — anime queries (Alfheim) and manga queries
// (Valhalla) draw from the exact same pool, currently capped at 30
// requests/minute (degraded mode; normally 90), with a 1-minute lockout
// on top if you exceed it. Every AniList call in the app — from either
// realm — MUST funnel through this module. If any file makes its own
// direct fetch() to graphql.anilist.co, it bypasses the shared queue and
// can blow the budget for the whole app, which is exactly what was
// happening before this file existed.

import { withCache, Uncached } from './apiCache'

const ENDPOINT = 'https://graphql.anilist.co'

// Conservative cap — stays under AniList's current 30/min degraded-mode
// limit with margin, so normal usage never triggers the 1-minute lockout.
const MAX_REQUESTS_PER_MINUTE = 25
const WINDOW_MS = 60 * 1000
const MAX_RETRIES = 3

const queue = []
let processing = false
let pausedUntil = 0 // set on a 429: AniList locks the whole IP out, not one query
const requestTimestamps = [] // rolling window: one per `Page` block sent
// AniList counts the `Page` blocks of a query, not the query
const costOf = query => Math.min(MAX_REQUESTS_PER_MINUTE, Math.max(1, (query.match(/\bPage\s*[({]/g) || []).length))

// ── "AniList is busy" signal ─────────────────────────────────────────────
// True while requests are held back by AniList's rate limit, so pages can
// say "AniList is busy, retrying…" instead of loading silently for a minute.
let busy = false
const busyListeners = new Set()
function setBusy(value) {
  if (busy === value) return
  busy = value
  busyListeners.forEach(fn => fn(value))
}
// Genres that aren't offered unasked: the Dashboards and the Archive leave them
// out (Search still finds them, and the Archive's genre filter does too).
export const EROTIC_GENRES = ['Ecchi', 'Hentai']
/** Whether a page may offer it unasked (search, your list and its own page still show it). */
export const isOffered = media => !(media.genres || []).some(g => EROTIC_GENRES.includes(g))
export const NOT_OFFERED = JSON.stringify(EROTIC_GENRES) // as a query says it

export function isAniListBusy() { return busy }
export function subscribeAniListBusy(fn) {
  busyListeners.add(fn)
  return () => busyListeners.delete(fn)
}

function msUntilSlotFree(cost) {
  const now = Date.now()
  if (pausedUntil > now) return pausedUntil - now
  while (requestTimestamps.length && now - requestTimestamps[0] > WINDOW_MS) {
    requestTimestamps.shift()
  }
  const over = requestTimestamps.length + cost - MAX_REQUESTS_PER_MINUTE
  if (over <= 0) return 0
  return WINDOW_MS - (now - requestTimestamps[over - 1]) + 50 // small safety buffer
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Single global loop drains the queue, spacing requests out so the
// rolling 60s window never exceeds MAX_REQUESTS_PER_MINUTE — regardless
// of how many components across either realm enqueue at once.
async function processQueue() {
  if (processing) return
  processing = true
  while (queue.length) {
    // Asked again after each wait: AniList may have told us to pause meanwhile
    for (let wait = msUntilSlotFree(queue[0].cost); wait > 0; wait = msUntilSlotFree(queue[0].cost)) {
      // A wait of a few seconds is ordinary pacing; anything longer is the
      // rate limit holding us back, which is worth telling the reader about.
      if (wait > 3000) setBusy(true)
      await sleep(wait)
    }
    const job = queue.shift()
    for (let i = 0; i < job.cost; i++) requestTimestamps.push(Date.now())
    job.run()
  }
  processing = false
  if (pausedUntil <= Date.now()) setBusy(false)
}

function enqueue(run, cost) {
  return new Promise((resolve) => {
    queue.push({ run: () => resolve(run()), cost })
    processQueue()
  })
}

async function rawFetch(query, variables) {
  return fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
}

/**
 * Rate-limited, retrying AniList GraphQL fetch. Use this everywhere
 * instead of calling graphql.anilist.co directly.
 *
 * On a 429, retries with backoff honoring AniList's Retry-After header
 * (falls back to exponential backoff if the header is missing) instead
 * of failing immediately. Returns the `data` object on success, or null
 * if the query ultimately fails — matching the old per-realm anilistFetch
 * return shape so call sites don't need to change their handling. When
 * AniList says there is no such title or person (404), returns NOT_FOUND.
 */
export const NOT_FOUND = Object.freeze({})
export async function anilistFetch(query, variables = {}, attempt = 0) {
  try {
    const res = await enqueue(() => rawFetch(query, variables), costOf(query))

    if (res.status === 429) {
      if (attempt >= MAX_RETRIES) {
        console.error('AniList rate limit exceeded after retries — giving up on this query')
        return null
      }
      const retryAfterHeader = Number(res.headers.get('Retry-After'))
      const retryAfterSeconds = retryAfterHeader > 0 ? retryAfterHeader : (2 ** attempt) * 2
      // Hold every queued request, not just this one, until the lockout ends.
      pausedUntil = Math.max(pausedUntil, Date.now() + retryAfterSeconds * 1000)
      setBusy(true)
      await sleep(retryAfterSeconds * 1000)
      return anilistFetch(query, variables, attempt + 1)
    }

    if (res.status === 404) return NOT_FOUND
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const json = await res.json()
    // AniList can return HTTP 200 with an errors array — handle gracefully
    if (json.errors?.length) {
      console.warn('AniList error:', json.errors[0].message)
      return null
    }
    return json.data || null
  } catch (err) {
    // When AniList rate-limits, its reply can arrive without the headers the
    // browser needs to read it, so it shows up here as a network error rather
    // than a 429. If the device is online, treat it like a 429: pause the
    // whole queue for a bit and retry, instead of failing every request.
    const online = typeof navigator === 'undefined' || navigator.onLine !== false
    if (err instanceof TypeError && online && attempt < 2) {
      const waitSeconds = 10 * 2 ** attempt
      pausedUntil = Math.max(pausedUntil, Date.now() + waitSeconds * 1000)
      setBusy(true)
      await sleep(waitSeconds * 1000)
      return anilistFetch(query, variables, attempt + 1)
    }
    console.error('AniList fetch error:', err)
    return null
  }
}

// Short, stable key for a query + variables pair (FNV-1a, 32-bit).
function hashKey(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36) + text.length.toString(36)
}

/**
 * `anilistFetch` with caching. Successful results are kept for `ttl` ms
 * (and in localStorage too when `persist` is set — public lists only);
 * failures are never cached, so the next call retries.
 */
export function anilistFetchCached(query, variables = {}, { ttl = 10 * 60 * 1000, persist = false } = {}) {
  const key = `anilist:q:${hashKey(query.replace(/\s+/g, ' ') + JSON.stringify(variables))}`
  return withCache(key, ttl, async () => {
    const data = await anilistFetch(query, variables)
    if (!data) throw new Uncached(null)
    if (data === NOT_FOUND) throw new Uncached(NOT_FOUND)
    return data
  }, { persist })
}
