// Offline mode for the signed-in user's own data.
//
// Reading: every list, Top 10 and summary the server returns is copied to
// this device (IndexedDB). When a later request can't reach the server, the
// copy is handed back instead, so My List, the Dashboards and Analytics keep
// working on a plane or the underground.
//
// Writing: adding, editing and deleting list entries while offline is saved
// to an outbox on this device and the page carries on as if it had saved.
// When the connection returns (or, if it only dropped for a moment, after a
// short wait) the outbox is sent in order; entries created
// offline get their real ids then. Top 10 and account changes still need a
// connection.
//
// Everything is kept per user and wiped on sign-out.
import axios from 'axios'
import { idbGet, idbSet, idbClearPrefix } from './offlineStore'

const MEDIA = /^\/api\/media\/(anime|manga|drama|screen)(?:\/([^/?#]+))?$/
const READ_ONLY = /^\/api\/(animetop10|mangatop10|top10)(\/|$)|^\/api\/account\/(summary|history|smart-lists|legends|mdl)$/
const TOP10_WRITE = /^\/api\/(animetop10|mangatop10|top10)(\/|$)/
// Lookups on a list by AniList/TMDB id: answered from the cached list
const ID_FIELDS = { anime: 'anilistId', manga: 'anilistId', drama: 'tmdbId', screen: 'tmdbId' }

const OFFLINE_ID_PREFIX = 'offline-'
export const isOfflineId = id => typeof id === 'string' && id.startsWith(OFFLINE_ID_PREFIX)

// ── who is signed in ─────────────────────────────────────────────────────────
/** The signed-in user's id on this device (the key their offline data is stored under), or null. */
export function userId() {
  try {
    if (!localStorage.getItem('mimir_token')) return null
    const u = JSON.parse(localStorage.getItem('ygg:user') || 'null')
    return u ? String(u.id || u._id || u.email || '') || null : null
  } catch {
    return null
  }
}
const prefix = uid => `u:${uid}:`
const OUTBOX = 'outbox'

// ── state the UI can watch ───────────────────────────────────────────────────
let status = { pending: 0, syncing: false }
const listeners = new Set()
function setStatus(patch) {
  status = { ...status, ...patch }
  listeners.forEach(fn => fn(status))
}
export const getOfflineStatus = () => status
export function subscribeOffline(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// ── request helpers ──────────────────────────────────────────────────────────
function pathOf(config) {
  const url = config?.url || ''
  if (!url.startsWith('/api/')) return null
  return url.split(/[?#]/)[0]
}
function paramsOf(config) {
  const out = {}
  const url = config?.url || ''
  const q = url.includes('?') ? url.slice(url.indexOf('?') + 1) : ''
  for (const [k, v] of new URLSearchParams(q)) out[k] = v
  for (const [k, v] of Object.entries(config?.params || {})) if (v != null) out[k] = String(v)
  return out
}
function cacheKey(path, params) {
  const q = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&')
  return q ? `${path}?${q}` : path
}
// No answer at all: offline, DNS failure, server unreachable
const isNetworkError = err => !err?.response && err?.code !== 'ERR_CANCELED' && err?.name !== 'CanceledError'

function fakeResponse(config, data, status = 200, extra = {}) {
  return { data, status, statusText: 'OK (offline)', headers: {}, config, request: null, ...extra }
}

function parseBody(config) {
  const d = config?.data
  if (d == null) return {}
  if (typeof d === 'string') { try { return JSON.parse(d) } catch { return {} } }
  return d
}

// Changes to the copy and the outbox read, then write: one at a time, across
// tabs too where the browser can, so two at once can't undo each other.
const locks = () => (typeof navigator === 'undefined' ? undefined : navigator.locks)
let chain = Promise.resolve()
function exclusive(fn) {
  if (locks()) return locks().request('ygg-offline', fn)
  const run = chain.then(fn)
  chain = run.catch(() => {})
  return run
}

// ── the cached lists ─────────────────────────────────────────────────────────
async function readList(uid, type) {
  const hit = await idbGet(prefix(uid) + `/api/media/${type}`)
  return Array.isArray(hit?.data) ? hit.data : null
}
async function writeList(uid, type, list) {
  await idbSet(prefix(uid) + `/api/media/${type}`, { data: list })
}
function patchList(uid, type, fn) {
  return exclusive(async () => {
    const list = await readList(uid, type)
    if (list) await writeList(uid, type, fn(list))
  })
}

async function readOutbox(uid) {
  const v = await idbGet(prefix(uid) + OUTBOX)
  return Array.isArray(v) ? v : []
}
async function writeOutbox(uid, ops) {
  await idbSet(prefix(uid) + OUTBOX, ops)
  setStatus({ pending: ops.length })
}

const sameTitle = (type, a, b) => {
  const idField = ID_FIELDS[type]
  return a[idField] != null && String(a[idField]) === String(b[idField])
    && (idField !== 'tmdbId' || (a.tmdbKind || 'tv') === (b.tmdbKind || 'tv'))
}

/** The cached list with changes still waiting in the outbox applied. */
function applyOutbox(list, ops, type) {
  let out = list.slice()
  for (const op of ops) {
    if (op.type !== type) continue
    if (op.method === 'post') {
      // Already there: its add was answered a moment ago
      if (!out.some(e => sameTitle(type, e, op.entry))) out = [op.entry, ...out]
    }
    else if (op.method === 'put') out = out.map(e => (e._id === op.id ? { ...e, ...op.data, updatedAt: op.at, pendingSync: true } : e))
    else if (op.method === 'delete') {
      // An add that arrived unseen is in the list under its real id
      const add = ops.find(o => o.method === 'post' && o.entry._id === op.id)
      out = out.filter(e => e._id !== op.id && !(add && sameTitle(type, e, add.entry)))
    }
  }
  return out
}

/** What a list request asked for: the whole list or one title. */
function pick(list, type, params) {
  let data = list
  const idField = ID_FIELDS[type]
  if (params[idField] != null) {
    data = data.filter(e => String(e[idField]) === String(params[idField]))
    if (idField === 'tmdbId' && params.tmdbKind) data = data.filter(e => (e.tmdbKind || 'tv') === params.tmdbKind)
  }
  return data
}

// ── answering from the device ────────────────────────────────────────────────
async function answerRead(path, params, uid) {
  const m = path.match(MEDIA)
  if (m && !m[2]) {
    const type = m[1]
    const list = await readList(uid, type)
    if (!list) return null
    const ops = await readOutbox(uid)
    return pick(applyOutbox(list, ops, type), type, params)
  }
  if (m && m[2]) {
    const list = await readList(uid, m[1])
    if (!list) return null
    const ops = await readOutbox(uid)
    return applyOutbox(list, ops, m[1]).find(e => e._id === m[2]) ?? null
  }
  const hit = await idbGet(prefix(uid) + cacheKey(path, params))
  return hit ? hit.data : null
}

/** This device's copy of a whole list ('anime', 'manga', ...), to show while the server is asked; null without one. */
export async function deviceList(type) {
  const uid = userId()
  return uid ? answerRead(`/api/media/${type}`, {}, uid).catch(() => null) : null
}

// Coalesce with what's already waiting: edits to an entry made offline go
// into its pending "add"; deleting it cancels an add that was never sent.
function queue(ops, op) {
  if (op.method === 'put' && isOfflineId(op.id)) {
    // Already sent: flushOutbox knows its real id
    if (!ops.some(o => o.method === 'post' && o.entry._id === op.id)) return [...ops, op]
    return ops.map(o => (o.method === 'post' && o.entry._id === op.id
      ? { ...o, data: { ...o.data, ...op.data }, edits: { ...o.edits, ...op.data }, entry: { ...o.entry, ...op.data, updatedAt: op.at } }
      : o))
  }
  // (one that may have arrived is sent again to learn its real id, then deleted)
  if (op.method === 'delete' && isOfflineId(op.id) && ops.some(o => o.method === 'post' && o.entry._id === op.id && !o.sentAt)) {
    return ops.filter(o => !(o.id === op.id || (o.method === 'post' && o.entry._id === op.id)))
  }
  if (op.method === 'put') {
    const last = ops[ops.length - 1]
    if (last && last.method === 'put' && last.id === op.id) {
      return [...ops.slice(0, -1), { ...last, data: { ...last.data, ...op.data }, at: op.at }]
    }
  }
  return [...ops, op]
}

async function saveForLater(config, path, uid) {
  const m = path.match(MEDIA)
  const method = config.method.toLowerCase()
  const type = m[1]
  const at = new Date().toISOString()
  const data = parseBody(config)
  let ops = await readOutbox(uid)
  let response

  if (method === 'post' && !m[2]) {
    // The same title can't be added twice
    const list = applyOutbox((await readList(uid, type)) || [], ops, type)
    if (list.some(e => sameTitle(type, e, data))) return { conflict: true }
    // Undo after a delete sends the original added date
    const entry = { ...data, _id: OFFLINE_ID_PREFIX + Math.random().toString(36).slice(2, 10), createdAt: data.createdAt || at, updatedAt: at, pendingSync: true }
    // It may have arrived though no answer came back: see alreadyAdded
    const sentAt = !config._ygHeld && navigator.onLine !== false ? at : undefined
    ops = queue(ops, { method, type, path, data, entry, at, sentAt })
    response = fakeResponse(config, entry, 201, { offlineQueued: true })
  } else if (method === 'put' && m[2]) {
    const list = applyOutbox((await readList(uid, type)) || [], ops, type)
    const current = list.find(e => e._id === m[2]) || { _id: m[2] }
    ops = queue(ops, { method, type, path, id: m[2], data, at })
    response = fakeResponse(config, { ...current, ...data, updatedAt: at, pendingSync: true }, 200, { offlineQueued: true })
  } else if (method === 'delete' && m[2]) {
    ops = queue(ops, { method, type, path, id: m[2], at })
    response = fakeResponse(config, { message: 'Deleted (will sync)' }, 200, { offlineQueued: true })
  } else {
    return null
  }
  await writeOutbox(uid, ops)
  return { response }
}

// A change to an entry with older changes still waiting has to join them:
// sent on its own, the older ones would later be saved over it.
async function mustWait(uid, method, m) {
  const ops = (await readOutbox(uid)).filter(o => o.type === m[1])
  return method === 'post' ? ops.length > 0 : ops.some(o => o.id === m[2] || o.entry?._id === m[2] || (idMap[m[2]] && o.id === idMap[m[2]]))
}

// ── sending the outbox ───────────────────────────────────────────────────────
let flushing = null
const RETRY = 5000
let retryIn = RETRY
let retryTimer = null
// The browser only says "online" when the whole connection comes back, not
// after one failed request, so whatever is waiting is tried again by itself.
function retryLater() {
  if (retryTimer) return
  retryTimer = setTimeout(() => { retryTimer = null; flushOutbox() }, retryIn)
  retryIn = Math.min(retryIn * 2, 60000)
}
const idMap = {} // offline id → the real one, for entries sent since this page opened
// One tab sends for all of them; it tells the others the new ids and that
// their lists are out of date
let tabs = null
const tellTabs = message => { try { tabs?.postMessage({ uid: userId(), ...message }) } catch { /* no other tab hears it */ } }
function onTabMessage({ data }) {
  if (!data || data.uid !== userId()) return
  if (data.sent) Object.assign(idMap, data.sent)
  if (data.synced) {
    readOutbox(data.uid).then(ops => setStatus({ pending: ops.length }))
    window.dispatchEvent(new CustomEvent('ygg:offline-synced', { detail: data.synced }))
  }
}

// The outbox once `op`, its first entry, has been answered. It is read again
// first, because an edit can be saved offline while `op` is on its way, and
// queue() may have folded that edit into `op` itself.
function withoutSent(ops, op) {
  const [first, ...rest] = ops
  if (JSON.stringify(first) === JSON.stringify(op)) return rest
  const realId = op.method === 'post' ? idMap[op.entry._id] : null
  if (first?.method === 'post' && op.method === 'post' && first.entry._id === op.entry._id) {
    // Added, then edited: what's left is an edit of the real entry
    return realId ? [{ method: 'put', type: op.type, path: `${op.path}/${realId}`, id: realId, data: first.data, at: first.at }, ...rest] : rest
  }
  return ops // a newer version of the same edit: send that too
}

// An add can reach the server and its answer still be lost; sending it again
// then finds the title already there. Returns that entry if it was made when
// this add was sent (not on another device before or after), else null. A later
// try is dated when the title was added here; an Undo carries the title's
// original date, which then has to be the same.
async function alreadyAdded(op) {
  const idField = ID_FIELDS[op.type]
  if (op.data[idField] == null) return null
  // (without its kind, TMDB's number would only be looked for among series)
  const kind = op.data.tmdbKind ? { tmdbKind: op.data.tmdbKind } : {}
  const { data } = await axios.get(op.path, { params: { [idField]: op.data[idField], ...kind }, _ygReplay: true })
  const entry = Array.isArray(data) && data.find(e => !isOfflineId(e._id) && sameTitle(op.type, e, op.data))
  if (!entry) return null
  if (op.data.createdAt) return +new Date(entry.createdAt) === +new Date(op.data.createdAt) ? entry : null
  const made = +new Date(entry.createdAt)
  return made === +new Date(op.at) || Math.abs(made - new Date(op.sentAt || op.at)) < 5 * 60000 ? entry : null
}

/** Send everything saved offline. Safe to call any time. */
export function flushOutbox() {
  if (flushing) return flushing
  // One tab at a time: two would send everything twice
  const send = async () => {
    const uid = userId()
    if (!uid) { setStatus({ pending: 0, syncing: false }); return }
    let ops = await readOutbox(uid)
    // (without a connection nothing goes out; 'online' starts this again)
    const offline = navigator.onLine === false
    setStatus({ pending: ops.length, syncing: ops.length > 0 && !offline })
    if (!ops.length || offline) return
    const failed = []
    const types = new Set()
    let synced = 0
    while (ops.length) {
      let op = ops[0]
      if (op.method === 'post' && !op.sentAt) {
        // When it first went out, for alreadyAdded should its answer be lost
        const next = await exclusive(async () => {
          if (userId() !== uid) return null
          const [first, ...rest] = await readOutbox(uid)
          if (first?.method !== 'post' || first.entry._id !== op.entry._id) return null
          const marked = [{ ...first, sentAt: new Date().toISOString() }, ...rest]
          await writeOutbox(uid, marked)
          return marked
        }).catch(() => null)
        if (!next) break
        ops = next
        op = ops[0]
      }
      const id = op.id && (idMap[op.id] || op.id)
      const url = op.method === 'post' ? op.path : op.path.replace(/[^/]+$/, id)
      let edits = null // made to an add whose first answer was lost: still to send
      try {
        let saved
        try {
          saved = (await axios({ method: op.method, url, data: op.method === 'delete' ? undefined : op.data, _ygReplay: true, headers: { 'X-Changed-At': op.at } })).data
        } catch (err) {
          const s = err.response?.status
          // Deleted already: that's what was asked for
          if (s === 409 && op.method === 'post') saved = await alreadyAdded(op)
          if (!saved && !(s === 404 && op.method === 'delete')) throw err
          if (!saved) await patchList(uid, op.type, l => l.filter(e => e._id !== id)).catch(() => {})
          if (saved) edits = op.edits
        }
        if (op.method === 'post' && saved?._id) {
          idMap[op.entry._id] = saved._id
          tellTabs({ sent: { [op.entry._id]: saved._id } })
        }
        synced++
        types.add(op.type)
      } catch (err) {
        const s = err.response?.status
        if (!err.response || s === 401 || s === 408 || s === 429 || s >= 500) { // try again later
          if (s !== 401) retryLater()
          break
        }
        // The server said no (already in your list, removed elsewhere, ...)
        failed.push({ op, message: err.response?.data?.message || `Error ${s}` })
        types.add(op.type)
      }
      const left = await exclusive(async () => {
        if (userId() !== uid) return null // signed out meanwhile: the outbox is gone
        let next = withoutSent(await readOutbox(uid), op)
        const realId = idMap[op.entry?._id]
        // Later changes to it follow it to its real id, also after a reload
        if (realId) next = next.map(o => (o.id === op.entry._id ? { ...o, id: realId, path: `${op.path}/${realId}` } : o))
        // (unless a newer edit, or a delete, was just put there for it)
        if (edits && next[0]?.id !== realId) next = [{ method: 'put', type: op.type, path: `${op.path}/${realId}`, id: realId, data: edits, at: op.entry.updatedAt }, ...next]
        await writeOutbox(uid, next)
        return next
      }).catch(() => null) // this device's storage failed: carry on another time
      if (!left) break
      ops = left
    }
    if (!ops.length) retryIn = RETRY
    setStatus({ syncing: false })
    if (synced || failed.length) {
      const detail = { synced, failed, types: [...types] }
      window.dispatchEvent(new CustomEvent('ygg:offline-synced', { detail }))
      tellTabs({ synced: detail })
    }
  }
  flushing = (locks() ? locks().request('ygg-outbox', send) : send()).finally(() => { flushing = null })
  return flushing
}

/** Forget what's kept on this device for a user; `keepUnsent` spares changes not sent yet. */
export async function clearOfflineData(uid = userId(), { keepUnsent = false } = {}) {
  if (!uid) return
  await exclusive(async () => {
    const ops = keepUnsent ? await readOutbox(uid) : []
    await idbClearPrefix(prefix(uid))
    if (ops.length) await idbSet(prefix(uid) + OUTBOX, ops)
  }).catch(() => {})
  clearTimeout(retryTimer)
  retryTimer = null
  retryIn = RETRY
  setStatus({ pending: 0 })
}

// ── install ──────────────────────────────────────────────────────────────────
let installed = false

export function installOffline() {
  if (installed) return
  installed = true
  if (typeof BroadcastChannel !== 'undefined') {
    tabs = new BroadcastChannel('ygg-offline')
    tabs.onmessage = onTabMessage
  }

  axios.interceptors.request.use(async config => {
    const uid = userId()
    // Whose request it is: an answer after someone else signs in isn't theirs
    config._ygUid = uid
    const m = pathOf(config)?.match(MEDIA)
    const method = (config.method || 'get').toLowerCase()
    if (!uid || !m || method === 'get' || config._ygReplay) return config
    if (!await mustWait(uid, method, m)) {
      // Added offline and sent since: the entry has its real id now
      const real = m[2] && idMap[m[2]]
      return real ? { ...config, url: config.url.replace(m[2], real) } : config
    }
    // Answered below like any request that got no reply: saved to the outbox
    return { ...config, _ygHeld: true, adapter: c => Promise.reject(Object.assign(new Error('Waiting for older changes'), { config: c })) }
  })

  axios.interceptors.response.use(
    async res => {
      const uid = userId()
      const path = pathOf(res.config)
      if (!uid || uid !== res.config._ygUid || !path || res.offlineQueued) return res
      const method = (res.config.method || 'get').toLowerCase()
      const m = path.match(MEDIA)
      try {
        if (method === 'get' && (m || READ_ONLY.test(path))) {
          const params = paramsOf(res.config)
          // Only the whole list is worth keeping: lookups are answered from it
          // Only the newest page of history (no `before`): older pages would pile up
          const olderPage = path === '/api/account/history' && params.before
          if (!olderPage && (!m || (!m[2] && !Object.keys(params).length) || READ_ONLY.test(path))) {
            await idbSet(prefix(uid) + cacheKey(path, params), { data: res.data })
          }
          // Changes still waiting to be sent show in what the server returns too
          // (but alreadyAdded has to see what is really there)
          if (!res.config._ygReplay && m && !m[2] && Array.isArray(res.data)) {
            const ops = await readOutbox(uid)
            if (ops.some(o => o.type === m[1])) res.data = pick(applyOutbox(res.data, ops, m[1]), m[1], params)
          }
        } else if (TOP10_WRITE.test(path) && Array.isArray(res.data?.entries)) {
          // The answer is the whole board: keep it under the address it's read from
          const [, , kind, region] = path.split('/')
          await idbSet(`${prefix(uid)}/api/${kind}/${kind === 'top10' ? region : 'list'}`, { data: res.data })
        } else if (method === 'put' && path === '/api/account/smart-lists' && Array.isArray(res.data?.lists)) {
          await idbSet(prefix(uid) + path, { data: res.data })
        } else if (method === 'put' && path === '/api/account/mdl') {
          await idbSet(prefix(uid) + path, { data: res.data })
        } else if (method === 'put' && path === '/api/account/legends' && res.data?.lists) {
          const data = { ...res.data }
          delete data.position // of the change, not part of the lists
          await idbSet(prefix(uid) + path, { data })
        } else if (m) {
          // Keep the device copy in step with changes the server accepted
          const type = m[1]
          if (method === 'post' && !m[2] && res.data?._id) await patchList(uid, type, l => [res.data, ...l.filter(e => e._id !== res.data._id)])
          if (method === 'put' && m[2] && res.data?._id) await patchList(uid, type, l => l.map(e => (e._id === m[2] ? res.data : e)))
          if (method === 'delete' && m[2]) await patchList(uid, type, l => l.filter(e => e._id !== m[2]))
        }
      } catch { /* the copy is a bonus; never break the real answer */ }
      return res
    },
    async err => {
      const config = err?.config
      const uid = userId()
      const path = pathOf(config)
      if (!config || !uid || uid !== config._ygUid || !path || config._ygReplay || !isNetworkError(err)) throw err
      const method = (config.method || 'get').toLowerCase()
      const m = path.match(MEDIA)

      if (method === 'get' && (m || READ_ONLY.test(path))) {
        const data = await answerRead(path, paramsOf(config), uid)
        if (data == null) throw err
        return fakeResponse(config, data, 200, { fromOfflineCopy: true })
      }
      if (m && ['post', 'put', 'delete'].includes(method)) {
        // Couldn't be kept here either: say it wasn't saved
        const saved = await exclusive(() => saveForLater(config, path, uid)).catch(() => null)
        if (saved?.conflict) {
          const e = new Error('This title is already in your list')
          e.response = { status: 409, data: { message: 'This title is already in your list' } }
          e.config = config
          throw e
        }
        if (saved?.response) { retryLater(); return saved.response }
      }
      if (TOP10_WRITE.test(path) && method !== 'get') {
        err.response = { status: 503, data: { message: 'You’re offline. Top 10 changes need a connection.' } }
      }
      throw err
    },
  )

  // Load the outbox size for the status bar, then try to send it.
  const uid = userId()
  if (uid) readOutbox(uid).then(ops => setStatus({ pending: ops.length }))
  window.addEventListener('online', () => { retryIn = RETRY; setTimeout(flushOutbox, 1500) })
  if (typeof navigator === 'undefined' || navigator.onLine !== false) setTimeout(flushOutbox, 3000)
}
