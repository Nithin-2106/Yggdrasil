// "N behind": how far each Reading entry trails the latest released
// chapter. The latest chapter comes from MangaUpdates (the same lookup as
// the Info page's Release Ledger), or from AniList's chapter count once a
// title has finished. Results are kept for the tab and in localStorage for
// a few hours, so a visit doesn't refetch them; MangaUpdates is asked at
// most three titles at a time, and only for Reading entries (the Dashboard
// also asks about the last planned ones, for its week).
import { useEffect, useSyncExternalStore } from 'react'
import { anilistFetch } from '../../utils/anilistClient'
import { fetchMangaUpdates, MU_UNAVAILABLE } from '../../utils/mangaUpdates'
import { readHiddenLedgers } from './info/infoUtils'
import { rhythmOf } from './releaseRhythm'

const STORE_KEY  = 'val:latest-ch:v2'
const TTL        = 4 * 60 * 60 * 1000
const FAIL_TTL   = 10 * 60 * 1000 // a failed lookup waits a while before retrying
const MU_PARALLEL = 3
const ANILIST_BATCH = 50

// anilistId -> { latest: number|null, at: ms, failed?: true, last?, gap? }
// (last and gap: see releaseRhythm.js)
let results = readStore()
let shown = results // what the pages have been told; follows a moment later
let telling = 0
const listeners = new Set()
const queued  = new Set()   // ids waiting for, or in, a lookup
let pumping = false
let account = 0 // goes up when someone signs out or in

function readStore() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}')
    const now = Date.now()
    const out = {}
    for (const [id, r] of Object.entries(raw || {})) {
      if (r && typeof r.at === 'number' && !r.failed && now - r.at < TTL) out[id] = r
    }
    return out
  } catch { return {} }
}

function writeStore() {
  try {
    const keep = {}
    for (const [id, r] of Object.entries(results)) if (!r.failed) keep[id] = r
    window.localStorage.setItem(STORE_KEY, JSON.stringify(keep))
  } catch { /* storage full or blocked */ }
}

function tell() {
  clearTimeout(telling)
  telling = 0
  shown = results
  writeStore()
  listeners.forEach(fn => fn())
}
// Answers come in one by one: pages hear about them a few times a second
// at most, not redrawing the whole list for each
function publish(updates) {
  results = { ...results, ...updates }
  telling ||= setTimeout(tell, 250)
}

/** Look a title up again (its MangaUpdates match was hidden or brought back). */
export function forgetLatest(id) {
  results = { ...results }
  delete results[id]
  tell()
}

// No connection: lookups wait for it instead of being filed as failures
export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function fresh(id) {
  const r = results[id]
  if (!r) return false
  return Date.now() - r.at < (r.failed ? FAIL_TTL : TTL)
}

const MEDIA_QUERY = `
  query ($ids: [Int]) {
    Page(perPage: ${ANILIST_BATCH}) {
      media(id_in: $ids, type: MANGA) {
        id
        title { english romaji native }
        startDate { year }
        countryOfOrigin
        status
        chapters
      }
    }
  }
`

