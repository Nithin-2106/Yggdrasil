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

let mongod, account, User, RateLimitAttempt, EmailCode
beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: account } = await import('../[action].js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: RateLimitAttempt } = await import('../../_lib/models/RateLimitAttempt.js'))
  ;({ default: EmailCode } = await import('../../_lib/models/EmailCode.js'))
  await connectDB()
}, 30000)
afterAll(async () => { await mongoose.disconnect(); await mongod.stop() })

const WORD = 'quiet-river'
let user, token
beforeEach(async () => {
  await Promise.all([User, RateLimitAttempt, EmailCode].map(M => M.deleteMany({})))
  mailbox.length = 0
  user = await User.create({ username: 'Runa', email: 'runa@example.com', password: 'hunter22', emailVerified: true })
  token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET)
})
const act = async (action, method = 'GET', body = {}, { auth = token, key } = {}) => {
  const { req, res } = mockReqRes({ method, query: { action }, body, headers: { ...(auth && { authorization: `Bearer ${auth}` }), ...(key && { 'x-gate': key }) } })
  await account(req, res)
  return { status: res.statusCode, ...res._json }
}
const choose = () => act('gate', 'PUT', { word: WORD })
const speak = word => act('gate', 'POST', { word })

describe('the fifth door', () => {
  it('needs a login', async () => {
    expect((await act('gate', 'GET', {}, { auth: null })).status).toBe(401)
    expect((await act('gate', 'POST', { word: WORD }, { auth: null })).status).toBe(401)
  })

  it('takes a first word once, keeps it hashed, and opens to it', async () => {
    expect(await act('gate')).toMatchObject({ status: 200, set: false, wait: 0 })
    expect((await speak(WORD)).status).toBe(409)
    expect((await act('gate', 'PUT', { word: 'short' })).status).toBe(400)
    expect((await choose()).key).toBeTruthy()
    expect((await act('gate', 'PUT', { word: 'another-word' })).status).toBe(409)
    expect((await act('gate')).set).toBe(true)
    expect((await User.findById(user._id).select('+gateHash')).gateHash).toMatch(/^\$2/)
    const { status, key } = await speak(WORD)
    expect(status).toBe(200)
    expect((await act('gate-inside', 'GET', {}, { key })).ok).toBe(true)
  })

  it('answers only to its own key', async () => {
    const { key } = await choose()
    expect((await act('gate-inside')).status).toBe(403)
    expect((await act('gate-inside', 'GET', {}, { key: token })).status).toBe(403)
    // the key is no login
    expect((await act('summary', 'GET', {}, { auth: key })).status).toBe(401)
    // nor does it open another account's
    const other = await User.create({ username: 'Odd', email: 'odd@example.com', password: 'hunter22' })
    const auth = jwt.sign({ id: other._id, tv: 0 }, process.env.JWT_SECRET)
    expect((await act('gate-inside', 'GET', {}, { auth, key })).status).toBe(403)
  })

  it('falls silent for 15 minutes after five wrong words, even to the right one', async () => {
    await choose()
    for (let i = 0; i < 4; i++) expect(await speak('wrong')).toMatchObject({ status: 403, wait: 0 })
    expect(await speak('wrong')).toMatchObject({ status: 429, wait: 900 })
    expect((await speak(WORD)).status).toBe(429)
    expect((await act('gate')).wait).toBeGreaterThan(890)
    await RateLimitAttempt.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 15 * 60 * 1000 - 1000) } })
    expect((await act('gate')).wait).toBe(0)
    expect((await speak(WORD)).status).toBe(200)
  })

  it('forgets wrong words once the right one is said', async () => {
    await choose()
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) await speak('wrong')
      expect((await speak(WORD)).status).toBe(200)
    }
  })

  it('compares no more than five of many words sent at once', async () => {
    await choose()
    const all = await Promise.all(Array.from({ length: 12 }, () => speak('wrong')))
    expect(all.filter(r => r.status === 403).length).toBeLessThan(5)
    expect(all.filter(r => r.status === 429).length).toBeGreaterThan(7)
  })

  it('changes the word by an emailed code, which ends older keys and the silence', async () => {
    expect((await act('gate-forgot', 'POST')).status).toBe(409)
    const { key: old } = await choose()
    for (let i = 0; i < 5; i++) await speak('wrong')
    expect((await act('gate-forgot', 'POST')).status).toBe(200)
    const { code, to, purpose } = mailbox.at(-1)
    expect({ to, purpose }).toEqual({ to: 'runa@example.com', purpose: 'gate' })
    expect((await act('gate-reset', 'POST', { code: code === '000000' ? '111111' : '000000', word: 'new-river' })).status).toBe(400)
    const { status, key } = await act('gate-reset', 'POST', { code, word: 'new-river' })
    expect(status).toBe(200)
    expect((await act('gate-inside', 'GET', {}, { key })).ok).toBe(true)
    expect((await act('gate-inside', 'GET', {}, { key: old })).status).toBe(403)
    expect((await speak(WORD)).status).toBe(403)
    expect((await speak('new-river')).status).toBe(200)
  })

  it('is not told of in the summary or the backup', async () => {
    await choose()
    expect(JSON.stringify([await act('summary'), await act('export')])).not.toMatch(/gate/i)
  })
})
