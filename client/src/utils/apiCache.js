// client/src/utils/apiCache.js
// Lightweight TTL cache shared across the realms' search utils.
//
// Every entry lives in a module-level `Map` for the tab's lifetime. Entries
// cached with `{ persist: true }` are also written to localStorage, so they
// survive a reload: use that only for public lists that are the same for
// everyone (dashboard rails, the Archive) — never for anything personal,
// and not for per-title pages, which would leave a browsing history behind.

const cache = new Map()      // key -> { value, expiresAt }
const pending = new Map()    // key -> in-flight Promise (dedupes concurrent calls)

function getCached(key) {
  const entry = cache.get(key)
  if (!entry) return undefined
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return undefined
  }
  return entry.value
}

// A tab can stay open for days: past this many, expired entries go, then the oldest
const MAX_KEPT = 400
function setCached(key, value, ttlMs) {
  if (cache.size >= MAX_KEPT) {
    for (const [k, e] of cache) if (e.expiresAt < Date.now()) cache.delete(k)
    for (const k of cache.keys()) { if (cache.size < MAX_KEPT * .75) break; cache.delete(k) }
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

// ── localStorage layer ────────────────────────────────────────────────────────
// Bump the version when a cached payload changes shape, so old entries are
// ignored instead of breaking a page.
const STORE_PREFIX = 'ygg:cache:v1:'
const MAX_PERSISTED = 40
// An expired list is kept a while longer as a stale copy. One that ran out
// lately may be shown straight away (`early`) while the new one is fetched for
// the next visit; any other only when that fetch fails (offline, AniList down).
const STALE_SHOW_MS = 24 * 60 * 60 * 1000
const STALE_KEEP_MS = 7 * 24 * 60 * 60 * 1000
const staleUntil = entry => entry.expiresAt + STALE_KEEP_MS

function getStore() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null // storage disabled (privacy mode, blocked cookies)
  }
}

function persistedKeys(store) {
  const keys = []
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i)
    if (k && k.startsWith(STORE_PREFIX)) keys.push(k)
  }
  return keys
}

function readEntry(store, storeKey) {
  try {
    const entry = JSON.parse(store.getItem(storeKey))
    return entry && typeof entry.expiresAt === 'number' ? entry : null
  } catch {
    return null
  }
}

// Removes expired or unreadable entries, then the soonest-to-expire ones
// until at most `keep` remain.
function prune(store, keep = MAX_PERSISTED) {
  const live = []
  for (const k of persistedKeys(store)) {
    const entry = readEntry(store, k)
    if (!entry || staleUntil(entry) <= Date.now()) store.removeItem(k)
    else live.push({ k, expiresAt: entry.expiresAt })
  }
  live.sort((a, b) => a.expiresAt - b.expiresAt)
  while (live.length > keep) store.removeItem(live.shift().k)
}

function readPersisted(key) {
  const store = getStore()
  if (!store) return undefined
  const storeKey = STORE_PREFIX + key
  const entry = readEntry(store, storeKey)
  if (!entry) return undefined
  if (staleUntil(entry) <= Date.now()) {
    store.removeItem(storeKey)
    return undefined
  }
  return entry
}

/** Whether a stored entry is still fresh (not just kept as a stale copy). */
const isFresh = entry => entry.expiresAt > Date.now()

function writePersisted(key, value, expiresAt) {
  const store = getStore()
  if (!store) return
  const payload = JSON.stringify({ value, expiresAt })
  try {
    prune(store, MAX_PERSISTED - 1)
    store.setItem(STORE_PREFIX + key, payload)
  } catch {
    // Quota full: drop every cached list and try once more. The cache is
    // only a speed-up, so giving up silently is fine.
    try {
      prune(store, 0)
      store.setItem(STORE_PREFIX + key, payload)
    } catch { /* ignore */ }
  }
}

// Clear out expired entries once per page load.
{
  const store = getStore()
  if (store) { try { prune(store) } catch { /* ignore */ } }
}

/**
 * Thrown from inside a `withCache` callback to hand `value` back to the
 * caller WITHOUT caching it — for helpers that swallow errors and return a
 * fallback ([] / null). Without this, one failed request was cached as
 * "no results" for the whole TTL.
 */
export class Uncached {
  constructor(value) { this.value = value }
}

const isAbort = (err) =>
  err?.name === 'AbortError' || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED'

/**
 * Runs `fn()` and caches its resolved value under `key` for `ttlMs`.
 * - A fresh, unexpired hit returns immediately with no network call.
 * - Concurrent calls with the same key while one is in flight share the
 *   same promise instead of firing duplicate requests.
 * - Rejections are never cached — a failed call is retried next time.
 * - `{ persist: true }` also keeps the value in localStorage, so it outlives
 *   a reload. Public, non-personal data only.
 * - `{ early: true }`, with persist: up to a day after it expired it is still
 *   handed out while the new one is fetched. For lists that stand alone, not
 *   the first page of one that goes on.
 */
export async function withCache(key, ttlMs, fn, { persist = false, early = false } = {}) {
  const hit = getCached(key)
  if (hit !== undefined) return hit

  // A stored one that is too old is still there to fall back on if this fetch fails
  const stale = persist ? readPersisted(key) : undefined
  if (stale && isFresh(stale)) {
    cache.set(key, stale)
    return stale.value
  }
  if (stale && early && stale.expiresAt + STALE_SHOW_MS > Date.now()) {
    if (!pending.has(key)) withCache(key, ttlMs, fn, { persist }).catch(() => { /* next time, then */ })
    return stale.value
  }

  if (pending.has(key)) {
    try {
      return await pending.get(key)
    } catch (err) {
      // The shared request was cancelled by the caller that started it
      // (it left the page). That cancellation isn't ours: fetch again.
      if (!isAbort(err)) throw err
      if (pending.has(key)) return withCache(key, ttlMs, fn, { persist, early })
    }
  }

  const promise = (async () => {
    try {
      const value = await fn()
      setCached(key, value, ttlMs)
      if (persist) writePersisted(key, value, Date.now() + ttlMs)
      return value
    } catch (err) {
      // Offline or the source is down: an older copy beats an empty page.
      if (stale && !isAbort(err)) return stale.value
      if (err instanceof Uncached) return err.value
      throw err
    } finally {
      pending.delete(key)
    }
  })()

  pending.set(key, promise)
  return promise
}