const toNumber = v => {
  const n = parseFloat(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

// Runs `fn` over `items`, at most `limit` at once.
async function eachLimited(items, limit, fn) {
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++]
      await fn(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}

async function lookUp(ids) {
  const mine = account
  // One AniList request per 50 titles gives the names MangaUpdates is
  // searched by, and the final count for finished titles.
  const media = new Map(), answered = new Set()
  for (let i = 0; i < ids.length; i += ANILIST_BATCH) {
    const chunk = ids.slice(i, i + ANILIST_BATCH)
    const data = await anilistFetch(MEDIA_QUERY, { ids: chunk })
    if (data?.Page) chunk.forEach(id => answered.add(id))
    ;(data?.Page?.media || []).forEach(m => media.set(m.id, m))
  }

  const now = Date.now()
  const done = {}
  const needMu = []
  // "Not this series": MangaUpdates' count would be another title's
  const wrongMatch = new Set(readHiddenLedgers().map(Number))
  for (const id of ids) {
    const m = media.get(id)
    // One AniList no longer has stays lost however often it is asked
    if (!m && answered.has(id)) { done[id] = { latest: null, at: now }; continue }
    if (!m) { if (!isOffline()) done[id] = { latest: null, at: now, failed: true }; continue }
    const aniCount = toNumber(m.chapters)
    if ((m.status === 'FINISHED' && aniCount) || wrongMatch.has(id)) done[id] = { latest: aniCount, at: now }
    else needMu.push(m)
  }
  if (mine !== account) return
  if (Object.keys(done).length) publish(done)

  await eachLimited(needMu, MU_PARALLEL, async m => {
    let match = null
    let failed = false
    // A failed lookup (MangaUpdates down, no connection) is retried later;
    // "no confident match" is an answer and is kept.
    try { match = await fetchMangaUpdates(m, { patient: true }) } catch { failed = true }
    if (match === MU_UNAVAILABLE) { match = null; failed = true }
    const latest = toNumber(match?.latestChapter) ?? toNumber(m.chapters)
    if ((failed && latest == null && isOffline()) || mine !== account) return
    publish({ [m.id]: failed && latest == null ? { latest: null, at: Date.now(), failed: true } : { latest, at: Date.now(), ...(match && !match.completed && rhythmOf(match.releases)) } })
  })
}

async function pump() {
  if (pumping) return
  pumping = true
  try {
    while (queued.size) {
      // Offline: keep the queue for when the connection returns
      if (isOffline()) break
      const ids = [...queued].filter(id => !fresh(id))
      if (!ids.length) { queued.clear(); break }
      const mine = account
      try { await lookUp(ids) } catch (err) { console.error('Latest chapter lookup failed:', err) }
      if (mine !== account) continue // another reader's queue by now
      if (isOffline()) {
        ids.forEach(id => { if (fresh(id)) queued.delete(id) })
        break
      }
      ids.forEach(id => queued.delete(id))
      const lost = ids.filter(id => !results[id])
      if (lost.length) publish(Object.fromEntries(lost.map(id => [id, { latest: null, at: Date.now(), failed: true }])))
    }
  } finally {
    pumping = false
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('ygg:account-changed', () => {
    account++
    queued.clear()
    results = {}
    tell()
  })
  // Back online: retry what failed or waited while offline
  window.addEventListener('online', () => {
    for (const [id, r] of Object.entries(results)) {
      if (!r.failed) continue
      r.at = 0 // due again now
      queued.add(Number(id))
    }
    if (queued.size) setTimeout(pump, 2000)
  })
}

/** Look up again what couldn't be read. */
export function askAgain(ids) {
  results = { ...results }
  ids.forEach(id => { if (results[id]?.failed) delete results[id] })
  tell()
  want(ids)
}

function want(ids) {
  let added = false
  for (const id of ids) {
    if (!fresh(id) && !queued.has(id)) { queued.add(id); added = true }
  }
  if (added) pump()
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => shown

const idsOf = (entries, status) => [...new Set(
  (entries || [])
    .filter(m => m.status === status && Number(m.anilistId) > 0)
    .map(m => Number(m.anilistId)),
)]
export const readingIds = entries => idsOf(entries, 'Reading').sort((a, b) => a - b)

// Someone can plan hundreds: only the last ones are asked about
const PLANNED = 20
/** What you're reading, then the titles you planned last. */
export function followedIds(entries) {
  const newest = [...(entries || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return [...new Set([...readingIds(entries), ...idsOf(newest, 'Plan to Read').slice(0, PLANNED)])]
}

/**
 * Latest-chapter results, looked up as needed for `ids` (readingIds or
 * followedIds). Returns `{ [anilistId]: { latest } }`; read with behindOf().
 */
export function useLatestChapters(ids) {
  const snap = useSyncExternalStore(subscribe, getSnapshot)
  const key = ids.join(',')
  useEffect(() => {
    if (key) want(key.split(',').map(Number))
  }, [key])
  return snap
}

/**
 * How many chapters an entry is behind: a number (0 = caught up), or null
 * when it isn't Reading or the latest chapter isn't known. Half chapters
 * count: at 45.5 with chapter 46 out, one is still to read.
 */
export function behindOf(entry, latestMap) {
  if (entry?.status !== 'Reading' || !entry.anilistId) return null
  const latest = latestMap?.[Number(entry.anilistId)]?.latest
  if (!(latest > 0)) return null
  const current = Number(entry.chapters?.current) || 0
  return Math.max(0, Math.ceil(latest - current - 1e-9))
}
