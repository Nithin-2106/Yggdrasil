import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

let mongod
let listHandler
let itemHandler
let User
let Anime

// A valid-looking JWT is required by requireAuth for every call, so we
// register two real users through the auth handler and log in as each,
// rather than hand-rolling tokens — keeps this test aligned with how
// auth actually issues tokens.
let authHandler
let userA, userB
let tokenA, tokenB
let RateLimitAttempt

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'

  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: authHandler } = await import('../../auth/[action].js'))
  const factory = await import('../../_lib/crudFactory.js')
  listHandler = factory.createListHandler()
  itemHandler = factory.createItemHandler()
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: Anime } = await import('../../_lib/models/Anime.js'))
  ;({ default: RateLimitAttempt } = await import('../../_lib/models/RateLimitAttempt.js'))

  await connectDB()
}, 30000)

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

async function registerAndLogin(username, email) {
  // Sign-up now needs an emailed code, so the account is made directly and
  // then signed in through the real login route.
  await User.create({ username, email, password: 'hunter22', emailVerified: true })
  const { req, res } = mockReqRes({
    method: 'POST',
    query: { action: 'login' },
    body: { email, password: 'hunter22' },
  })
  await authHandler(req, res)
  return { token: res._json.token, userId: res._json.user.id }
}

beforeEach(async () => {
  await User.deleteMany({})
  await Anime.deleteMany({})
  await RateLimitAttempt.deleteMany({})

  const a = await registerAndLogin('userA', 'a@example.com')
  const b = await registerAndLogin('userB', 'b@example.com')
  userA = a.userId
  userB = b.userId
  tokenA = a.token
  tokenB = b.token
})

const authHeader = (token) => ({ authorization: `Bearer ${token}` })

const sampleAnime = {
  title: 'Test Anime',
  anilistId: 12345,
  status: 'Watching',
  format: 'Series',
}

describe('createListHandler — GET /api/media/anime', () => {
  it('only returns the requesting user\'s entries', async () => {
    await Anime.create({ ...sampleAnime, title: 'A1', userId: userA })
    await Anime.create({ ...sampleAnime, title: 'B1', userId: userB, anilistId: 999 })

    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime' },
      headers: authHeader(tokenA),
    })

    await listHandler(req, res)

    expect(res.statusCode).toBe(200)
    expect(res._json).toHaveLength(1)
    expect(res._json[0].title).toBe('A1')
  })

  it('returns 401 without a token', async () => {
    const { req, res } = mockReqRes({ method: 'GET', query: { type: 'anime' } })
    await listHandler(req, res)
    expect(res.statusCode).toBe(401)
  })

  it('returns 404 for an unknown media type', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'notarealtype' },
      headers: authHeader(tokenA),
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(404)
  })
})

