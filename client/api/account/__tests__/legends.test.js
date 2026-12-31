import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { gzipSync } from 'node:zlib'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

let mongod, account, list, slot, publicProfile, remember
let User, Top10, Legends, LegendPhoto

beforeAll(async () => {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: account } = await import('../[action].js'))
  ;({ default: list } = await import('../../top10/[region]/index.js'))
  ;({ default: slot } = await import('../../top10/[region]/[position].js'))
  ;({ default: publicProfile } = await import('../../u/[username].js'))
  ;({ remember } = await import('../../_lib/legends.js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: Top10 } = await import('../../_lib/models/Top10.js'))
  ;({ default: Legends } = await import('../../_lib/models/Legends.js'))
  ;({ default: LegendPhoto } = await import('../../_lib/models/LegendPhoto.js'))
  await connectDB()
  await Promise.all([Top10, Legends, LegendPhoto].map(M => M.syncIndexes()))
}, 60000)
afterAll(async () => { await mongoose.disconnect(); await mongod.stop() })

let user, token
beforeEach(async () => {
  await Promise.all([User, Top10, Legends, LegendPhoto].map(M => M.deleteMany({})))
  user = await User.create({ username: 'Runa', email: 'runa@example.com', password: 'hunter22', emailVerified: true, isPublic: true })
  token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET)
})
const run = (handler, { method = 'GET', query = {}, body = {}, auth = token, day } = {}) => {
  const { req, res } = mockReqRes({ method, query, body, headers: { ...(auth && { authorization: `Bearer ${auth}` }), ...(day && { 'x-day': day }) } })
  return handler(req, res).then(() => res)
}
const get = async query => (await run(account, { query: { action: 'legends', ...query } }))._json
const put = body => run(account, { method: 'PUT', query: { action: 'legends' }, body })
const KF = 'Korean-f', PIC = 'https://image.tmdb.org/t/p/w500/a.jpg'
const seat = (id, name = `P${id}`) => put({ do: 'seat', list: KF, id, name, photo: PIC })
const today = new Date().toISOString().slice(0, 10)

