// What the shared pages leave on the device while Helheim is open, removed
// when it closes: where a page was scrolled to, the chosen view, titles
// compared, and the pictures and answers the service worker kept.
const drop = (store, is) => { for (const k of Object.keys(store)) if (is(k)) store.removeItem(k) }
const OWN = /^(hel[:-]|\/helheim:|ygg:compare:hel$|ygg:hel(heim)?:)/
const KEPT = /^(yggdrasil-(tmdb|cover))/

const slims = () => { try { return Object.keys(sessionStorage).filter(k => k.startsWith('mid:tv-slim:')) } catch { return [] } }
async function keptUrls() {
  const all = new Map()
  if (!('caches' in window)) return all
  for (const name of await caches.keys()) {
    if (KEPT.test(name)) all.set(name, new Set((await (await caches.open(name)).keys()).map(r => r.url)))
  }
  return all
}

// Stands while there may be something to remove: if the browser is closed before
// that is done, the next start does it (main.jsx)
const FLAG = 'ygg:sweep'
/** At a start with the flag up: everything the service worker kept of titles goes. */
export async function sweep() {
  drop(localStorage, k => OWN.test(k))
  if ('caches' in window) await Promise.all((await caches.keys()).filter(n => KEPT.test(n)).map(n => caches.delete(n)))
  localStorage.removeItem(FLAG)
}

/** Call as Helheim opens; what it returns removes everything left since. */
export function watchTraces() {
  const slim = new Set(slims())
  const before = keptUrls().catch(() => null), mine = String(Math.random())
  try { localStorage.setItem(FLAG, mine) } catch { /* storage blocked */ }
  return async () => {
    try {
      drop(sessionStorage, k => OWN.test(k) || (k.startsWith('mid:tv-slim:') && !slim.has(k)))
      drop(localStorage, k => OWN.test(k))
      // The Archive's views share one record with the other realms'
      const views = JSON.parse(sessionStorage.getItem('ygg:archive:v1') || '[]')
      if (Array.isArray(views) && views.some(v => v?.key?.startsWith('hel|'))) sessionStorage.setItem('ygg:archive:v1', JSON.stringify(views.filter(v => !v?.key?.startsWith('hel|'))))
    } catch { /* storage blocked: nothing was kept */ }
    const old = await before
    if (!old) return
    for (const [name, urls] of await keptUrls()) {
      const cache = await caches.open(name)
      await Promise.all([...urls].filter(u => !old.get(name)?.has(u)).map(u => cache.delete(u)))
    }
    try { if (localStorage.getItem(FLAG) === mine) localStorage.removeItem(FLAG) } catch { /* storage blocked */ }
  }
}
