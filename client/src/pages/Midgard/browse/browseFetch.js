// client/src/pages/Midgard/browse/browseFetch.js
// Fetching discover pages: timeouts, one retry, cancellation, and the
// batching behind the first load and "Show more".
import { withCache } from '../../../utils/apiCache'
import { mapLimit } from '../../../utils/tmdbSearch'
import {
  TYPE_FILTERS, PAGE_TTL, REQUEST_TIMEOUT, MAX_TMDB_PAGES, CONCURRENCY, BATCH_TARGET, MAX_ROUNDS,
  discoverUrl, isValidItem, sortPool,
} from './browseConfig'

export const abortError = () => {
  const e = new Error('Aborted')
  e.name = 'AbortError'
  return e
}
export const isAbort = err => err?.name === 'AbortError'
export const wait = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms)
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(abortError()) }, { once: true })
})

// One request with a timeout. The caller's `signal` cancels it (rejects
// with an AbortError, which is never shown as an error); a stalled proxy
// rejects with "Request timed out" instead of hanging the page.
export async function fetchJson(url, signal) {
  if (signal?.aborted) throw abortError()
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; ctrl.abort() }, REQUEST_TIMEOUT)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const r = await fetch(url, { signal: ctrl.signal })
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

// One discover page, cached in memory for a while (never persisted).
// A failed request gets one more try a moment later (a cold proxy or a
// brief TMDB hiccup), unless the device is offline. Rejects on failure so
// callers can tell an error from an empty page.
export function fetchDiscoverPage(params, signal) {
  const url = discoverUrl(params)
  return withCache(`tmdb:browse:${url}`, PAGE_TTL, async () => {
    let d
    try {
      d = await fetchJson(url, signal)
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      if (isAbort(err) || offline || err.status === 400 || err.status === 404) throw err
      await wait(700, signal)
      d = await fetchJson(url, signal)
    }
    return {
      results: Array.isArray(d?.results) ? d.results : [],
      totalPages: Math.min(Number(d?.total_pages) || 0, MAX_TMDB_PAGES),
    }
  })
}

/**
 * Loads the next batch for a view. `cursors` is { [country]: { next, done } }.
 * Each round fetches the next page of every country that has more (at most
 * CONCURRENCY at once); rounds repeat until BATCH_TARGET new titles or
 * MAX_ROUNDS. New titles are deduplicated against what's already shown
 * (a co-production appears under several countries) and ranked among
 * themselves, then go below the cards already on screen, which keep their
 * places. Resolves { items, cursors, failed }; rejects only when aborted.
 */
export async function loadBatch(view, prev, signal) {
  const countries = TYPE_FILTERS.find(f => f.key === view.realm)?.countries || []
  const cursors = { ...prev.cursors }
  const seen = new Set(prev.items.map(i => i.id))
  const added = []
  let failed = false

  for (let round = 0; round < MAX_ROUNDS && added.length < BATCH_TARGET; round++) {
    const active = countries.filter(c => !cursors[c]?.done)
    if (!active.length) break
    const settled = await mapLimit(active, CONCURRENCY, c =>
      fetchDiscoverPage({ ...view, country: c, sortMode: view.sort, page: cursors[c]?.next || 1 }, signal))
    if (signal.aborted) throw abortError()

    const raw = []
    settled.forEach((res, i) => {
      const c = active[i]
      if (res.status === 'rejected') {
        if (isAbort(res.reason)) return
        failed = true
        return
      }
      const page = cursors[c]?.next || 1
      const { results, totalPages } = res.value
      cursors[c] = { next: page + 1, done: !results.length || page >= totalPages }
      raw.push(...results)
    })
    for (const item of raw) {
      if (seen.has(item.id) || !isValidItem(item, view.realm, view.sort)) continue
      seen.add(item.id)
      added.push(item)
    }
    // Stop at the first failure: what loaded is kept, Retry resumes from
    // the page that failed
    if (failed) break
  }

  // A whole batch of pages with nothing usable: TMDB's tail is all
  // filtered-out titles, so call it the end
  if (!failed && !added.length) for (const c of countries) cursors[c] = { ...(cursors[c] || { next: 1 }), done: true }

  return { items: [...prev.items, ...sortPool(added, view.sort)], cursors, failed, added: added.length }
}