describe('createListHandler — POST /api/media/anime', () => {
  it('creates an entry scoped to the authenticated user', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { type: 'anime' },
      headers: authHeader(tokenA),
      body: sampleAnime,
    })

    await listHandler(req, res)

    expect(res.statusCode).toBe(201)
    expect(res._json.userId).toBe(userA)

    const stored = await Anime.findOne({ title: 'Test Anime' })
    expect(stored.userId.toString()).toBe(userA)
  })

  it('takes every status, and no other', async () => {
    const post = async (status, anilistId) => {
      const { req, res } = mockReqRes({ method: 'POST', query: { type: 'anime' }, headers: authHeader(tokenA), body: { ...sampleAnime, status, anilistId } })
      await listHandler(req, res)
      return res.statusCode
    }
    const statuses = ['Watching', 'Completed', 'Plan to Watch', 'On Hold', 'Dropped', 'Undecided', 'Not Interested']
    for (const [i, s] of statuses.entries()) expect([s, await post(s, 500 + i)]).toEqual([s, 201])
    expect(await post('Reading', 600)).toBe(400)
  })

  it('ignores a client-supplied userId and uses the authenticated user instead', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { type: 'anime' },
      headers: authHeader(tokenA),
      body: { ...sampleAnime, userId: userB }, // attempt to spoof ownership
    })

    await listHandler(req, res)

    expect(res._json.userId).toBe(userA)
  })

  // Undo after a delete re-creates the entry with its original added date
  it('keeps a past createdAt (restore after delete)', async () => {
    const was = '2023-04-05T06:07:08.000Z'
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { type: 'anime' },
      headers: authHeader(tokenA),
      body: { ...sampleAnime, createdAt: was },
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(201)
    const stored = await Anime.findOne({ title: 'Test Anime' })
    expect(stored.createdAt.toISOString()).toBe(was)
  })

  it('an entry put back by Undo gets its history back', async () => {
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    await HistoryEvent.deleteMany({})
    const send = async body => {
      const { req, res } = mockReqRes({ method: 'POST', query: { type: 'anime' }, headers: authHeader(tokenA), body })
      await listHandler(req, res)
      return res._json
    }
    const title = { ...sampleAnime, anilistId: 4242 }
    const first = await send(title)
    const count = await HistoryEvent.countDocuments({ entryId: first._id })
    expect(count).toBeGreaterThan(0)
    await Anime.deleteOne({ _id: first._id })
    const back = await send({ ...title, createdAt: '2023-04-05T06:07:08.000Z' })
    expect(String(back._id)).not.toBe(String(first._id))
    expect(await HistoryEvent.countDocuments({ entryId: back._id })).toBe(count)
    expect(await HistoryEvent.countDocuments({})).toBe(count)
    // Added again some other day: its old lines come along, beside the new
    await Anime.deleteOne({ _id: back._id })
    const again = await send(title)
    expect(await HistoryEvent.countDocuments({ entryId: again._id })).toBe(count * 2)
    expect(await HistoryEvent.countDocuments({})).toBe(count * 2)
  })

  it('naming the season of a watched drama logs no new episodes; a new season does', async () => {
    const { recordHistory } = await import('../../_lib/history.js')
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    await HistoryEvent.deleteMany({})
    const drama = (season, current) => ({ _id: new mongoose.Types.ObjectId(), userId: new mongoose.Types.ObjectId(), title: 'D', tmdbId: 1, status: 'Completed', season: { current: season }, episodes: { current } })
    await recordHistory('drama', drama(null, 16), drama(1, 16))
    expect(await HistoryEvent.countDocuments({})).toBe(0)
    await recordHistory('drama', drama(1, 16), drama(2, 3))
    expect((await HistoryEvent.find({}).lean()).map(e => [e.kind, e.from, e.to])).toEqual([['progress', 0, 3]])
  })

  it('an Undo or a corrected number changes the line it belongs to', async () => {
    const { recordHistory } = await import('../../_lib/history.js')
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    await HistoryEvent.deleteMany({})
    const ids = { _id: new mongoose.Types.ObjectId(), userId: new mongoose.Types.ObjectId() }
    const at = (season, current, status = 'Watching') => ({ ...ids, title: 'D', tmdbId: 1, status, season: { current: season }, episodes: { current } })
    let t = Date.parse('2026-12-20T12:00:00Z')
    const go = (a, b, later = 5000) => { t += later; return recordHistory('drama', a, b, t) }
    const told = async () => (await HistoryEvent.find({}).sort({ at: 1 }).lean()).map(e => [e.kind, e.from, e.to])
    await go(at(1, 9), at(1, 10, 'Completed'))
    expect(await told()).toEqual([['progress', 9, 10], ['status', 'Watching', 'Completed']])
    await go(at(1, 10, 'Completed'), at(1, 9))
    expect(await told()).toEqual([])
    await go(at(1, 10), at(2, 1))
    await go(at(2, 1), at(1, 10)) // back over the start of a season
    expect(await told()).toEqual([])
    await go(at(1, 4), at(1, 500))
    await go(at(1, 500), at(1, 50))
    expect(await told()).toEqual([['progress', 4, 50]])
    await go(at(1, 50), at(1, 40), 3 * 86400000) // days later it is its own line
    expect(await told()).toEqual([['progress', 4, 50], ['progress', 50, 40]])

    // Several steps, put right at once
    await HistoryEvent.deleteMany({})
    for (const n of [0, 1, 2, 3]) await go(at(1, n), at(1, n + 1))
    await go(at(1, 4), at(1, 1))
    expect(await told()).toEqual([['progress', 0, 1]])
    await go(at(1, 1), at(2, 1))
    await go(at(2, 1), at(2, 2))
    await go(at(2, 2), at(1, 1)) // out of a season two steps in
    expect(await told()).toEqual([['progress', 0, 1]])
    await go(at(1, 1), at(1, 5), 3 * 86400000)
    await go(at(1, 5), at(1, 0)) // past what was watched today
    expect(await told()).toEqual([['progress', 0, 1], ['progress', 1, 0]])
  })

  it('doesn’t count something finished long ago as watched today, and knows an anime film', async () => {
    const { recordHistory } = await import('../../_lib/history.js')
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    const now = Date.parse('2026-12-20T12:00:00Z')
    const anime = more => ({ _id: new mongoose.Types.ObjectId(), userId: new mongoose.Types.ObjectId(), title: 'A', status: 'Completed', episodes: { current: 12 }, ...more })
    const told = async (before, after) => {
      await HistoryEvent.deleteMany({})
      await recordHistory('anime', before, after, now)
      return (await HistoryEvent.find({}).sort({ at: 1 }).lean()).map(e => [e.kind, e.to, !!e.past, !!e.film])
    }
    expect(await told(null, anime({ dateCompleted: new Date('2019-05-01') }))).toEqual([['added', 'Completed', true, false]])
    expect(await told(null, anime({ dateCompleted: new Date('2026-12-20') }))).toEqual([['added', 'Completed', false, false], ['progress', 12, false, false]])
    expect(await told(anime({ status: 'Plan to Watch', episodes: { current: 0 } }), anime({ dateCompleted: new Date('2019-05-01') }))).toEqual([['status', 'Completed', true, false]])
    const watching = started => anime({ status: 'Watching', dateStarted: new Date(started) })
    expect(await told(null, watching('2024-01-01'))).toEqual([['added', 'Watching', false, false]])
    expect(await told(null, watching('2026-12-20'))).toEqual([['added', 'Watching', false, false], ['progress', 12, false, false]])
    expect(await told(null, anime({ status: 'Watching', format: 'Movie', episodes: { current: 1 } }))).toEqual([['added', 'Watching', false, true], ['progress', 1, false, true]])
  })

  it('dates a change synced later by when it was made, when that is believable', async () => {
    const { changedAt } = await import('../../_lib/history.js')
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    const now = Date.parse('2026-12-20T12:00:00Z')
    expect(changedAt('2026-12-17T08:00:00.000Z', now)).toBe(Date.parse('2026-12-17T08:00:00Z'))
    for (const odd of [undefined, 'junk', '2027-01-01T00:00:00Z', '2020-01-01T00:00:00Z']) expect(changedAt(odd, now)).toBe(now)

    const at = new Date(Date.now() - 3 * 864e5).toISOString()
    const { req, res } = mockReqRes({
      method: 'POST', query: { type: 'anime' },
      headers: { ...authHeader(tokenA), 'x-changed-at': at },
      body: { ...sampleAnime, anilistId: null, title: 'Watched on the train' },
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(201)
    const ev = await HistoryEvent.findOne({ entryId: res._json._id, kind: 'added' })
    expect(ev.at.toISOString()).toBe(at)
    // Added then, not on the day it was sent
    expect(new Date(res._json.createdAt).toISOString()).toBe(at)
  })

  it('ignores a future or invalid createdAt and uses now', async () => {
    for (const [title, createdAt] of [['Future', new Date(Date.now() + 864e5).toISOString()], ['Junk', 'not-a-date'], ['Number', 12345]]) {
      const before = Date.now()
      const { req, res } = mockReqRes({
        method: 'POST',
        query: { type: 'anime' },
        headers: authHeader(tokenA),
        body: { ...sampleAnime, anilistId: null, title, createdAt },
      })
      await listHandler(req, res)
      expect(res.statusCode).toBe(201)
      const stored = await Anime.findOne({ title })
      expect(stored.createdAt.getTime()).toBeGreaterThanOrEqual(before - 1000)
      expect(stored.createdAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000)
    }
  })

  it('a PUT cannot change createdAt', async () => {
    const created = await Anime.create({ ...sampleAnime, userId: userA })
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: created._id.toString() },
      headers: authHeader(tokenA),
      body: { createdAt: '2001-01-01T00:00:00.000Z' },
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)
    const stored = await Anime.findById(created._id)
    expect(stored.createdAt.getTime()).toBe(created.createdAt.getTime())
  })
})

