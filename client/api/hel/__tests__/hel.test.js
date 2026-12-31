import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

let mongod, hel, account, User, HelTitle, HelTop10, HistoryEvent
beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: hel } = await import('../[what].js'))
  ;({ default: account } = await import('../../account/[action].js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: HelTitle } = await import('../../_lib/models/HelTitle.js'))
  ;({ default: HelTop10 } = await import('../../_lib/models/HelTop10.js'))
  ;({ default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js'))
  await connectDB()
  await HelTitle.init()
}, 30000)
afterAll(async () => { await mongoose.disconnect(); await mongod.stop() })

let me, other
const send = async (handler, who, method, query, body = {}) => {
  const { req, res } = mockReqRes({ method, query, body, headers: { ...(who?.token && { authorization: `Bearer ${who.token}` }), ...(who?.key && { 'x-gate': who.key }) } })
  await handler(req, res)
  return { status: res.statusCode, body: res._json }
}
const call = (method, what, body, who = me, query = {}) => send(hel, who, method, { what, ...query }, body)
const act = (who, method, action, body) => send(account, who, method, { action }, body)
async function person(username) {
  const user = await User.create({ username, email: `${username}@example.com`, password: 'hunter22', emailVerified: true })
  const who = { user, token: jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET) }
  const { body } = await act(who, 'PUT', 'gate', { word: 'quiet-river' })
  return { ...who, key: body.key }
}
beforeEach(async () => {
  await Promise.all([User, HelTitle, HelTop10, HistoryEvent].map(M => M.deleteMany({})))
  me = await person('Runa')
  other = await person('Odd')
})

const film = { tmdbId: 300, tmdbKind: 'movie', title: 'Lantern', status: 'Plan to Watch', format: 'Movie', episodes: { current: 0, total: 1 } }
const series = { ...film, tmdbKind: 'tv', title: 'High Water', format: 'Series', episodes: { current: 0, total: 12 } }

describe('Helheim’s list', () => {
  it('needs the login and this account’s key', async () => {
    expect((await call('GET', 'list', {}, null)).status).toBe(401)
    expect((await call('GET', 'list', {}, { token: me.token })).status).toBe(403)
    expect((await call('GET', 'top10', {}, { token: me.token, key: other.key })).status).toBe(403)
    expect((await call('POST', 'list', film, { token: me.token })).status).toBe(403)
    expect(await HelTitle.countDocuments()).toBe(0)
  })

  it('adds, changes and removes a title, and leaves no history', async () => {
    const { status, body } = await call('POST', 'list', series)
    expect(status).toBe(201)
    expect((await call('POST', 'list', series)).status).toBe(409)
    // A film may share a series’ number
    expect((await call('POST', 'list', film)).status).toBe(201)
    const put = await call('PUT', body._id, { episodes: { current: 4, total: 12 }, status: 'Watching', tmdbKind: 'movie', tmdbId: 3 })
    expect(put.body).toMatchObject({ tmdbKind: 'tv', tmdbId: 300, status: 'Watching', episodes: { current: 4 } })
    expect((await call('GET', 'list', {}, me, { tmdbId: '300', tmdbKind: 'tv' })).body.map(e => e.title)).toEqual(['High Water'])
    expect((await call('GET', 'list', {}, me, { tmdbId: '301' })).body).toHaveLength(0)
    expect((await call('DELETE', body._id)).status).toBe(200)
    expect((await call('PUT', body._id, { rating: 5 })).status).toBe(404)
    expect(await HistoryEvent.countDocuments()).toBe(0)
  })

  it('refuses a title without its number, and a bad status', async () => {
    expect((await call('POST', 'list', { ...film, tmdbId: null })).status).toBe(400)
    expect((await call('POST', 'list', { ...film, status: 'Reading' })).status).toBe(400)
    expect((await call('GET', 'nothing')).status).toBe(404)
  })

  it('keeps everyone’s titles apart', async () => {
    const { body } = await call('POST', 'list', film)
    expect((await call('GET', 'list', {}, other)).body).toEqual([])
    expect((await call('GET', body._id, {}, other)).status).toBe(404)
    expect((await call('DELETE', body._id, {}, other)).status).toBe(404)
  })

  it('stays out of the account’s summary and export, and goes with the account', async () => {
    await call('POST', 'list', film)
    await call('GET', 'top10')
    for (const action of ['summary', 'export']) expect(JSON.stringify((await act(me, 'GET', action)).body)).not.toContain('Lantern')
    expect((await act(me, 'POST', 'delete', { password: 'hunter22', confirm: 'DELETE' })).status).toBe(200)
    expect(await HelTitle.countDocuments()).toBe(0)
    expect(await HelTop10.countDocuments()).toBe(0)
  })
})

describe('Helheim’s Top 10', () => {
  it('fills, moves and clears places', async () => {
    expect((await call('GET', 'top10')).body.entries).toHaveLength(10)
    expect((await call('PUT', 'top10-1', { tmdbId: 300, tmdbKind: 'movie', title: 'Lantern' }, me, { was: '' })).status).toBe(200)
    // seen as empty, but filled since
    expect((await call('PUT', 'top10-1', { tmdbId: 5, title: 'Other' }, me, { was: '' })).status).toBe(409)
    const { body } = await call('PUT', 'top10-reorder', { order: [2, 1, 3, 4, 5, 6, 7, 8, 9, 10] })
    expect(body.entries[1]).toMatchObject({ position: 2, tmdbId: 300, tmdbKind: 'movie' })
    expect((await call('DELETE', 'top10-2', {}, me, { was: '300' })).body.entries[1].tmdbId).toBe(null)
    expect((await call('PUT', 'top10-11', { tmdbId: 1, title: 'x' })).status).toBe(400)
  })
})
