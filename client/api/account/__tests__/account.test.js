import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

const mailbox = vi.hoisted(() => [])
vi.mock('../../_lib/email.js', () => ({
  EmailNotConfigured: class EmailNotConfigured extends Error {},
  EmailSendFailed: class EmailSendFailed extends Error {},
  sendCodeEmail: async (to, code, purpose) => { mailbox.push({ to, code, purpose }) },
}))

let mongod
let account, publicProfile, listHandler, itemHandler, animeTop10, dramaTop10
let User, Anime, Drama, AnimeTop10, Top10, RateLimitAttempt, EmailCode

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: account } = await import('../[action].js'))
  ;({ default: publicProfile } = await import('../../u/[username].js'))
  ;({ default: animeTop10 } = await import('../../animetop10/[...params].js'))
  ;({ default: dramaTop10 } = await import('../../top10/[region]/index.js'))
  const factory = await import('../../_lib/crudFactory.js')
  listHandler = factory.createListHandler()
  itemHandler = factory.createItemHandler()
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: Anime } = await import('../../_lib/models/Anime.js'))
  ;({ default: Drama } = await import('../../_lib/models/Drama.js'))
  ;({ default: AnimeTop10 } = await import('../../_lib/models/AnimeTop10.js'))
  ;({ default: Top10 } = await import('../../_lib/models/Top10.js'))
  ;({ default: RateLimitAttempt } = await import('../../_lib/models/RateLimitAttempt.js'))
  ;({ default: EmailCode } = await import('../../_lib/models/EmailCode.js'))
  await connectDB()
  await Drama.syncIndexes()
}, 30000)

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

let user, token
beforeEach(async () => {
  await Promise.all([User, Anime, Drama, AnimeTop10, Top10, RateLimitAttempt, EmailCode].map(M => M.deleteMany({})))
  mailbox.length = 0
  user = await User.create({ username: 'Runa', email: 'runa@example.com', password: 'hunter22', emailVerified: true })
  token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET)
})

const run = (handler, { method = 'GET', query = {}, body = {}, auth = token } = {}) => {
  const { req, res } = mockReqRes({ method, query, body, headers: auth ? { authorization: `Bearer ${auth}` } : {} })
  return handler(req, res).then(() => res)
}
const act = (action, method, body, auth) => run(account, { method, query: { action }, body, auth })

describe('account settings', () => {
  it('summarises the account without leaking the password', async () => {
    const res = await act('summary', 'GET')
    expect(res.statusCode).toBe(200)
    expect(res._json).toMatchObject({ username: 'Runa', hasPassword: true, googleConnected: false, isPublic: false })
    expect(res._json.password).toBeUndefined()
  })

  it('changes the username, refusing a taken name', async () => {
    await User.create({ username: 'Taken', email: 't@example.com', password: 'hunter22' })
    expect((await act('profile', 'PUT', { username: 'taken' })).statusCode).toBe(400)
    const ok = await act('profile', 'PUT', { username: 'Runa Fjord', isPublic: true })
    expect(ok.statusCode).toBe(200)
    expect(ok._json.user.username).toBe('Runa Fjord')
    expect(ok._json.isPublic).toBe(true)
  })

  it('changes the password only with the current one, and signs out other sessions', async () => {
    expect((await act('password', 'POST', { currentPassword: 'wrong', newPassword: 'newpass99' })).statusCode).toBe(400)
    const res = await act('password', 'POST', { currentPassword: 'hunter22', newPassword: 'newpass99' })
    expect(res.statusCode).toBe(200)
    expect((await act('summary', 'GET')).statusCode).toBe(401) // old token
    expect((await act('summary', 'GET', {}, res._json.token)).statusCode).toBe(200)
    expect(await (await User.findById(user._id)).comparePassword('newpass99')).toBe(true)
  })

  it('parallel guesses at the current password cannot slip past the limit', async () => {
    const tries = await Promise.all(Array.from({ length: 30 }, () => act('password', 'POST', { currentPassword: 'wrong', newPassword: 'newpass99' })))
    const checked = tries.filter(r => r.statusCode === 400).length
    expect(checked).toBeLessThanOrEqual(10)
    expect(tries.every(r => r.statusCode === 400 || r.statusCode === 429)).toBe(true)
  })

  it('moves the account to a new email once its code is entered', async () => {
    const start = await act('email-start', 'POST', { newEmail: 'new@example.com', password: 'hunter22' })
    expect(start.statusCode).toBe(200)
    const code = mailbox.find(m => m.to === 'new@example.com' && m.purpose === 'email-change').code
    const done = await act('email-confirm', 'POST', { newEmail: 'new@example.com', code })
    expect(done.statusCode).toBe(200)
    expect((await User.findById(user._id)).email).toBe('new@example.com')
  })

  it('refuses an email another account uses', async () => {
    await User.create({ username: 'Other', email: 'other@example.com', password: 'hunter22' })
    expect((await act('email-start', 'POST', { newEmail: 'other@example.com', password: 'hunter22' })).statusCode).toBe(400)
    expect(mailbox.length).toBe(0)
  })

  it('deletes the account and everything in it', async () => {
    await Anime.create({ title: 'Frieren', status: 'Watching', format: 'Series', userId: user._id })
    expect((await act('delete', 'POST', { password: 'hunter22', confirm: 'nope' })).statusCode).toBe(400)
    expect((await act('delete', 'POST', { password: 'wrong', confirm: 'DELETE' })).statusCode).toBe(400)
    expect((await act('delete', 'POST', { password: 'hunter22', confirm: 'DELETE' })).statusCode).toBe(200)
    expect(await User.countDocuments({ _id: user._id })).toBe(0)
    expect(await Anime.countDocuments({ userId: user._id })).toBe(0)
  })
})

