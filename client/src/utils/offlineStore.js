// A tiny IndexedDB key-value store for the offline layer. IndexedDB holds
// far more than localStorage (whole lists for heavy users) and doesn't block
// the page while it reads or writes. Falls back to memory when IndexedDB is
// unavailable (some private modes), so the app still works, just without
// the offline copy surviving a reload.

const DB_NAME = 'yggdrasil-offline'
const STORE = 'kv'
let dbPromise = null
const memory = new Map()

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null)
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

function run(mode, fn) {
  return openDb().then(db => new Promise(resolve => {
    if (!db) return resolve(fn(null))
    try {
      const tx = db.transaction(STORE, mode)
      const store = tx.objectStore(STORE)
      const req = fn(store)
      tx.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined)
      tx.onerror = () => resolve(undefined)
      tx.onabort = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  }))
}

export async function idbGet(key) {
  const db = await openDb()
  if (!db) return memory.get(key)
  return run('readonly', s => s.get(key))
}

export async function idbSet(key, value) {
  const db = await openDb()
  if (!db) { memory.set(key, value); return }
  await run('readwrite', s => s.put(value, key))
}

export async function idbDelete(key) {
  const db = await openDb()
  if (!db) { memory.delete(key); return }
  await run('readwrite', s => s.delete(key))
}

/** Remove every key that starts with `prefix`. */
export async function idbClearPrefix(prefix) {
  const db = await openDb()
  if (!db) {
    for (const k of [...memory.keys()]) if (String(k).startsWith(prefix)) memory.delete(k)
    return
  }
  const keys = (await run('readonly', s => s.getAllKeys())) || []
  await Promise.all(keys.filter(k => String(k).startsWith(prefix)).map(k => run('readwrite', s => s.delete(k))))
}
