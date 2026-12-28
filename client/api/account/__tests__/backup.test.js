import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { gzipSync } from 'node:zlib'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

const mail = vi.hoisted(() => ({ sent: [], fail: false }))
vi.mock('../../_lib/email.js', () => ({
  EmailNotConfigured: class EmailNotConfigured extends Error {},
  EmailSendFailed: class EmailSendFailed extends Error {},
  sendCodeEmail: async () => {},
  sendBackupEmail: async (to, file, at, titles) => {
    if (mail.fail) throw new Error('mail is down')
    mail.sent.push({ to, file: JSON.parse(file), titles })
  },
}))

// A replica set, like Atlas: restores run in a transaction
let mongod, account, runMonthly, M
beforeAll(async () => {
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: account } = await import('../[action].js'))
  ;({ runMonthly } = await import('../../_lib/backup.js'))
  M = {}
  for (const n of ['User', 'Anime', 'Manga', 'Drama', 'Screen', 'AnimeTop10', 'MangaTop10', 'Top10', 'HistoryEvent', 'Backup', 'RateLimitAttempt']) M[n] = mongoose.model(n)
  await connectDB()
  await Promise.all(Object.values(M).map(m => m.init()))
}, 60000)
afterAll(async () => { await mongoose.disconnect(); await mongod.stop() })

let user, token
const slots = first => Array.from({ length: 10 }, (_, i) => ({ position: i + 1, ...(i ? {} : first) }))
beforeEach(async () => {
  await Promise.all(Object.values(M).map(m => m.deleteMany({})))
  mail.sent.length = 0; mail.fail = false
  user = await M.User.create({ username: 'Runa', email: 'runa@example.com', password: 'hunter22', smartLists: [{ id: 'a', realm: 'anime', name: 'Short', rules: { statuses: [], genres: [], formats: [] }, sort: '' }] })
  token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET)
  const own = { userId: user._id }
  const bebop = await M.Anime.create({ ...own, title: 'Cowboy Bebop', anilistId: 1, status: 'Completed', format: 'Series', rating: 9, review: 'See you', customTags: ['space'], createdAt: new Date('2024-01-02'), coverImage: 'c.jpg' })
  await M.Drama.create([
    { ...own, title: 'Signal', tmdbId: 5, tmdbKind: 'tv', type: 'Kdrama', status: 'Completed', format: 'Series' },
    { ...own, title: 'A film', tmdbId: 5, tmdbKind: 'movie', type: 'Kdrama', status: 'Completed', format: 'Movie' },
  ])
  await M.AnimeTop10.create({ ...own, entries: slots({ anilistId: 1, title: 'Cowboy Bebop' }) })
  await M.Top10.create({ ...own, region: 'Movies', entries: slots({ tmdbId: 9, title: 'Heat' }) })
  await M.HistoryEvent.create([
    { ...own, realm: 'anime', entryId: bebop._id, externalId: 1, title: 'Cowboy Bebop', coverImage: 'c.jpg', kind: 'progress', from: 0, to: 26, status: 'Completed', at: new Date('2024-02-01') },
    { ...own, realm: 'manga', entryId: new mongoose.Types.ObjectId(), externalId: 77, title: 'Long gone', kind: 'added', to: 'Reading', at: new Date('2023-02-01') },
  ])
})

const act = async (action, method = 'GET', body = {}, auth = token) => {
  const { req, res } = mockReqRes({ method, query: { action }, body, headers: auth ? { authorization: `Bearer ${auth}` } : {} })
  await account(req, res)
  return res
}
const copies = async () => (await act('backups'))._json.copies
const wreck = async () => {
  await Promise.all(['Anime', 'AnimeTop10', 'Top10', 'HistoryEvent'].map(n => M[n].deleteMany({})))
  await M.User.updateOne({ _id: user._id }, { $set: { smartLists: [] } })
  await M.Drama.updateOne({ title: 'Signal' }, { $set: { rating: 3 } })
  await M.Manga.create({ userId: user._id, title: 'New one', anilistId: 8, type: 'Manga', status: 'Reading', format: 'Series' })
}

async function expectAllBack() {
  const bebop = await M.Anime.findOne({ title: 'Cowboy Bebop' }).lean()
  expect(bebop).toMatchObject({ rating: 9, review: 'See you', customTags: ['space'] })
  expect(bebop.createdAt.toISOString()).toBe('2024-01-02T00:00:00.000Z')
  expect((await M.AnimeTop10.findOne({ userId: user._id })).entries[0].title).toBe('Cowboy Bebop')
  expect((await M.Top10.findOne({ region: 'Movies' })).entries[0].title).toBe('Heat')
  expect((await M.User.findById(user._id)).smartLists.map(l => l.name)).toEqual(['Short'])
  const history = await M.HistoryEvent.find().sort({ at: 1 }).lean()
  expect(history.map(e => e.title)).toEqual(['Long gone', 'Cowboy Bebop'])
  expect(String(history[1].entryId)).toBe(String(bebop._id))
  expect(history[1].coverImage).toBe('c.jpg')
}