describe('backup', () => {
  it('exports every list without ids or owner', async () => {
    await Anime.create({ title: 'Frieren', anilistId: 154587, status: 'Completed', format: 'Series', userId: user._id })
    const res = await act('export', 'GET')
    expect(res.statusCode).toBe(200)
    expect(res._json.anime).toHaveLength(1)
    expect(res._json.anime[0].title).toBe('Frieren')
    expect(res._json.anime[0]._id).toBeUndefined()
    expect(res._json.anime[0].userId).toBeUndefined()
  })

  it('imports entries, skipping ones already in the list and counting bad rows', async () => {
    await Anime.create({ title: 'Frieren', anilistId: 154587, status: 'Completed', format: 'Series', userId: user._id })
    const res = await act('import', 'POST', {
      type: 'anime',
      entries: [
        { title: 'Frieren', anilistId: 154587, status: 'Watching', format: 'Series' },
        { title: 'Mushishi', anilistId: 457, status: 'Completed', format: 'Series', rating: 9 },
        { title: 'Mushishi again', anilistId: 457, status: 'Completed', format: 'Series' },
        { title: '', status: 'Nope', format: 'Series' },
      ],
    })
    expect(res.statusCode).toBe(200)
    expect(res._json).toMatchObject({ added: 1, skipped: 2, invalid: 1 })
    expect(await Anime.countDocuments({ userId: user._id })).toBe(2)
  })

  it('gives an imported title its history back', async () => {
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    const old = { userId: user._id, realm: 'anime', entryId: user._id, kind: 'progress', from: 0, to: 3, at: new Date() }
    await HistoryEvent.create([{ ...old, externalId: 457, title: 'Mushishi' }, { ...old, externalId: 1, title: 'Another' }])
    await act('import', 'POST', { type: 'anime', entries: [{ title: 'Mushishi', anilistId: 457, status: 'Completed', format: 'Series' }] })
    const entry = await Anime.findOne({ anilistId: 457 })
    expect((await HistoryEvent.find({ entryId: entry._id })).map(e => e.title)).toEqual(['Mushishi'])
  })
})

describe('Top 10 reorder', () => {
  it('moves slots into the new order and renumbers them', async () => {
    await run(animeTop10, { query: { params: ['list'] } })
    for (const [pos, title] of [[1, 'A'], [2, 'B'], [3, 'C']]) {
      await run(animeTop10, { method: 'PUT', query: { params: [String(pos)] }, body: { title, anilistId: pos } })
    }
    const res = await run(animeTop10, { method: 'PUT', query: { params: ['reorder'] }, body: { order: [3, 1, 2, 4, 5, 6, 7, 8, 9, 10] } })
    expect(res.statusCode).toBe(200)
    expect(res._json.entries.slice(0, 3).map(e => [e.position, e.title])).toEqual([[1, 'C'], [2, 'A'], [3, 'B']])
  })

  it('refuses an order that repeats or misses a slot', async () => {
    await run(animeTop10, { query: { params: ['list'] } })
    const res = await run(animeTop10, { method: 'PUT', query: { params: ['reorder'] }, body: { order: [1, 1, 2, 3, 4, 5, 6, 7, 8, 9] } })
    expect(res.statusCode).toBe(400)
  })

  it('works for a Midgard region', async () => {
    await run(dramaTop10, { query: { region: 'Korean' } })
    await Top10.updateOne({ userId: user._id, region: 'Korean', 'entries.position': 2 }, { $set: { 'entries.$.title': 'Moving' } })
    const res = await run(dramaTop10, { method: 'PUT', query: { region: 'Korean' }, body: { order: [2, 1, 3, 4, 5, 6, 7, 8, 9, 10] } })
    expect(res.statusCode).toBe(200)
    expect(res._json.entries[0].title).toBe('Moving')
  })
})

