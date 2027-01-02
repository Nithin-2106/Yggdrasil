import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import axios from 'axios'
import { installOffline, flushOutbox, getOfflineStatus, clearOfflineData } from '../offline'

// A fake server: `online` decides whether requests reach it.
let online = true
let server = []
const calls = []
let beforeReply = null // runs once while the next change is on its way
let nextId = 1

function reply(config, status, data) {
  const res = { data, status, statusText: '', headers: {}, config }
  if (status >= 400) {
    const err = new Error(`Request failed ${status}`)
    err.response = res
    err.config = config
    return Promise.reject(err)
  }
  return Promise.resolve(res)
}

axios.defaults.adapter = config => {
  calls.push(`${config.method} ${config.url}`)
  if (!online) {
    const err = new Error('Network Error')
    err.code = 'ERR_NETWORK'
    err.config = config
    return Promise.reject(err)
  }
  if (beforeReply && config.method !== 'get') {
    const run = beforeReply
    beforeReply = null
    return run().then(() => axios.defaults.adapter(config))
  }
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
  const [, , , , id] = config.url.split('/')
  if (config.method === 'get') {
    const { tmdbId, tmdbKind = 'tv' } = config.params || {}
    return reply(config, 200, tmdbId ? server.filter(e => e.tmdbId === tmdbId && e.tmdbKind === tmdbKind) : server)
  }
  if (config.method === 'post') {
    if (server.some(e => e.anilistId === body.anilistId)) return reply(config, 409, { message: 'This title is already in your list' })
    const e = { ...body, _id: `real${nextId++}` }
    server = [e, ...server]
    return reply(config, 201, e)
  }
  if (config.method === 'put') {
    server = server.map(e => (e._id === id ? { ...e, ...body } : e))
    return reply(config, 200, server.find(e => e._id === id))
  }
  if (config.method === 'delete') {
    server = server.filter(e => e._id !== id)
    return reply(config, 200, { message: 'Deleted' })
  }
  return reply(config, 405, {})
}

beforeAll(() => {
  // Just enough of a browser for the offline layer (no IndexedDB: it keeps
  // its copy in memory, which is what the fallback does in private modes)
  const store = new Map()
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  }
  if (!globalThis.window) {
    const target = new EventTarget()
    globalThis.window = {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
    }
  }
  localStorage.setItem('mimir_token', 't')
  localStorage.setItem('ygg:user', JSON.stringify({ id: 'u1' }))
  installOffline()
})

beforeEach(async () => {
  online = true
  server = [{ _id: 'real0', anilistId: 1, title: 'Old', status: 'Watching' }]
  calls.length = 0
  await clearOfflineData('u1')
})

