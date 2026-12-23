// Jotunheim's list, Top 10s, history and backup, beside Midgard's
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

let mongod, list, item, top10, slot, account, profile, User, models, HistoryEvent, Top10
let token

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const factory = await import('../../_lib/crudFactory.js')
  list = factory.createListHandler()
  item = factory.createItemHandler()
  ;({ default: top10 } = await import('../../top10/[region]/index.js'))
  ;({ default: slot } = await import('../../top10/[region]/[position].js'))
  ;({ default: account } = await import('../../account/[action].js'))
  ;({ default: profile } = await import('../../u/[username].js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js'))
  ;({ default: Top10 } = await import('../../_lib/models/Top10.js'))
  ;({ MEDIA_MODELS: models } = await import('../../_lib/models/mediaModels.js'))
  await (await import('../../_lib/mongodb.js')).connectDB()
}, 30000)

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

beforeEach(async () => {
  await Promise.all([User, HistoryEvent, Top10, models.drama, models.screen].map(M => M.deleteMany({})))
  const user = await User.create({ username: 'jotun', email: 'j@example.com', password: 'hunter22', emailVerified: true, isPublic: true })
  token = jwt.sign({ id: user._id, tv: 0 }, 'test-secret')
})

async function call(handler, method, query, body) {
  const { req, res } = mockReqRes({ method, query, body, headers: { authorization: `Bearer ${token}` } })
  await handler(req, res)
  return res
}
const arcane = { title: 'Arcane', tmdbId: 94605, tmdbKind: 'tv', status: 'Watching', format: 'Series', episodes: { current: 3, total: 9 } }

describe('/api/media/screen', () => {
  it('saves a title without an origin, apart from the drama list', async () => {
    const made = await call(list, 'POST', { type: 'screen' }, arcane)
    expect(made.statusCode).toBe(201)
    expect(made._json.type).toBeUndefined()
    expect((await call(list, 'GET', { type: 'screen' }))._json).toHaveLength(1)
    expect((await call(list, 'GET', { type: 'drama' }))._json).toHaveLength(0)
  })

  it('refuses the same title twice, but not a movie with a series’ number', async () => {
    await call(list, 'POST', { type: 'screen' }, arcane)
    expect((await call(list, 'POST', { type: 'screen' }, arcane)).statusCode).toBe(409)
    const film = { title: 'A film', tmdbId: 94605, tmdbKind: 'movie', status: 'Completed', format: 'Movie' }
    expect((await call(list, 'POST', { type: 'screen' }, film)).statusCode).toBe(201)
    const found = await call(list, 'GET', { type: 'screen', tmdbId: '94605', tmdbKind: 'movie' })
    expect(found._json.map(e => e.title)).toEqual(['A film'])
  })

  it('logs history under its own realm, a new season from 0', async () => {
    const { _json: made } = await call(list, 'POST', { type: 'screen' }, { ...arcane, season: { current: 1, total: 2 } })
    await call(item, 'PUT', { type: 'screen', id: String(made._id) }, { season: { current: 2, total: 2 }, episodes: { current: 1, total: 9 } })
    const events = await HistoryEvent.find({ realm: 'screen' }).sort({ at: 1 }).lean()
    expect(events.map(e => [e.kind, e.from, e.to])).toEqual([['added', null, 'Watching'], ['progress', 0, 3], ['progress', 0, 1]])
    expect(events[0].tmdbKind).toBe('tv')
  })
})

describe('Jotunheim elsewhere', () => {
  const heat = { tmdbId: 949, tmdbKind: 'movie', title: 'Heat', coverImage: '', year: 1995, type: 'Movie' }
  async function fillTop10() {
    await call(top10, 'GET', { region: 'Movies' })
    await call(top10, 'GET', { region: 'Korean' })
    return call(slot, 'PUT', { region: 'Movies', position: '1' }, heat)
  }

  it('keeps a Top 10 of movies that remembers their kind', async () => {
    const res = await fillTop10()
    expect(res.statusCode).toBe(200)
    expect(res._json.entries[0]).toMatchObject({ tmdbId: 949, tmdbKind: 'movie', title: 'Heat' })
    const cleared = await call(slot, 'DELETE', { region: 'Movies', position: '1' })
    expect(cleared._json.entries[0].tmdbId).toBeNull()
  })

  it('is in the backup and the public profile, and can be imported', async () => {
    await call(list, 'POST', { type: 'screen' }, arcane)
    await fillTop10()
    const backup = (await call(account, 'GET', { action: 'export' }))._json
    expect(backup.screen.map(e => e.title)).toEqual(['Arcane'])
    expect(Object.keys(backup.top10.screen)).toEqual(['Movies'])
    expect(Object.keys(backup.top10.drama)).toEqual(['Korean'])

    const pub = (await call(profile, 'GET', { username: 'jotun' }))._json
    expect(pub.stats.screen).toMatchObject({ total: 1, progress: 3 })
    expect(pub.top10.screen.Movies[0]).toMatchObject({ title: 'Heat', tmdbKind: 'movie' })

    const again = await call(account, 'POST', { action: 'import' }, { type: 'screen', entries: [...backup.screen, { ...arcane, title: 'The Bear', tmdbId: 136315 }] })
    expect(again._json).toMatchObject({ added: 1, skipped: 1 })
  })
})