describe('createItemHandler — GET/PUT/DELETE /api/media/anime/:id', () => {
  let entryId

  beforeEach(async () => {
    const entry = await Anime.create({ ...sampleAnime, userId: userA })
    entryId = entry._id.toString()
  })

  it('lets the owner read their own entry', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenA),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)
    expect(res._json._id).toBe(entryId)
  })

  it('blocks a different user from reading it — returns 404, not the data', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenB),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(404)
    expect(res._json).not.toHaveProperty('title')
  })

  it('lets the owner update their own entry', async () => {
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenA),
      body: { ...sampleAnime, status: 'Completed' },
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)
    expect(res._json.status).toBe('Completed')
  })

  it('blocks a different user from updating it', async () => {
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenB),
      body: { ...sampleAnime, status: 'Dropped' },
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(404)

    // Confirm the entry was NOT modified by the attempted cross-user write
    const stillOwnedByA = await Anime.findById(entryId)
    expect(stillOwnedByA.status).toBe('Watching')
  })

  it('blocks a different user from deleting it', async () => {
    const { req, res } = mockReqRes({
      method: 'DELETE',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenB),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(404)

    const stillExists = await Anime.findById(entryId)
    expect(stillExists).not.toBeNull()
  })

  it('lets the owner delete their own entry', async () => {
    const { req, res } = mockReqRes({
      method: 'DELETE',
      query: { type: 'anime', id: entryId },
      headers: authHeader(tokenA),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)

    const gone = await Anime.findById(entryId)
    expect(gone).toBeNull()
  })

  it('returns 404 for a nonexistent id', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString()
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', id: fakeId },
      headers: authHeader(tokenA),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(404)
  })
})
describe('createItemHandler — regressions', () => {
  it('a partial PUT only changes the fields it sends', async () => {
    const created = await Anime.create({
      ...sampleAnime,
      userId: userA,
      review: 'Loved it',
      genres: ['Action'],
      customTags: ['fav'],
      rewatchCount: 2,
    })
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: created._id.toString() },
      headers: authHeader(tokenA),
      body: { status: 'Completed' },
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)

    const after = await Anime.findById(created._id)
    expect(after.status).toBe('Completed')
    expect(after.review).toBe('Loved it')
    expect(after.genres).toEqual(['Action'])
    expect(after.customTags).toEqual(['fav'])
    expect(after.rewatchCount).toBe(2)
  })

  it('a PUT cannot move an entry to another user', async () => {
    const created = await Anime.create({ ...sampleAnime, userId: userA })
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: created._id.toString() },
      headers: authHeader(tokenA),
      body: { userId: userB },
    })
    await itemHandler(req, res)
    const after = await Anime.findById(created._id)
    expect(after.userId.toString()).toBe(userA.toString())
  })

  it('accepts a cleared episode count (null) as 0', async () => {
    const created = await Anime.create({ ...sampleAnime, userId: userA, episodes: { current: 5, total: 12 } })
    const { req, res } = mockReqRes({
      method: 'PUT',
      query: { type: 'anime', id: created._id.toString() },
      headers: authHeader(tokenA),
      body: { episodes: { current: null, total: 12 } },
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(200)
    expect(res._json.episodes.current).toBe(0)
  })

  it('returns 404 (not 500) for a malformed id', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', id: 'not-an-object-id' },
      headers: authHeader(tokenA),
    })
    await itemHandler(req, res)
    expect(res.statusCode).toBe(404)
  })

  it('returns 404 for an inherited property name used as a media type', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'constructor' },
      headers: authHeader(tokenA),
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(404)
  })
})

