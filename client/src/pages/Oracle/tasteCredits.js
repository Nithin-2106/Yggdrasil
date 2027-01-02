// Credits and community scores for the titles you rated, for the
// Oracle. Kept small (names, ids, roles, one score) and stored on this
// device per user in IndexedDB under the offline layer's "u:<id>:" prefix,
// so it is wiped on sign-out like the rest of your offline copy.
//
// AniList: one request per 50 titles (anime and manga together), through
// the shared rate-limited client. TMDB: one request per series or film
// (details + credits in one call), only for up to TMDB_LIMIT rated titles
// not already stored, three at a time.
import { anilistFetch } from '../../utils/anilistClient'
import { idbGet, idbSet } from '../../utils/offlineStore'
import { userId as signedInId } from '../../utils/offline'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { mapLimit } from '../../utils/tmdbSearch'
import { tmdbGet } from '../TmdbRealm/tmdb'
import { creditKey, ratingOf } from './tasteModel'

const TTL = 30 * 24 * 60 * 60 * 1000
const BATCH = 50
const ANILIST_LIMIT = 300 // rated anime + manga looked up, highest scores first
const TMDB_LIMIT = 100
const ENOUGH = 20 // community scores an Info page needs to know your leanings
const storeKey = uid => `u:${uid}:taste:credits:v2`

const QUERY = `
  query ($ids: [Int]) {
    Page(perPage: ${BATCH}) {
      media(id_in: $ids) {
        id
        type
        averageScore
        meanScore
        studios(isMain: true) { nodes { id name } }
        staff(sort: [RELEVANCE], perPage: 6) { edges { role node { id name { full } } } }
      }
    }
  }
`

// Roles worth naming; assistants, episode work and theme songs are left out
const KEY_ROLE = /^(original creator|original story|story|art|story & art|director|chief director|series director|series composition|script|character design|original character design|music)$/i
export function cleanRole(role) {
  const r = String(role || '').replace(/\s*\(.*\)\s*$/, '').trim()
  return KEY_ROLE.test(r) ? r : null
}

// An anime's "Original Creator" is the author of the manga it adapts: left
// out so one franchise rated in both realms doesn't count its author twice
const SOURCE_ROLE = /^original (creator|story)$/i

/** One AniList media node → the stored record. */
export function fromAniList(m) {
  const score = m.averageScore ?? m.meanScore
  const people = []
  for (const edge of m.staff?.edges || []) {
    const role = cleanRole(edge.role)
    const id = edge.node?.id
    if (!role || id == null || people.some(p => p.id === id)) continue
    if (m.type === 'ANIME' && SOURCE_ROLE.test(role)) continue
    people.push({ id, name: edge.node.name?.full || 'Unknown', role })
  }
  return {
    crowd: Number.isFinite(score) && score > 0 ? score / 10 : null,
    studios: (m.studios?.nodes || []).filter(s => s?.id != null).slice(0, 2).map(s => ({ id: s.id, name: s.name })),
    people,
    cast: [],
  }
}

const WRITING = /^(screenplay|writer|novel|story|original story|author|original concept)$/i
/** A TMDB tv/movie details response with credits → the stored record. */
export function fromTmdb(d) {
  const people = []
  const add = (p, role) => {
    if (p?.id == null || people.some(x => x.id === p.id)) return
    people.push({ id: p.id, name: p.name || 'Unknown', role })
  }
  for (const c of d.created_by || []) add(c, 'Creator')
  const crew = d.credits?.crew || []
  crew.filter(c => c.job === 'Director').slice(0, 3).forEach(c => add(c, 'Director'))
  crew.filter(c => WRITING.test(c.job || '')).slice(0, 3).forEach(c => add(c, 'Writer'))
  const cast = (d.credits?.cast || [])
    .slice()
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .slice(0, 4)
    .filter(c => c?.id != null)
    .map(c => ({ id: c.id, name: c.name || 'Unknown', role: c.character ? `as ${c.character}` : 'Cast' }))
  const votes = Number(d.vote_count) || 0
  return {
    crowd: votes >= 20 && Number(d.vote_average) > 0 ? Number(d.vote_average) : null,
    studios: [],
    people,
    cast,
  }
}

/** Which TMDB titles to look up: your highest and lowest rated (for hot takes). */
export function pickTmdb(entries, have, limit = TMDB_LIMIT) {
  const rated = entries
    .filter(e => isTmdbRealm(e.__type) && e.tmdbId && ratingOf(e) != null && !have(creditKey(e)))
    .sort((a, b) => ratingOf(b) - ratingOf(a))
  if (rated.length <= limit) return rated
  const low = Math.round(limit * 0.3)
  return [...rated.slice(0, limit - low), ...rated.slice(-low)]
}

// ── storage ─────────────────────────────────────────────────────────────────
const memory = new Map() // uid → { key: { at, v } }
// Another account (or none) means another set of credits
if (typeof window !== 'undefined') window.addEventListener('ygg:account-changed', () => memory.clear())