describe('offline lists', () => {
  it('answers list reads from the device copy when offline', async () => {
    await axios.get('/api/media/anime')
    online = false
    const res = await axios.get('/api/media/anime')
    expect(res.fromOfflineCopy).toBe(true)
    expect(res.data.map(e => e.title)).toEqual(['Old'])
    const one = await axios.get('/api/media/anime', { params: { anilistId: 1 } })
    expect(one.data).toHaveLength(1)
  })

  it('queues offline changes and sends them in order when back online', async () => {
    await axios.get('/api/media/anime')
    online = false
    const added = await axios.post('/api/media/anime', { anilistId: 2, title: 'New', status: 'Watching' })
    expect(added.offlineQueued).toBe(true)
    expect(added.data._id).toMatch(/^offline-/)
    // Editing the offline entry folds into its pending add
    await axios.put(`/api/media/anime/${added.data._id}`, { status: 'Completed' })
    await axios.put('/api/media/anime/real0', { status: 'Dropped' })
    expect(getOfflineStatus().pending).toBe(2)

    // The offline list already shows the changes
    const offlineList = (await axios.get('/api/media/anime')).data
    expect(offlineList.find(e => e.anilistId === 2).status).toBe('Completed')
    expect(offlineList.find(e => e._id === 'real0').status).toBe('Dropped')

    // A second add of the same title is refused straight away
    await expect(axios.post('/api/media/anime', { anilistId: 2, title: 'New' })).rejects.toMatchObject({ response: { status: 409 } })

    online = true
    await flushOutbox()
    expect(getOfflineStatus().pending).toBe(0)
    expect(server.find(e => e.anilistId === 2).status).toBe('Completed')
    expect(server.find(e => e._id === 'real0').status).toBe('Dropped')
  })

  it('cancels an offline add that is deleted before syncing', async () => {
    await axios.get('/api/media/anime')
    online = false
    vi.stubGlobal('navigator', { onLine: false })
    const added = await axios.post('/api/media/anime', { anilistId: 3, title: 'Gone' })
    vi.unstubAllGlobals()
    await axios.delete(`/api/media/anime/${added.data._id}`)
    expect(getOfflineStatus().pending).toBe(0)
    online = true
    calls.length = 0
    await flushOutbox()
    expect(calls).toEqual([])
  })

  it('deletes an add that had arrived, though its answer was lost', async () => {
    await axios.get('/api/media/anime')
    online = false
    const { data } = await axios.post('/api/media/anime', { anilistId: 31, title: 'Arrived' })
    server = [{ _id: 'realA', anilistId: 31, title: 'Arrived', createdAt: new Date().toISOString() }, ...server]
    await axios.delete(`/api/media/anime/${data._id}`)
    online = true
    // It is gone from the list at once, though the server still has it
    expect((await axios.get('/api/media/anime')).data.some(e => e.anilistId === 31)).toBe(false)
    let detail
    window.addEventListener('ygg:offline-synced', e => { detail = e.detail }, { once: true })
    await flushOutbox()
    expect(server.some(e => e.anilistId === 31)).toBe(false)
    expect(detail.failed).toEqual([])
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('drops a change the server refuses and reports it', async () => {
    await axios.get('/api/media/anime')
    online = false
    await axios.post('/api/media/anime', { anilistId: 9, title: 'Elsewhere' })
    // Meanwhile it was added from another device
    server = [{ _id: 'realX', anilistId: 9, title: 'Elsewhere' }, ...server]
    online = true
    let detail
    window.addEventListener('ygg:offline-synced', e => { detail = e.detail }, { once: true })
    await flushOutbox()
    expect(getOfflineStatus().pending).toBe(0)
    expect(detail.failed[0].message).toMatch(/already in your list/)
  })

  // A change saved while the outbox is being sent
  const during = change => { beforeReply = async () => { online = false; await change(); online = true } }

  it('keeps an edit saved while the same edit is on its way', async () => {
    await axios.get('/api/media/anime')
    online = false
    await axios.put('/api/media/anime/real0', { status: 'On Hold' })
    online = true
    during(() => axios.put('/api/media/anime/real0', { status: 'Dropped' }))
    await flushOutbox()
    expect(server.find(e => e._id === 'real0').status).toBe('Dropped')
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('an entry edited while its add is on its way ends up edited, once', async () => {
    await axios.get('/api/media/anime')
    online = false
    const { data } = await axios.post('/api/media/anime', { anilistId: 5, title: 'Late', status: 'Watching' })
    online = true
    during(() => axios.put(`/api/media/anime/${data._id}`, { status: 'Completed' }))
    await flushOutbox()
    expect(server.filter(e => e.anilistId === 5).map(e => e.status)).toEqual(['Completed'])
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('an entry deleted while its add is on its way ends up deleted', async () => {
    await axios.get('/api/media/anime')
    online = false
    const { data } = await axios.post('/api/media/anime', { anilistId: 6, title: 'Gone', status: 'Watching' })
    online = true
    during(() => axios.delete(`/api/media/anime/${data._id}`))
    await flushOutbox()
    expect(server.some(e => e.anilistId === 6)).toBe(false)
    expect(getOfflineStatus().pending).toBe(0)
  })

  // One request failed, but the browser never went "offline"
  it('a later edit joins one still waiting, and is not overwritten by it', async () => {
    await axios.get('/api/media/anime')
    online = false
    await axios.put('/api/media/anime/real0', { status: 'On Hold', rating: 5 })
    online = true
    // The server's list shows the waiting change
    expect((await axios.get('/api/media/anime')).data[0]).toMatchObject({ status: 'On Hold', pendingSync: true })
    const later = await axios.put('/api/media/anime/real0', { status: 'Dropped' })
    expect(later.offlineQueued).toBe(true)
    expect(getOfflineStatus().pending).toBe(1)
    await flushOutbox()
    expect(server.find(e => e._id === 'real0')).toMatchObject({ status: 'Dropped', rating: 5 })
  })

  it('sends by itself after a failed save', async () => {
    vi.useFakeTimers()
    try {
      online = false
      await axios.put('/api/media/anime/real0', { status: 'On Hold' })
      online = true
      await vi.advanceTimersByTimeAsync(61000)
      expect(server.find(e => e._id === 'real0').status).toBe('On Hold')
      expect(getOfflineStatus().pending).toBe(0)
    } finally { vi.useRealTimers() }
  })

  it('keeps every change when several fail together', async () => {
    await axios.get('/api/media/anime')
    online = false
    await Promise.all([11, 12, 13].map(anilistId => axios.post('/api/media/anime', { anilistId, title: `T${anilistId}` })))
    expect(getOfflineStatus().pending).toBe(3)
  })

  it('an entry added offline can be changed under its old id once sent', async () => {
    await axios.get('/api/media/anime')
    online = false
    const { data } = await axios.post('/api/media/anime', { anilistId: 7, title: 'Early', status: 'Watching' })
    online = true
    await flushOutbox()
    await axios.put(`/api/media/anime/${data._id}`, { status: 'Dropped' })
    expect(server.find(e => e.anilistId === 7).status).toBe('Dropped')
    // The device copy has it too, without loading the list again
    online = false
    expect((await axios.get('/api/media/anime')).data.find(e => e.anilistId === 7).status).toBe('Dropped')
  })

  it('keeps the device copy in step with online changes', async () => {
    await axios.get('/api/media/anime')
    await axios.put('/api/media/anime/real0', { status: 'Completed' })
    online = false
    const res = await axios.get('/api/media/anime')
    expect(res.data[0].status).toBe('Completed')
  })

  it('never keeps an answer for whoever signed in after it was asked for', async () => {
    const answer = axios.defaults.adapter
    axios.defaults.adapter = config => {
      localStorage.setItem('ygg:user', JSON.stringify({ id: 'u2' })) // signs in meanwhile
      return answer(config)
    }
    await axios.get('/api/media/anime')
    axios.defaults.adapter = answer
    online = false
    await expect(axios.get('/api/media/anime')).rejects.toThrow('Network Error')
    localStorage.setItem('ygg:user', JSON.stringify({ id: 'u1' }))
  })

  it('sends when each change was made along with it', async () => {
    await axios.get('/api/media/anime')
    online = false
    await axios.put('/api/media/anime/real0', { status: 'Completed' })
    online = true
    const answer = axios.defaults.adapter
    let sent = null
    axios.defaults.adapter = config => { if (config.method === 'put') sent = config.headers['X-Changed-At']; return answer(config) }
    await flushOutbox()
    axios.defaults.adapter = answer
    expect(Date.now() - Date.parse(sent)).toBeLessThan(60000)
  })

  it('learns from another tab what it sent, and tells the page to reload', async () => {
    const other = new BroadcastChannel('ygg-offline')
    const synced = new Promise(resolve => window.addEventListener('ygg:offline-synced', e => resolve(e.detail), { once: true }))
    other.postMessage({ uid: 'u1', sent: { 'offline-abc': 'real0' } })
    other.postMessage({ uid: 'u1', synced: { synced: 1, failed: [], types: ['anime'] } })
    expect(await synced).toMatchObject({ synced: 1, types: ['anime'] })
    await axios.put('/api/media/anime/offline-abc', { status: 'Dropped' })
    expect(server.find(e => e._id === 'real0').status).toBe('Dropped')
    other.close()
  })

  it('leaves alone a title added on another device while this one was offline', async () => {
    const later = new Date(Date.now() + 60 * 60000).toISOString()
    for (const [anilistId, gone] of [[970, false], [971, true]]) {
      online = false
      const { data } = await axios.post('/api/media/anime', { title: `Both ${anilistId}`, anilistId, rating: 9 })
      await flushOutbox() // a try that didn't get through
      if (gone) await axios.delete(`/api/media/anime/${data._id}`)
      server = [{ _id: `laptop${anilistId}`, title: `Both ${anilistId}`, anilistId, rating: 4, createdAt: later }, ...server]
      online = true
      await flushOutbox()
      expect(getOfflineStatus().pending).toBe(0)
      expect(server.find(e => e._id === `laptop${anilistId}`)).toMatchObject({ rating: 4 })
    }
  })

  it('knows a film whose add had arrived, though its answer was lost', async () => {
    online = false
    await axios.post('/api/media/screen', { tmdbId: 7, tmdbKind: 'movie', title: 'Dune', status: 'Plan to Watch' })
    online = true
    server = [{ _id: 'realF', tmdbId: 7, tmdbKind: 'movie', title: 'Dune', createdAt: new Date().toISOString() }]
    let detail
    window.addEventListener('ygg:offline-synced', e => { detail = e.detail }, { once: true })
    await flushOutbox()
    expect(detail.failed).toEqual([])
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('sends edits made to an add that had arrived, though its answer was lost', async () => {
    online = false
    const { data: entry } = await axios.post('/api/media/anime', { title: 'Lost answer', anilistId: 900 })
    // The server has it already; the edit is only on this device
    server = [{ _id: 'arrived', title: 'Lost answer', anilistId: 900, rating: 5, createdAt: new Date().toISOString() }, ...server]
    await axios.put(`/api/media/anime/${entry._id}`, { status: 'Watching' })
    online = true
    await flushOutbox()
    expect(server.filter(e => e.anilistId === 900)).toEqual([expect.objectContaining({ _id: 'arrived', status: 'Watching', rating: 5 })])
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('leaves a title alone that was added elsewhere on another day', async () => {
    online = false
    const { data: entry } = await axios.post('/api/media/anime', { title: 'Old one', anilistId: 901 })
    server = [{ _id: 'older', title: 'Old one', anilistId: 901, status: 'Completed', createdAt: '2024-01-01T00:00:00.000Z' }, ...server]
    await axios.put(`/api/media/anime/${entry._id}`, { status: 'Watching' })
    online = true
    await flushOutbox()
    expect(server.find(e => e.anilistId === 901).status).toBe('Completed')
    expect(getOfflineStatus().pending).toBe(0)
  })

  it('can keep unsent changes when the rest is wiped', async () => {
    online = false
    await axios.post('/api/media/anime', { title: 'Unsent', anilistId: 902 })
    await clearOfflineData('u1', { keepUnsent: true })
    online = true
    await flushOutbox()
    expect(server.some(e => e.anilistId === 902)).toBe(true)
  })
})