describe('legends', () => {
  it('starts with eight empty lists', async () => {
    const all = await get()
    expect(Object.keys(all.lists)).toHaveLength(8)
    expect(all).toMatchObject({ shown: false, people: {}, bench: {}, history: {} })
  })

  it('gives the first free seat, then the bench, and writes the day down once', async () => {
    for (let i = 1; i <= 10; i++) expect((await seat(i))._json.position).toBe(i)
    const last = (await seat(11, 'IU'))._json
    expect(last.position).toBeNull()
    expect(last.bench[KF]).toEqual([11])
    expect(last.people[11]).toEqual({ name: 'IU', photo: PIC })
    expect(last.history[KF]).toEqual([{ d: today, ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }])
    expect((await seat(3))._json.position).toBe(3) // already there
    expect(await get({ ids: 1 })).toMatchObject({ 3: { list: KF, position: 3 }, 11: { list: KF } })
  })

  it('moves someone to the bench and back', async () => {
    await seat(1); await seat(2)
    const after = (await put({ do: 'bench', list: KF, id: 1 }))._json
    expect(after.lists[KF].map(e => e.tmdbId)).toEqual([2])
    expect(after.bench[KF]).toEqual([1])
    expect(after.history[KF].at(-1).ids).toEqual([null, 2])
    const back = (await seat(1))._json
    expect(back.position).toBe(1)
    expect(back.bench[KF]).toEqual([])
    await put({ do: 'bench', list: KF, id: 1 })
    expect((await put({ do: 'drop', list: KF, id: 1 }))._json.bench[KF]).toEqual([])
  })

  it('puts someone back on the bench after Undo, and keeps both of two at once', async () => {
    for (let i = 1; i <= 10; i++) await seat(i)
    await Promise.all([seat(11), seat(12)])
    expect((await get()).bench[KF].sort()).toEqual([11, 12])
    await put({ do: 'drop', list: KF, id: 11 })
    expect((await put({ do: 'bench', list: KF, id: 11 }))._json.bench[KF]).toContain(11)
  })

  it('writes down how the list really stands after changes at once', async () => {
    await Promise.all([1, 2, 3, 4].map(i => seat(i)))
    const { lists, history } = await get()
    expect(history[KF].at(-1).ids).toEqual(lists[KF].sort((a, b) => a.position - b.position).map(e => e.tmdbId))
    expect(lists[KF]).toHaveLength(4)
  })

  it('keeps the past by the day it is where you are', async () => {
    const at = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
    const on = (id, day) => run(account, { method: 'PUT', query: { action: 'legends' }, body: { do: 'seat', list: KF, id, name: 'x', photo: PIC }, day })
    expect((await on(1, at(1)))._json.history[KF]).toEqual([{ d: at(1), ids: [1] }])
    expect((await on(2, at(0)))._json.history[KF]).toEqual([{ d: at(1), ids: [1, 2] }]) // never backwards
    expect((await on(3, at(40)))._json.history[KF]).toHaveLength(1) // can't be
  })

  it('keeps the photo you chose when someone is added again', async () => {
    await seat(1)
    await put({ do: 'person', id: 1, set: { photo: 'https://x.org/mine.jpg' } })
    await put({ do: 'bench', list: KF, id: 1 }); await put({ do: 'drop', list: KF, id: 1 })
    const now = (await seat(1))._json
    expect(now.lists[KF][0].coverImage).toBe('https://x.org/mine.jpg')
    await run(slot, { method: 'PUT', query: { region: 'English-f', position: '1' }, body: { tmdbId: 1, title: 'P1', coverImage: PIC } })
    expect((await get()).lists['English-f'][0].coverImage).toBe('https://x.org/mine.jpg')
  })

  it('writes the board’s own changes down too', async () => {
    await seat(1); await seat(2)
    await run(list, { method: 'PUT', query: { region: KF }, body: { order: [2, 1, 3, 4, 5, 6, 7, 8, 9, 10], ids: [1, 2, null, null, null, null, null, null, null, null] } })
    expect((await get()).history[KF].at(-1).ids).toEqual([2, 1])
    await run(slot, { method: 'DELETE', query: { region: KF, position: '1', was: '2' } })
    expect((await get()).history[KF].at(-1).ids).toEqual([null, 1])
  })

  it('keeps one line a day, and none when nothing moved', () => {
    const past = [{ d: '2026-01-01', ids: [1, 2] }]
    expect(remember(past, [1, 2], '2026-01-09')).toEqual(past)
    const moved = remember(past, [2, 1], '2026-01-09')
    expect(moved).toHaveLength(2)
    expect(remember(moved, [2, 3], '2026-01-09').at(-1)).toEqual({ d: '2026-01-09', ids: [2, 3] })
    expect(remember(moved, [1, 2], '2026-01-09')).toEqual(past) // back as it was
    expect(remember([], [], '2026-01-09')).toEqual([])
  })

  it('keeps a title, a note and a photo, and the photo reaches the list', async () => {
    await seat(1)
    const own = (await put({ do: 'person', id: 1, set: { title: 'Moon', note: 'that voice', hidden: ['tv:5'], photo: 'https://x.org/b.jpg' } }))._json
    expect(own.people[1]).toMatchObject({ name: 'P1', title: 'Moon', note: 'that voice', hidden: ['tv:5'], photo: 'https://x.org/b.jpg' })
    expect(own.lists[KF][0].coverImage).toBe('https://x.org/b.jpg')
    expect((await put({ do: 'person', id: 1, set: { photo: 'javascript:alert(1)' } })).statusCode).toBe(400)
    expect((await put({ do: 'person', id: 1, set: { title: 'x'.repeat(37) } })).statusCode).toBe(400)
    expect((await put({ do: 'seat', list: 'Movies', id: 1, name: 'x', photo: '' })).statusCode).toBe(400)
  })

  it('keeps an uploaded picture, and only a picture', async () => {
    const send = data => run(account, { method: 'POST', query: { action: 'legend-photo' }, body: { data } })
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(20)])
    const { statusCode, _json } = await send(webp.toString('base64'))
    expect(statusCode).toBe(201)
    const id = _json.url.split('id=')[1]
    const shown = await run(account, { query: { action: 'photo', id }, auth: null })
    expect(shown.statusCode).toBe(200)
    expect(shown._headers['content-type']).toBe('image/webp')
    expect((await run(account, { query: { action: 'photo', id: 'f'.repeat(32) }, auth: null })).statusCode).toBe(404)
    expect((await run(account, { query: { action: 'photo', id: { $ne: '' } }, auth: null })).statusCode).toBe(404)
    expect((await send(Buffer.from('<svg onload=alert(1)>').toString('base64'))).statusCode).toBe(400)
    expect((await put({ do: 'person', id: 1, set: { photo: _json.url } })).statusCode).toBe(200)
  })

  it('shows on the public profile only when asked to', async () => {
    await seat(1)
    const seen = async () => (await run(publicProfile, { query: { username: 'Runa' }, auth: null }))._json
    expect((await seen()).top10.legends).toBeUndefined()
    expect(JSON.stringify(await seen())).not.toContain('P1')
    await put({ do: 'show', on: true })
    expect((await seen()).top10.legends[KF][0].title).toBe('P1')
  })

  it('goes into a backup and comes back, both ways', async () => {
    await seat(1); await seat(2)
    await put({ do: 'person', id: 1, set: { title: 'Moon' } })
    const file = JSON.parse(JSON.stringify((await run(account, { query: { action: 'export' } }))._json))
    expect(file.top10.legends[KF].filter(e => e.tmdbId)).toHaveLength(2)
    expect(file.legends.people[1].title).toBe('Moon')

    const restore = (mode, f = file) => run(account, { method: 'POST', query: { action: 'restore' }, body: { file: gzipSync(JSON.stringify(f)).toString('base64'), mode } })
    await put({ do: 'person', id: 1, set: { title: 'Sun' } })
    await seat(3)
    expect((await restore('missing')).statusCode).toBe(200)
    let now = await get()
    expect(now.people[1].title).toBe('Sun')
    expect(now.lists[KF]).toHaveLength(3)

    expect((await restore('replace')).statusCode).toBe(200)
    now = await get()
    expect(now.people[1].title).toBe('Moon')
    expect(now.lists[KF]).toHaveLength(2)

    // A file from before there were Legends leaves them alone
    const old = JSON.parse(JSON.stringify(file))
    delete old.legends; delete old.top10.legends
    expect((await restore('replace', { ...old, history: [{ realm: 'anime', kind: 'added', externalId: 1, title: 'x', to: 'Watching', at: '2026-01-01T00:00:00.000Z' }] })).statusCode).toBe(200)
    expect((await get()).lists[KF]).toHaveLength(2)

    await Promise.all([Top10, Legends].map(M => M.deleteMany({})))
    expect((await restore('missing')).statusCode).toBe(200)
    now = await get()
    expect(now.lists[KF]).toHaveLength(2)
    expect(now.history[KF]).toHaveLength(1)
  })
  it('adds only what is missing, and goes back to having none', async () => {
    const restore = (mode, f) => run(account, { method: 'POST', query: { action: 'restore' }, body: { file: gzipSync(JSON.stringify(f)).toString('base64'), mode } })
    const exported = async () => JSON.parse(JSON.stringify((await run(account, { query: { action: 'export' } }))._json))
    const watched = [{ realm: 'anime', kind: 'added', externalId: 1, title: 'x', to: 'Watching', at: '2026-01-01T00:00:00.000Z' }]
    const empty = { ...await exported(), history: watched }

    await seat(1)
    await put({ do: 'person', id: 1, set: { title: 'Moon' } })
    await put({ do: 'show', on: true })
    const file = await exported()
    file.legends.history[KF] = [{ d: '2026-01-01', ids: [1] }]
    await Legends.updateOne({}, { $set: { [`history.${KF}`]: [{ d: '2026-02-01', ids: [2] }, { d: '2026-03-01', ids: [] }], 'people.1': { name: 'P1', photo: PIC, note: 'mine' }, [`bench.${KF}`]: [1] } })
    await Top10.deleteMany({})
    await put({ do: 'show', on: false })
    expect((await restore('missing', file)).statusCode).toBe(200)
    let now = await get()
    expect(now.history[KF].map(h => h.d)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01', today])
    expect(now.people[1]).toMatchObject({ title: 'Moon', note: 'mine' })
    expect(now.bench[KF]).toEqual([])
    expect(now.shown).toBe(false)

    expect((await restore('replace', empty)).statusCode).toBe(200)
    now = await get()
    expect(now.lists[KF]).toEqual([])
    expect(now.people).toEqual({})
  })
})
