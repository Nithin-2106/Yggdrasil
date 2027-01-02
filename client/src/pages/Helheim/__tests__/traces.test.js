import { afterEach, expect, it, vi } from 'vitest'
import { sweep, watchTraces } from '../traces'

const store = start => {
  const s = { ...start }
  const hide = (k, value) => Object.defineProperty(s, k, { value, enumerable: false })
  hide('getItem', k => s[k] ?? null); hide('setItem', (k, v) => { s[k] = v }); hide('removeItem', k => { delete s[k] })
  return s
}
const cacheOf = urls => ({ urls: new Set(urls), keys() { return Promise.resolve([...this.urls].map(url => ({ url }))) }, delete(u) { return Promise.resolve(this.urls.delete(u)) } })
afterEach(() => vi.unstubAllGlobals())

it('removes what Helheim left, and nothing of the other realms', async () => {
  const kept = { 'yggdrasil-tmdb-cache': cacheOf(['/old']), 'yggdrasil-cover-images-v3': cacheOf(['/a.jpg']), other: cacheOf(['/x']) }
  const caches = { keys: async () => Object.keys(kept), open: async n => kept[n] }
  const session = store({ 'mid:tv-slim:2:1': 'a', '/midgard:rail:recent': '9', 'ygg:compare:screen': 's', 'ygg:archive:v1': JSON.stringify([{ key: 'screen|popular' }]) }), local = store({ 'ygg:midgard:listView': 'covers' })
  vi.stubGlobal('window', { caches }); vi.stubGlobal('caches', caches)
  vi.stubGlobal('sessionStorage', session); vi.stubGlobal('localStorage', local)
  const clean = watchTraces()
  await new Promise(r => setTimeout(r))
  Object.assign(session, { 'mid:tv-slim:2:9': 'h', 'ygg:compare:hel': 'h', 'hel:explore': 'h', '/helheim:rail:recent': '300', 'ygg:archive:v1': JSON.stringify([{ key: 'screen|popular' }, { key: 'hel|popular' }]) })
  local['ygg:helheim:listView'] = 'covers'
  kept['yggdrasil-tmdb-cache'].urls.add('/new'); kept['yggdrasil-cover-images-v3'].urls.add('/h.jpg'); kept.other.urls.add('/y')
  await clean()
  expect({ ...session }).toEqual({ 'mid:tv-slim:2:1': 'a', '/midgard:rail:recent': '9', 'ygg:compare:screen': 's', 'ygg:archive:v1': JSON.stringify([{ key: 'screen|popular' }]) })
  expect({ ...local }).toEqual({ 'ygg:midgard:listView': 'covers' })
  expect(Object.values(kept).map(c => [...c.urls])).toEqual([['/old'], ['/a.jpg'], ['/x', '/y']])
})

it('clears away at the next start what the browser was closed on', async () => {
  const names = new Set(['yggdrasil-tmdb-cache', 'yggdrasil-cover-images-v3', 'other'])
  const caches = { keys: async () => [...names], open: async () => cacheOf([]), delete: async n => names.delete(n) }
  const local = store({ 'ygg:midgard:listView': 'covers' })
  vi.stubGlobal('window', { caches }); vi.stubGlobal('caches', caches)
  vi.stubGlobal('sessionStorage', store({})); vi.stubGlobal('localStorage', local)
  watchTraces() // and never cleaned
  local['ygg:helheim:listView'] = 'covers'
  expect(local['ygg:sweep']).toBeTruthy()
  await sweep()
  expect([...names]).toEqual(['other'])
  expect({ ...local }).toEqual({ 'ygg:midgard:listView': 'covers' })
})
