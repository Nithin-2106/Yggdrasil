import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

let mongod, account, User, TitleRating, MdlRating, readOmdb, user, token, keys = 0
beforeAll(async () => {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  ;({ default: account } = await import('../[action].js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: TitleRating } = await import('../../_lib/models/TitleRating.js'))
  ;({ default: MdlRating } = await import('../../_lib/models/MdlRating.js'))
  ;({ readOmdb } = await import('../../_lib/ratings.js'))
  await (await import('../../_lib/mongodb.js')).connectDB()
  await MdlRating.syncIndexes()
}, 60000)
afterAll(async () => { await mongoose.disconnect(); await mongod.stop() })

beforeEach(async () => {
  await Promise.all([User, TitleRating, MdlRating].map(M => M.deleteMany({})))
  user = await User.create({ username: 'Runa', email: 'runa@example.com', password: 'hunter22', emailVerified: true })
  token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET)
  process.env.OMDB_KEY = `omdb-secret-${++keys}`; process.env.TMDB_KEY = 'tmdb-secret'
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); delete process.env.OMDB_KEY; delete process.env.TMDB_KEY })

const act = async (action, { method = 'GET', query = {}, body = {}, auth = token } = {}) => {
  const { req, res } = mockReqRes({ method, query: { action, ...query }, body, headers: auth ? { authorization: `Bearer ${auth}` } : {} })
  await account(req, res)
  return res
}
const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data })
const OMDB = { Response: 'True', imdbRating: '8.7', imdbVotes: '52,345', Ratings: [{ Source: 'Internet Movie Database', Value: '8.7/10' }, { Source: 'Rotten Tomatoes', Value: '96%' }] }
const net = (omdb = reply(OMDB), ids = reply({ imdb_id: 'tt10850932' })) => {
  const f = vi.fn(async url => (String(url).includes('omdbapi') ? omdb : ids))
  vi.stubGlobal('fetch', f)
  return f
}
const ask = () => act('ratings', { query: { kind: 'tv', id: '94796' } })

describe('IMDb beside your scores', () => {
  const many = titles => act('imdb', { query: { titles: titles.join(',') } })
  it('answers with what is kept and looks up a few more each time', async () => {
    await TitleRating.create([{ _id: 'tv:1', imdb: { score: 7.1, votes: 9 }, at: new Date(Date.now() - 20 * 864e5) }, { _id: 'movie:2', at: new Date() }])
    const f = net(), titles = ['tv:1', 'movie:2', ...Array.from({ length: 15 }, (_, i) => `tv:${i + 10}`)]
    const first = (await many(titles))._json
    expect(first).toMatchObject({ state: 'ok', left: 3, imdb: { 'tv:1': 7.1, 'tv:10': 8.7 } })
    expect(first.imdb).not.toHaveProperty('movie:2')
    expect(f).toHaveBeenCalledTimes(24)
    expect((await many(titles))._json.left).toBe(0)
  })
  it('stops when OMDb has had enough, and needs a key and real titles', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), f = net(reply({}, 401))
    expect((await many(Array.from({ length: 12 }, (_, i) => `tv:${i + 1}`)))._json).toMatchObject({ state: 'down', imdb: {} })
    expect(f.mock.calls.length).toBeLessThanOrEqual(8)
    expect(log).toHaveBeenCalledTimes(1)
    await TitleRating.create({ _id: 'tv:50', imdb: { score: 7.5, votes: 9 }, at: new Date() })
    const calls = f.mock.calls.length
    expect((await many(['tv:50', 'tv:51']))._json).toEqual({ state: 'down', imdb: { 'tv:50': 7.5 }, left: 1 })
    expect(f).toHaveBeenCalledTimes(calls)
    expect((await many(['tv:x'])).statusCode).toBe(400)
    expect((await act('imdb', { query: { titles: 'tv:1' }, auth: null })).statusCode).toBe(401)
    delete process.env.OMDB_KEY
    expect((await many(['tv:1']))._json).toEqual({ state: 'off', imdb: {}, left: 0 })
  })
})