describe('restoring', () => {
  it('goes back to a copy exactly, and that can be undone', async () => {
    expect((await act('backup-now', 'POST')).statusCode).toBe(201)
    const signal = await M.Drama.findOne({ title: 'Signal' })
    await wreck()
    const [copy] = await copies()
    expect(copy).toMatchObject({ kind: 'manual', counts: { anime: 1, manga: 0, drama: 2, screen: 0, history: 2 } })
    expect((await act('restore', 'POST', { id: copy.id, mode: 'replace' })).statusCode).toBe(200)
    await expectAllBack()
    expect(await M.Manga.countDocuments()).toBe(0)
    const again = await M.Drama.findOne({ title: 'Signal' })
    expect(again.rating).toBeNull()
    expect(String(again._id)).toBe(String(signal._id))
    // Undo
    const before = (await copies()).find(c => c.kind === 'before')
    await act('restore', 'POST', { id: before.id, mode: 'replace' })
    expect(await M.Anime.countDocuments()).toBe(0)
    expect(await M.Manga.countDocuments()).toBe(1)
    expect((await M.Drama.findOne({ title: 'Signal' })).rating).toBe(3)
  })

  it('adds only what is missing, once', async () => {
    await act('backup-now', 'POST')
    await wreck()
    const [copy] = await copies()
    expect((await act('restore', 'POST', { id: copy.id, mode: 'missing' }))._json).toEqual({ added: 1, kept: 2, invalid: 0 })
    await expectAllBack()
    expect(await M.Manga.countDocuments()).toBe(1)
    expect((await M.Drama.findOne({ title: 'Signal' })).rating).toBe(3)
    expect((await act('restore', 'POST', { id: copy.id, mode: 'missing' }))._json.added).toBe(0)
    expect(await M.HistoryEvent.countDocuments()).toBe(2)
  })

  it('reads a downloaded file, history and Top 10s included', async () => {
    const file = JSON.parse(JSON.stringify((await act('export'))._json))
    file.anime.push({ title: 'Broken', status: 'Nope' })
    await wreck()
    const packed = gzipSync(JSON.stringify(file)).toString('base64')
    expect((await act('restore', 'POST', { file: packed, mode: 'replace' }))._json).toEqual({ added: 3, kept: 0, invalid: 1 })
    await expectAllBack()
  })

  it('changes nothing when it fails partway', async () => {
    await act('backup-now', 'POST')
    await wreck()
    const [copy] = await copies()
    const spy = vi.spyOn(M.HistoryEvent.collection, 'insertMany').mockRejectedValue(new Error('gone'))
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act('restore', 'POST', { id: copy.id, mode: 'replace' }).catch(() => {})
    spy.mockRestore(); quiet.mockRestore()
    expect(await M.Manga.countDocuments()).toBe(1)
    expect(await M.Anime.countDocuments()).toBe(0)
  })

  it('refuses damaged, foreign and empty files, and other people’s copies', async () => {
    const pack = o => gzipSync(JSON.stringify(o)).toString('base64')
    for (const file of ['zzz', pack({ app: 'Other' }), pack({ app: 'Yggdrasil' })])
      expect((await act('restore', 'POST', { file, mode: 'replace' })).statusCode).toBe(400)
    expect(await M.Anime.countDocuments()).toBe(1)
    await act('backup-now', 'POST')
    const [copy] = await copies()
    const other = await M.User.create({ username: 'Odd', email: 'o@example.com', password: 'hunter22' })
    const theirs = jwt.sign({ id: other._id, tv: 0 }, process.env.JWT_SECRET)
    expect((await act('restore', 'POST', { id: copy.id, mode: 'missing' }, theirs)).statusCode).toBe(404)
  })
})