async function loadStored(uid) {
  if (memory.has(uid)) return memory.get(uid)
  let stored = null
  try { stored = await idbGet(storeKey(uid)) } catch { /* unavailable */ }
  const now = Date.now()
  const fresh = {}
  if (stored && typeof stored === 'object') {
    for (const [k, rec] of Object.entries(stored)) if (rec && now - rec.at < TTL) fresh[k] = rec
  }
  memory.set(uid, fresh)
  return fresh
}
async function save(uid, map) {
  // Signed out (or switched account) while this was loading: their data was
  // just wiped from the device, so nothing is written back
  if (signedInId() !== String(uid)) return
  // Merged into what's there, so an older run finishing late can't drop
  // credits a newer one already saved
  const merged = { ...(memory.get(uid) || {}), ...map }
  memory.set(uid, merged)
  try { await idbSet(storeKey(uid), merged) } catch { /* storage full or blocked: memory only */ }
}
/** Just the records, for an Info page: what is stored, topped up with a few titles when that is too little. */
export async function loadCrowd(uid, entries) {
  const stored = valuesOf(await loadStored(uid))
  if (entries.filter(e => stored[creditKey(e)]?.crowd).length >= ENOUGH) return stored
  const missing = entries.filter(e => creditKey(e) && !stored[creditKey(e)]).slice(0, ENOUGH + 4)
  let credits = stored
  if (missing.length) await loadCredits(uid, missing, u => { credits = u.credits })
  return credits
}
const valuesOf = map => Object.fromEntries(Object.entries(map).map(([k, r]) => [k, r.v]))

/**
 * Loads what's missing for `entries` (all realms) and reports progress via
 * `onUpdate({ credits, al, tmdb })`. Each source's status is one of idle,
 * loading, done, partial (some failed), failed, offline. `isLive()` going
 * false stops further updates (results still get stored).
 */
export async function loadCredits(uid, entries, onUpdate, isLive = () => true) {
  const map = { ...(await loadStored(uid)) }
  const status = { al: { state: 'idle', done: 0, total: 0 }, tmdb: { state: 'idle', done: 0, total: 0 } }
  const emit = () => { if (isLive()) onUpdate({ credits: valuesOf(map), al: { ...status.al }, tmdb: { ...status.tmdb } }) }
  const have = k => !!map[k]
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false

  const alWant = entries
    .filter(e => (e.__type === 'anime' || e.__type === 'manga') && e.anilistId && ratingOf(e) != null && !have(creditKey(e)))
    .sort((a, b) => ratingOf(b) - ratingOf(a))
    .slice(0, ANILIST_LIMIT)
  const tmdbWant = pickTmdb(entries, have)
  status.al = { state: alWant.length ? (offline ? 'offline' : 'loading') : 'done', done: 0, total: alWant.length }
  status.tmdb = { state: tmdbWant.length ? (offline ? 'offline' : 'loading') : 'done', done: 0, total: tmdbWant.length }
  emit()
  if (offline) return

  const anilist = (async () => {
    if (!alWant.length) return
    // One id can be on both lists only if it's the same AniList media, so
    // keys are per realm but the request is shared
    const byId = new Map()
    for (const e of alWant) {
      const arr = byId.get(Number(e.anilistId)) || []
      arr.push(e); byId.set(Number(e.anilistId), arr)
    }
    const ids = [...byId.keys()]
    let failed = 0
    for (let i = 0; i < ids.length; i += BATCH) {
      if (!isLive()) break
      const chunk = ids.slice(i, i + BATCH)
      const data = await anilistFetch(QUERY, { ids: chunk })
      if (!data?.Page) { failed += chunk.length; status.al.done += chunk.length; emit(); continue }
      const found = new Map((data.Page.media || []).map(m => [m.id, m]))
      const at = Date.now()
      for (const id of chunk) {
        const m = found.get(id)
        // Missing from AniList (removed or adult-hidden): stored empty so
        // it isn't asked for again every visit
        const v = m ? fromAniList(m) : { crowd: null, studios: [], people: [], cast: [] }
        for (const e of byId.get(id)) map[creditKey(e)] = { at, v }
      }
      status.al.done += chunk.length
      emit()
    }
    status.al.state = failed === 0 ? 'done' : failed >= ids.length ? 'failed' : 'partial'
  })()

  const tmdb = (async () => {
    if (!tmdbWant.length) return
    let failed = 0
    await mapLimit(tmdbWant, 3, async e => {
      if (!isLive()) return
      const kind = e.tmdbKind === 'movie' ? 'movie' : 'tv'
      try {
        const d = await tmdbGet(`${kind}/${e.tmdbId}`, { append_to_response: 'credits' })
        map[creditKey(e)] = { at: Date.now(), v: fromTmdb(d) }
      } catch (err) {
        if (err?.status === 404) map[creditKey(e)] = { at: Date.now(), v: { crowd: null, studios: [], people: [], cast: [] } }
        else failed++
      }
      status.tmdb.done++
      // Redraw every few titles, not on each one
      if (status.tmdb.done % 4 === 0 || status.tmdb.done === tmdbWant.length) emit()
    })
    status.tmdb.state = failed === 0 ? 'done' : failed >= tmdbWant.length ? 'failed' : 'partial'
  })()

  await Promise.all([anilist, tmdb])
  await save(uid, map)
  emit()
}