describe('createListHandler — lookup and duplicates', () => {
  it('filters the list by ?anilistId=', async () => {
    await Anime.create({ ...sampleAnime, userId: userA })
    await Anime.create({ ...sampleAnime, title: 'Other', anilistId: 999, userId: userA })
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', anilistId: '999' },
      headers: authHeader(tokenA),
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(200)
    expect(res._json).toHaveLength(1)
    expect(res._json[0].title).toBe('Other')
  })

  it('rejects a non-numeric ?anilistId=', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { type: 'anime', anilistId: 'abc' },
      headers: authHeader(tokenA),
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('returns 409 when the title is already in the list', async () => {
    await Anime.create({ ...sampleAnime, userId: userA })
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { type: 'anime' },
      headers: authHeader(tokenA),
      body: sampleAnime,
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(409)
    expect(await Anime.countDocuments({ userId: userA })).toBe(1)
  })

  it('lets only one of two simultaneous adds through (unique index)', async () => {
    await Anime.init() // make sure the indexes exist before racing
    const post = () => {
      const { req, res } = mockReqRes({
        method: 'POST',
        query: { type: 'anime' },
        headers: authHeader(tokenA),
        body: sampleAnime,
      })
      return listHandler(req, res).then(() => res.statusCode)
    }
    const codes = await Promise.all([post(), post(), post()])
    expect(codes.filter(c => c === 201)).toHaveLength(1)
    expect(codes.filter(c => c === 409)).toHaveLength(2)
    expect(await Anime.countDocuments({ userId: userA })).toBe(1)
  })

  it('still allows several entries without an AniList id', async () => {
    await Anime.init()
    await Anime.create({ ...sampleAnime, anilistId: null, title: 'Old 1', userId: userA })
    await Anime.create({ ...sampleAnime, anilistId: null, title: 'Old 2', userId: userA })
    expect(await Anime.countDocuments({ userId: userA })).toBe(2)
  })

  it('lets a different user add the same title', async () => {
    await Anime.create({ ...sampleAnime, userId: userA })
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { type: 'anime' },
      headers: authHeader(tokenB),
      body: sampleAnime,
    })
    await listHandler(req, res)
    expect(res.statusCode).toBe(201)
  })
})