describe('a lookup that fails', () => {
  it('doesn’t keep the others waiting, and TMDB isn’t asked twice', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const f = vi.fn(async url => (/tv\/2\//.test(url) ? reply({}, 500) : String(url).includes('omdbapi') ? reply({}, 503) : reply({ imdb_id: 'tt10850932' })))
    vi.stubGlobal('fetch', f)
    const many = () => act('imdb', { query: { titles: 'tv:1,tv:2,tv:3' } })
    expect((await many())._json).toEqual({ state: 'down', imdb: {}, left: 3 })
    expect((await act('ratings', { query: { kind: 'tv', id: '1' } }))._json.state).toBe('down')
    const g = net()
    expect((await many())._json).toMatchObject({ state: 'ok', left: 0, imdb: { 'tv:1': 8.7, 'tv:3': 8.7 } })
    expect(g).toHaveBeenCalledTimes(4)
  })
  it('leaves the rating we had when OMDb answers with an error', async () => {
    net(); await ask()
    await TitleRating.updateOne({ _id: 'tv:94796' }, { $set: { at: new Date(Date.now() - 4 * 864e5) } })
    net(reply({ Response: 'False', Error: 'Error getting data.' }))
    expect((await ask())._json).toMatchObject({ state: 'ok', rt: 96, imdb: { score: 8.7 } })
  })
})

describe('IMDb and Rotten Tomatoes', () => {
  it('reads what OMDb answers', () => {
    expect(readOmdb(OMDB)).toEqual({ imdb: { score: 8.7, votes: 52345 }, rt: 96 })
    expect(readOmdb({ Response: 'True', imdbRating: 'N/A', imdbVotes: 'N/A', Ratings: [] })).toEqual({ imdb: null, rt: null })
    expect(readOmdb({ Response: 'False', Error: 'Error getting data.' })).toEqual({ imdb: null, rt: null })
  })

  it('looks a title up once, then keeps it', async () => {
    const f = net()
    expect((await ask())._json).toEqual({ state: 'ok', imdb: { score: 8.7, votes: 52345 }, rt: 96 })
    await ask()
    expect(f).toHaveBeenCalledTimes(2) // TMDB for the IMDb number, and OMDb
  })

  it('looks again after three days, and shows the old one while OMDb is down', async () => {
    net(); await ask()
    await TitleRating.updateOne({ _id: 'tv:94796' }, { $set: { at: new Date(Date.now() - 4 * 864e5) } })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    net(reply({}, 401))
    expect((await ask())._json).toMatchObject({ state: 'ok', rt: 96 })
    // Refused: nothing is asked for a while, unless the key changes
    const f = net(reply({ ...OMDB, imdbRating: '8.9' }))
    expect((await ask())._json.imdb.score).toBe(8.7)
    expect(f).not.toHaveBeenCalled()
    process.env.OMDB_KEY = `omdb-secret-${++keys}`
    expect((await ask())._json.imdb.score).toBe(8.9)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('says so when it can’t, without a key in the log or the answer', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async url => { throw new Error(`failed ${url}`) })
    const res = await ask()
    expect(res._json).toEqual({ state: 'down', imdb: null, rt: null })
    expect(JSON.stringify([log.mock.calls, res._json])).not.toMatch(/secret/)
    expect(await TitleRating.countDocuments()).toBe(0)
  })

  it('has nothing for a title IMDb doesn’t know, and is off without a key', async () => {
    const f = net(undefined, reply({ imdb_id: null }))
    expect((await ask())._json).toEqual({ state: 'ok', imdb: null, rt: null })
    expect(f).toHaveBeenCalledTimes(1)
    delete process.env.OMDB_KEY
    expect((await ask())._json.state).toBe('off')
  })

  it('needs a sign-in and a real title', async () => {
    const f = net()
    expect((await act('ratings', { query: { kind: 'tv', id: '1' }, auth: null })).statusCode).toBe(401)
    expect((await act('ratings', { query: { kind: 'tv', id: '1/../2' } })).statusCode).toBe(400)
    expect((await act('ratings', { query: { kind: 'person', id: '1' } })).statusCode).toBe(400)
    expect(f).not.toHaveBeenCalled()
  })
})

describe('an anime', () => {
  const anime = () => act('ratings', { query: { kind: 'anime', id: '16498' } })
  it('is found on IMDb by its AniList number', async () => {
    const f = net(undefined, reply({ imdb: 'tt2560140' }))
    expect((await anime())._json).toMatchObject({ state: 'ok', imdb: { score: 8.7 } })
    expect(f.mock.calls.map(c => new URL(c[0]).host)).toEqual(['arm.haglund.dev', 'www.omdbapi.com'])
    expect(f.mock.calls[0][0]).toContain('source=anilist&id=16498')
    expect(f.mock.calls[0][0]).not.toMatch(/secret/)
    expect(f.mock.calls[1][0]).toContain('i=tt2560140')
  })
  it('has no rating when nobody knows its IMDb number, and a refusal there doesn’t pause OMDb', async () => {
    net(undefined, reply(null))
    expect((await anime())._json).toEqual({ state: 'ok', imdb: null, rt: null })
    await TitleRating.deleteMany({})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    net(undefined, reply({}, 429))
    expect((await anime())._json.state).toBe('down')
    net()
    expect((await ask())._json.imdb.score).toBe(8.7)
  })
})

describe('MyDramaList ratings', () => {
  const put = body => act('mdl', { method: 'PUT', body })
  const mine = async () => (await act('mdl'))._json

  it('are added, changed and removed', async () => {
    expect(await mine()).toEqual({})
    expect((await put({ title: 'tv:1', score: 8.64, votes: 45210 }))._json).toEqual({ 'tv:1': { score: 8.6, votes: 45210 } })
    await put({ title: 'movie:1', score: 7 })
    await put({ title: 'tv:1', score: 9, votes: 0 })
    expect(await mine()).toEqual({ 'tv:1': { score: 9, votes: 0 }, 'movie:1': { score: 7, votes: 0 } })
    expect((await put({ title: 'tv:1', score: null }))._json).toEqual({ 'movie:1': { score: 7, votes: 0 } })
  })

  it('are checked, and each account has its own', async () => {
    for (const bad of [{ title: 'tv:1', score: 11 }, { title: 'tv:1', score: 0 }, { title: 'x', score: 8 }, { title: 'tv:1', score: 8, votes: -1 }, { title: 'tv:1' }])
      expect((await put(bad)).statusCode).toBe(400)
    await put({ title: 'tv:1', score: 8 })
    const other = await User.create({ username: 'Bo', email: 'bo@example.com', password: 'hunter22', emailVerified: true })
    expect((await act('mdl', { auth: jwt.sign({ id: other._id, tv: 0 }, process.env.JWT_SECRET) }))._json).toEqual({})
  })

  it('are in a backup and come back from it', async () => {
    await put({ title: 'tv:1', score: 8.6, votes: 100 })
    const file = (await act('export'))._json
    expect(file.mdl).toEqual({ 'tv:1': { score: 8.6, votes: 100 } })
    await act('backup-now', { method: 'POST' })
    const { id } = (await act('backups'))._json.copies[0]
    await put({ title: 'tv:1', score: 5 }); await put({ title: 'tv:2', score: 6 })
    await act('restore', { method: 'POST', body: { id, mode: 'missing' } })
    expect(await mine()).toEqual({ 'tv:1': { score: 5, votes: 0 }, 'tv:2': { score: 6, votes: 0 } })
    expect((await act('restore', { method: 'POST', body: { id, mode: 'replace' } })).statusCode).toBe(200)
    expect(await mine()).toEqual({ 'tv:1': { score: 8.6, votes: 100 } })
  })

  it('go with the account', async () => {
    await put({ title: 'tv:1', score: 8 })
    await act('delete', { method: 'POST', body: { password: 'hunter22', confirm: 'DELETE' } })
    expect(await MdlRating.countDocuments()).toBe(0)
  })
})