describe('what a restore must not cost', () => {
  it('keeps history older than a big account’s shortened file', async () => {
    const file = (await act('export'))._json
    file.history = file.history.slice(0, 1) // the newest line only
    file.historyTruncated = true
    const packed = gzipSync(JSON.stringify(file)).toString('base64')
    expect((await act('restore', 'POST', { file: packed, mode: 'replace' })).statusCode).toBe(200)
    expect((await M.HistoryEvent.find().sort({ at: 1 })).map(e => e.title)).toEqual(['Long gone', 'Cowboy Bebop'])
  })

  it('a file with nothing in it leaves the older undo copies alone', async () => {
    const [mine] = await M.Backup.create([{ userId: user._id, kind: 'before', data: Buffer.from('a') }, { userId: user._id, kind: 'before', data: Buffer.from('b') }])
    const empty = gzipSync(JSON.stringify({ app: 'Yggdrasil' })).toString('base64')
    for (let i = 0; i < 2; i++) expect((await act('restore', 'POST', { file: empty, mode: 'replace' })).statusCode).toBe(400)
    expect(await M.Backup.countDocuments({ kind: 'before' })).toBe(2)
    expect(await M.Backup.exists({ _id: mine._id })).toBeTruthy()
    expect(await M.Anime.countDocuments()).toBe(1)
  })

  it('a Top 10 alone is worth copying and can be brought back', async () => {
    await Promise.all(['Anime', 'Drama', 'HistoryEvent'].map(n => M[n].deleteMany({})))
    await M.User.updateOne({ _id: user._id }, { $set: { smartLists: [] } })
    expect((await runMonthly()).saved).toBe(1)
    await M.AnimeTop10.deleteMany({})
    const [copy] = await copies()
    expect((await act('restore', 'POST', { id: copy.id, mode: 'missing' })).statusCode).toBe(200)
    expect((await M.AnimeTop10.findOne({ userId: user._id })).entries[0].title).toBe('Cowboy Bebop')
  })

  it('a title no longer in the list keeps one place in the history', async () => {
    await act('backup-now', 'POST')
    const [copy] = await copies()
    const gone = await M.HistoryEvent.findOne({ title: 'Long gone' })
    await M.HistoryEvent.create({ userId: user._id, realm: 'manga', entryId: gone.entryId, externalId: 77, title: 'Long gone', kind: 'rating', to: 7, at: new Date('2023-03-01') })
    await gone.deleteOne()
    await act('restore', 'POST', { id: copy.id, mode: 'missing' })
    const lines = await M.HistoryEvent.find({ title: 'Long gone' })
    expect(lines).toHaveLength(2)
    expect(new Set(lines.map(l => String(l.entryId))).size).toBe(1)
  })
})

describe('every month', () => {
  const at = m => new Date(`2026-${m}-03T05:00:00Z`)
  it('saves one copy a month, keeps six, and emails only those who asked', async () => {
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 1, emailed: 0, failed: 0 })
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 0, emailed: 0, failed: 0 })
    expect((await act('backup-email', 'PUT', { on: true }))._json.email).toBe(true)
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 0, emailed: 1, failed: 0 })
    expect(mail.sent[0]).toMatchObject({ to: 'runa@example.com', titles: 3 })
    expect(mail.sent[0].file.anime[0].title).toBe('Cowboy Bebop')
    expect(JSON.stringify(mail.sent[0].file)).not.toMatch(/runa@example|password|userId/)
    for (const m of ['02', '03', '04', '05', '06', '07', '08']) await runMonthly({ now: at(m) })
    expect(await copies()).toHaveLength(6)
    expect(mail.sent).toHaveLength(8)
  })

  it('copies an account that was empty at the start of the month once it has titles', async () => {
    const late = await M.User.create({ username: 'Late', email: 'late@example.com', password: 'hunter22', emailBackups: true })
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 1, emailed: 0, failed: 0 })
    await M.Anime.create({ userId: late._id, title: 'Mushishi', anilistId: 457, status: 'Watching', format: 'Series' })
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 1, emailed: 1, failed: 0 })
    expect(mail.sent[0].to).toBe('late@example.com')
  })

  it('picks up what a run that was cut off left claimed, but not what another is doing', async () => {
    const claimed = ago => M.User.updateOne({ _id: user._id }, { $set: { backupMonth: `2026-01~${Date.now() - ago}` } })
    await claimed(60_000)
    expect((await runMonthly({ now: at('01') })).saved).toBe(0)
    await claimed(2 * 60 * 60_000)
    expect((await runMonthly({ now: at('01') })).saved).toBe(1)
    expect((await M.User.findById(user._id)).backupMonth).toBe('2026-01')
  })

  it('tries a failed email again, without a second copy', async () => {
    await act('backup-email', 'PUT', { on: true })
    mail.fail = true
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 1, emailed: 0, failed: 1 })
    quiet.mockRestore()
    mail.fail = false
    expect(await runMonthly({ now: at('01') })).toEqual({ saved: 0, emailed: 1, failed: 0 })
  })

  it('runs without a login but gives nothing away, and needs the secret if one is set', async () => {
    expect((await act('backup-run', 'GET', {}, null))._json).toEqual({ ok: true })
    expect(await M.Backup.countDocuments()).toBe(1)
    process.env.CRON_SECRET = 'a-long-enough-secret'
    try { expect((await act('backup-run', 'GET', {}, null)).statusCode).toBe(401) } finally { delete process.env.CRON_SECRET }
    expect((await act('backups', 'GET', {}, null)).statusCode).toBe(401)
  })

  it('deleting the account deletes its copies', async () => {
    await act('backup-now', 'POST')
    await act('delete', 'POST', { password: 'hunter22', confirm: 'DELETE' })
    expect(await M.Backup.countDocuments()).toBe(0)
  })
})