describe('films in Midgard', () => {
  const add = body => run(listHandler, { method: 'POST', query: { type: 'drama' }, body })
  const base = { title: 'X', status: 'Plan to Watch', type: 'Kdrama' }

  it('a film and a series with the same TMDB number can both be added', async () => {
    expect((await add({ ...base, tmdbId: 500, format: 'Series' })).statusCode).toBe(201)
    expect((await add({ ...base, tmdbId: 500, tmdbKind: 'movie', format: 'Movie' })).statusCode).toBe(201)
    expect((await add({ ...base, tmdbId: 500, tmdbKind: 'movie', format: 'Movie' })).statusCode).toBe(409)
  })

  it('saves the season being watched', async () => {
    const res = await add({ ...base, tmdbId: 9, format: 'Series', season: { current: 2, total: 3 } })
    expect(res._json.season).toEqual({ current: 2, total: 3 })
    const id = res._json._id
    const upd = await run(itemHandler, { method: 'PUT', query: { type: 'drama', id }, body: { season: { current: 3, total: 3 } } })
    expect(upd._json.season.current).toBe(3)
  })

  it('looks an entry up by kind', async () => {
    await add({ ...base, tmdbId: 77, tmdbKind: 'movie', format: 'Movie' })
    const tv = await run(listHandler, { query: { type: 'drama', tmdbId: '77' } })
    const film = await run(listHandler, { query: { type: 'drama', tmdbId: '77', tmdbKind: 'movie' } })
    expect(tv._json).toHaveLength(0)
    expect(film._json).toHaveLength(1)
  })
})

describe('watch history', () => {
  const add = body => run(listHandler, { method: 'POST', query: { type: 'anime' }, body })
  const put = (id, body) => run(itemHandler, { method: 'PUT', query: { type: 'anime', id }, body })

  it('logs additions, progress, status and rating changes, newest first', async () => {
    const created = await add({ title: 'Frieren', anilistId: 154587, status: 'Watching', format: 'Series', episodes: { current: 2, total: 28 } })
    const id = created._json._id
    await put(id, { episodes: { current: 5, total: 28 } })
    await put(id, { status: 'Completed', rating: 9, episodes: { current: 28, total: 28 } })
    await put(id, { review: 'lovely' }) // nothing tracked changed

    const res = await act('history', 'GET')
    expect(res.statusCode).toBe(200)
    const kinds = res._json.events.map(e => `${e.kind}:${e.from}->${e.to}`)
    expect(kinds).toEqual(expect.arrayContaining(['added:null->Watching', 'progress:0->2', 'progress:2->5', 'progress:5->28', 'status:Watching->Completed', 'rating:null->9']))
    expect(res._json.events).toHaveLength(6)
    expect(res._json.events[0].title).toBe('Frieren')

    const one = await run(account, { query: { action: 'history', entryId: id } })
    expect(one._json.events).toHaveLength(6)
    const other = await run(account, { query: { action: 'history', realm: 'manga' } })
    expect(other._json.events).toHaveLength(0)
  })

  it('putting a deleted entry back (Undo) logs nothing new', async () => {
    const createdAt = '2024-03-01T10:00:00.000Z'
    const back = await add({ title: 'Mushishi', anilistId: 457, status: 'Completed', format: 'Series', rating: 9, episodes: { current: 26, total: 26 }, createdAt })
    expect(back.statusCode).toBe(201)
    expect(new Date(back._json.createdAt).toISOString()).toBe(createdAt)
    expect((await act('history', 'GET'))._json.events.filter(e => e.title === 'Mushishi')).toHaveLength(0)
  })

  it('removes one line, only your own', async () => {
    const created = await add({ title: 'A', status: 'Watching', format: 'Series' })
    const [ev] = (await act('history', 'GET'))._json.events
    expect(created.statusCode).toBe(201)
    expect((await act('history-delete', 'POST', { id: String(ev._id) })).statusCode).toBe(200)
    expect((await act('history-delete', 'POST', { id: String(ev._id) })).statusCode).toBe(404)
  })

  it('cannot remove another user’s line', async () => {
    const { default: HistoryEvent } = await import('../../_lib/models/HistoryEvent.js')
    const other = await HistoryEvent.create({ userId: new mongoose.Types.ObjectId(), realm: 'anime', entryId: new mongoose.Types.ObjectId(), title: 'X', kind: 'added', to: 'Watching', at: new Date() })
    expect((await act('history-delete', 'POST', { id: String(other._id) })).statusCode).toBe(404)
    expect(await HistoryEvent.countDocuments({ _id: other._id })).toBe(1)
  })

  it('pages back without skipping events from one save, newest first', async () => {
    // One add makes three events (added, progress, rating) in the same save.
    await add({ title: 'Frieren', status: 'Watching', format: 'Series', rating: 9, episodes: { current: 3, total: 28 } })
    const first = await run(account, { query: { action: 'history', limit: '2' } })
    expect(first._json.events.map(e => e.kind)).toEqual(['rating', 'progress'])
    expect(first._json.more).toBe(true)
    const rest = await run(account, { query: { action: 'history', limit: '2', before: new Date(first._json.events[1].at).toISOString() } })
    expect(rest._json.events.map(e => e.kind)).toEqual(['added'])
    // Only the first page says when the story began
    expect(new Date(first._json.first).getTime()).toBe(new Date(rest._json.events[0].at).getTime())
    expect(rest._json.first).toBeUndefined()
  })

  it('counts a new drama season from zero, not as a step back', async () => {
    const d = await run(listHandler, { method: 'POST', query: { type: 'drama' }, body: { title: 'Kingdom', tmdbId: 70593, type: 'Kdrama', status: 'Watching', format: 'Series', season: { current: 1, total: 2 }, episodes: { current: 6, total: 6 } } })
    expect(d.statusCode).toBe(201)
    await run(itemHandler, { method: 'PUT', query: { type: 'drama', id: d._json._id }, body: { season: { current: 2, total: 2 }, episodes: { current: 1, total: 6 } } })
    const { events } = (await run(account, { query: { action: 'history', realm: 'drama' } }))._json
    expect(events.filter(e => e.kind === 'progress').map(e => `${e.from}->${e.to}`)).toEqual(['0->1', '0->6'])
  })

  it('refuses a bad paging date', async () => {
    expect((await run(account, { query: { action: 'history', before: 'not-a-date' } })).statusCode).toBe(400)
  })
})