describe('media validation', () => {
  const post = (type, body) => {
    const { req, res } = mockReqRes({ method: 'POST', query: { type }, headers: authHeader(tokenA), body })
    return listHandler(req, res).then(() => res)
  }

  it('accepts half chapters for manga', async () => {
    const res = await post('manga', { title: 'Half', anilistId: 1, status: 'Reading', type: 'Manhwa', format: 'Series', chapters: { current: 45.5, total: null } })
    expect(res.statusCode).toBe(201)
    expect(res._json.chapters.current).toBe(45.5)
  })

  it('rejects other fractions with a clear message', async () => {
    const res = await post('manga', { title: 'Odd', anilistId: 2, status: 'Reading', type: 'Manhwa', format: 'Series', chapters: { current: 45.3 } })
    expect(res.statusCode).toBe(400)
    expect(res._json.message).toMatch(/whole or half/)
  })

  it('rejects a typo year', async () => {
    const res = await post('anime', { ...sampleAnime, year: 20245 })
    expect(res.statusCode).toBe(400)
  })

  it('rejects an impossible date with 400, not 500', async () => {
    const res = await post('anime', { ...sampleAnime, dateStarted: 'not-a-date' })
    expect(res.statusCode).toBe(400)
    expect(res._json.message).toMatch(/date/i)
  })
})