describe('smart lists', () => {
  const list = { id: 'sl1', realm: 'anime', name: 'Short and great', rules: { statuses: ['Plan to Watch'], minRating: 8, maxLength: 13, tags: ['cosy'] } }

  it('saves and reads the set, with defaults filled in', async () => {
    const put = await act('smart-lists', 'PUT', { lists: [list] })
    expect(put.statusCode).toBe(200)
    const get = await act('smart-lists', 'GET')
    expect(get._json.lists[0]).toMatchObject({ id: 'sl1', name: 'Short and great', rules: { tagMode: 'any', unfinished: false, minRating: 8 } })
  })

  it('refuses bad lists', async () => {
    expect((await act('smart-lists', 'PUT', { lists: [{ ...list, name: '' }] })).statusCode).toBe(400)
    expect((await act('smart-lists', 'PUT', { lists: [list, list] })).statusCode).toBe(400)
    expect((await act('smart-lists', 'PUT', { lists: [{ ...list, realm: 'books' }] })).statusCode).toBe(400)
    expect((await act('smart-lists', 'PUT', { lists: [{ ...list, rules: { minRating: 9, maxRating: 5 } }] })).statusCode).toBe(400)
    expect((await act('smart-lists', 'PUT', { lists: [{ ...list, rules: { statuses: [''] } }] })).statusCode).toBe(400)
  })
})

describe('public profile', () => {
  it('is hidden until switched on, then shows stats and Top 10 without the email', async () => {
    await Anime.create({ title: 'Frieren', status: 'Completed', format: 'Series', rating: 9, episodes: { current: 28, total: 28 }, userId: user._id })
    expect((await run(publicProfile, { query: { username: 'runa' }, auth: null })).statusCode).toBe(404)
    await User.updateOne({ _id: user._id }, { isPublic: true })
    const res = await run(publicProfile, { query: { username: 'runa' }, auth: null })
    expect(res.statusCode).toBe(200)
    expect(res._json.username).toBe('Runa')
    expect(res._json.email).toBeUndefined()
    expect(res._json.stats.anime).toMatchObject({ total: 1, rated: 1, meanRating: 9, progress: 28 })
  })
})
