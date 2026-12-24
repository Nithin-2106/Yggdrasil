import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { mockReqRes } from '../../_lib/__tests__/testHelpers.js'

// Emailed codes land here instead of being sent.
const mailbox = vi.hoisted(() => [])
vi.mock('../../_lib/email.js', () => ({
  EmailNotConfigured: class EmailNotConfigured extends Error {},
  EmailSendFailed: class EmailSendFailed extends Error {},
  sendCodeEmail: async (to, code, purpose) => {
    if (to.startsWith('bounce@') || mailbox.down) {
      const { EmailSendFailed } = await import('../../_lib/email.js')
      throw new EmailSendFailed('Brevo 401: test')
    }
    mailbox.push({ to, code, purpose })
  },
}))
// Google ID tokens: the test names the claims a token stands for.
const googleTokens = vi.hoisted(() => new Map())
vi.mock('jose', () => ({
  createRemoteJWKSet: () => ({}),
  jwtVerify: async (token) => {
    if (!googleTokens.has(token)) throw new Error('bad signature')
    return { payload: googleTokens.get(token) }
  },
}))

let mongod
let handler
let User
let RateLimitAttempt
let EmailCode

const lastCode = (email, purpose) =>
  [...mailbox].reverse().find(m => m.to === email && (!purpose || m.purpose === purpose))?.code

// The sign-up token the register reply gave "this browser", by email; sent
// along automatically unless a test passes its own.
const signupTokens = new Map()
const call = (action, body, headers = {}) => {
  const email = String(body?.email || '').toLowerCase()
  const needsToken = action === 'verify-email' || (action === 'resend-code' && body?.purpose === 'signup')
  if (needsToken && body && !('token' in body) && signupTokens.has(email)) body = { ...body, token: signupTokens.get(email) }
  const { req, res } = mockReqRes({ method: 'POST', query: { action }, body, headers })
  return handler(req, res).then(() => {
    if (action === 'register' && res._json?.signupToken) signupTokens.set(email, res._json.signupToken)
    return res
  })
}

// Full sign-up: details, then the emailed code.
async function signUp(body) {
  const first = await call('register', body)
  if (first.statusCode !== 200) return first
  return call('verify-email', { email: body.email, code: lastCode(body.email.toLowerCase(), 'signup') })
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongod.getUri()
  process.env.JWT_SECRET = 'test-secret'

  // Dynamic import AFTER env vars exist — mongodb.ts reads
  // process.env.MONGODB_URI at module load time and throws if unset.
  const { connectDB } = await import('../../_lib/mongodb.js')
  ;({ default: handler } = await import('../[action].js'))
  ;({ default: User } = await import('../../_lib/models/User.js'))
  ;({ default: RateLimitAttempt } = await import('../../_lib/models/RateLimitAttempt.js'))
  ;({ default: EmailCode } = await import('../../_lib/models/EmailCode.js'))

  // Actually establish the connection — the handler calls connectDB()
  // per-request, but beforeEach's deleteMany() runs before any request
  // fires, so without this Mongoose buffers commands against nothing
  // and times out.
  await connectDB()
}, 30000)

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

beforeEach(async () => {
  await User.deleteMany({})
  await RateLimitAttempt.deleteMany({})
  await EmailCode.deleteMany({})
  mailbox.length = 0
})

describe('POST /api/auth/register', () => {
  it('emails a code and creates no account until it is entered', async () => {
    const res = await call('register', { username: 'shadow', email: 'Shadow@Example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(200)
    expect(res._json.status).toBe('code_sent')
    expect(res._json.token).toBeUndefined()
    expect(lastCode('shadow@example.com', 'signup')).toMatch(/^\d{6}$/)
    expect(await User.countDocuments()).toBe(0)
  })

  it('the emailed code creates a verified account and signs in', async () => {
    const res = await signUp({ username: 'shadow', email: 'shadow@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(201)
    expect(res._json.token).toBeTruthy()
    expect(res._json.user.username).toBe('shadow')
    expect(res._json.user.email).toBe('shadow@example.com')
    const stored = await User.findOne({ email: 'shadow@example.com' })
    expect(stored.emailVerified).toBe(true)
    expect((await call('login', { email: 'shadow@example.com', password: 'hunter22' })).statusCode).toBe(200)
  })

  it('hashes the password — never stores it in plaintext', async () => {
    await signUp({ username: 'shadow', email: 'shadow@example.com', password: 'hunter22' })

    const stored = await User.findOne({ email: 'shadow@example.com' })
    expect(stored.password).not.toBe('hunter22')
    expect(stored.password.length).toBeGreaterThan(20) // bcrypt hash length
  })

  it('rejects a duplicate email', async () => {
    await User.create({ username: 'first', email: 'dup@example.com', password: 'hunter22' })

    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { username: 'second', email: 'dup@example.com', password: 'hunter22' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(400)
    expect(res._json.message).toMatch(/sign in instead/i)
  })

  it('rejects a duplicate username (case-insensitive)', async () => {
    await User.create({ username: 'Shadow', email: 'a@example.com', password: 'hunter22' })

    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { username: 'shadow', email: 'b@example.com', password: 'hunter22' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(400)
  })

  it('treats regex characters in a username literally', async () => {
    await User.create({ username: 'axb', email: 'a@example.com', password: 'hunter22' })

    // Unescaped, the "." in "a.b" would match the existing "axb"
    const res = await signUp({ username: 'a.b', email: 'b@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(201)
  })

  it('rejects a password over 72 characters', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { username: 'longpw', email: 'l@example.com', password: 'x'.repeat(73) },
    })
    await handler(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('rejects a non-https profile image', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { username: 'pic', email: 'p@example.com', password: 'hunter22', profileImage: 'javascript:alert(1)' },
    })
    await handler(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('rejects a password under 8 characters', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { username: 'shadow', email: 'shadow@example.com', password: 'hunter2' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(400)
  })

  it('rejects missing required fields', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'register' },
      body: { email: 'shadow@example.com', password: 'hunter22' }, // no username
    })

    await handler(req, res)

    expect(res.statusCode).toBe(400)
  })
})

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    // Created via the model so the pre-save bcrypt hook runs
    await User.create({ username: 'shadow', email: 'shadow@example.com', password: 'hunter22' })
  })

  it('logs in with correct credentials', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'shadow@example.com', password: 'hunter22' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(200)
    expect(res._json.token).toBeTruthy()
    expect(res._json.user.username).toBe('shadow')
  })

  it('gives a login that lasts a year', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'shadow@example.com', password: 'hunter22' },
    })
    await handler(req, res)
    const { iat, exp } = jwt.decode(res._json.token)
    expect(exp - iat).toBe(365 * 24 * 60 * 60)
  })

  it('is case-insensitive on email', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'SHADOW@EXAMPLE.COM', password: 'hunter22' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(200)
  })

  it('rejects a wrong password', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'shadow@example.com', password: 'wrongpass' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(401)
  })

  it('rejects an unknown email', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'nobody@example.com', password: 'hunter22' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(401)
  })

  it('rejects a missing password', async () => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'shadow@example.com' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(400)
  })
})

describe('GET /api/auth/me', () => {
  let user

  beforeEach(async () => {
    user = await User.create({ username: 'shadow', email: 'shadow@example.com', password: 'hunter22' })
  })

  it('returns the user for a valid token', async () => {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' })
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { action: 'me' },
      headers: { authorization: `Bearer ${token}` },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(200)
    expect(res._json.username).toBe('shadow')
    expect(res._json.password).toBeUndefined() // never leak the hash
  })

  it('answers 503, not 401, when the database fails (so the user stays signed in)', async () => {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' })
    const spy = vi.spyOn(User, 'findById').mockImplementationOnce(() => { throw new Error('db down') })
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { action: 'me' },
      headers: { authorization: `Bearer ${token}` },
    })

    await handler(req, res)
    spy.mockRestore()

    expect(res.statusCode).toBe(503)
  })

  it('rejects a missing token', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { action: 'me' },
      headers: {},
    })

    await handler(req, res)

    expect(res.statusCode).toBe(401)
  })

  it('rejects a malformed token with 401 (not 500)', async () => {
    const { req, res } = mockReqRes({
      method: 'GET',
      query: { action: 'me' },
      headers: { authorization: 'Bearer not-a-real-token' },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(401)
  })

  it('rejects a token for a deleted user', async () => {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' })
    await User.deleteOne({ _id: user._id })

    const { req, res } = mockReqRes({
      method: 'GET',
      query: { action: 'me' },
      headers: { authorization: `Bearer ${token}` },
    })

    await handler(req, res)

    expect(res.statusCode).toBe(401)
  })
})

describe('Rate limiting', () => {
  it('blocks login after 5 failed attempts, even with the correct password on the 6th try', async () => {
    await User.create({ username: 'limited', email: 'limited@example.com', password: 'hunter22' })

    for (let i = 0; i < 5; i++) {
      const { req, res } = mockReqRes({
        method: 'POST',
        query: { action: 'login' },
        body: { email: 'limited@example.com', password: 'wrongpass' },
      })
      await handler(req, res)
      expect(res.statusCode).toBe(401)
    }

    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'limited@example.com', password: 'hunter22' }, // correct this time
    })
    await handler(req, res)

    expect(res.statusCode).toBe(429)
  })

  const login = (email, password, ip) => {
    const { req, res } = mockReqRes({
      method: 'POST',
      query: { action: 'login' },
      body: { email, password },
      headers: ip ? { 'x-forwarded-for': ip } : {},
    })
    return handler(req, res).then(() => res)
  }

  it('a stranger on another network cannot lock you out with 5 wrong passwords', async () => {
    await User.create({ username: 'target', email: 'target@example.com', password: 'hunter22' })
    for (let i = 0; i < 6; i++) await login('target@example.com', 'wrongpass', '203.0.113.9')
    expect((await login('target@example.com', 'hunter22', '198.51.100.7')).statusCode).toBe(200)
  })

  it('a successful sign-in forgives your earlier typos', async () => {
    await User.create({ username: 'typo', email: 'typo@example.com', password: 'hunter22' })
    for (let i = 0; i < 4; i++) await login('typo@example.com', 'wrongpass')
    expect((await login('typo@example.com', 'hunter22')).statusCode).toBe(200)
    for (let i = 0; i < 4; i++) expect((await login('typo@example.com', 'wrongpass')).statusCode).toBe(401)
  })

  it('parallel guesses cannot slip past the limit', async () => {
    await User.create({ username: 'burst', email: 'burst@example.com', password: 'hunter22' })
    const results = await Promise.all(Array.from({ length: 12 }, () => login('burst@example.com', 'wrongpass')))
    expect(results.filter(r => r.statusCode === 401).length).toBeLessThanOrEqual(5)
  })

  it('does not count successful logins toward the failed-attempt limit', async () => {
    await User.create({ username: 'ok', email: 'ok@example.com', password: 'hunter22' })

    for (let i = 0; i < 10; i++) {
      const { req, res } = mockReqRes({
        method: 'POST',
        query: { action: 'login' },
        body: { email: 'ok@example.com', password: 'hunter22' },
      })
      await handler(req, res)
      expect(res.statusCode).toBe(200)
    }
  })

  it('blocks registration after 5 attempts from the same source within the window', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await signUp({ username: `spam${i}`, email: `spam${i}@example.com`, password: 'hunter22' })
      expect(res.statusCode).toBe(201)
    }
    const res = await call('register', { username: 'spam6', email: 'spam6@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(429)
  })

  it('does not count requests that fail body validation toward the register limit', async () => {
    for (let i = 0; i < 10; i++) {
      const { req, res } = mockReqRes({
        method: 'POST',
        query: { action: 'register' },
        body: { email: 'bad@example.com', password: '123' }, // missing username, weak password
      })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    }

    // None of the malformed attempts above should have counted — this
    // should still succeed.
    const res = await signUp({ username: 'finally', email: 'finally@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(201)
  })
})

describe('Sessions', () => {
  const me = token => {
    const { req, res } = mockReqRes({ method: 'GET', query: { action: 'me' }, headers: { authorization: `Bearer ${token}` } })
    return handler(req, res).then(() => res)
  }

  it('renews a token that is more than a day old', async () => {
    const user = await User.create({ username: 'old', email: 'old@example.com', password: 'hunter22' })
    const twoDaysAgo = Math.floor(Date.now() / 1000) - 2 * 86400
    const token = jwt.sign({ id: user._id, tv: 0, iat: twoDaysAgo }, process.env.JWT_SECRET, { expiresIn: '30d' })
    const res = await me(token)
    expect(res.statusCode).toBe(200)
    expect(typeof res._json.token).toBe('string')
    expect((await me(res._json.token)).statusCode).toBe(200)
  })

  it('does not renew a fresh token', async () => {
    const user = await User.create({ username: 'fresh', email: 'fresh@example.com', password: 'hunter22' })
    const token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET, { expiresIn: '30d' })
    expect((await me(token))._json.token).toBeUndefined()
  })

  it('sign out everywhere invalidates existing tokens', async () => {
    const user = await User.create({ username: 'many', email: 'many@example.com', password: 'hunter22' })
    const token = jwt.sign({ id: user._id, tv: 0 }, process.env.JWT_SECRET, { expiresIn: '30d' })
    const { req, res } = mockReqRes({ method: 'POST', query: { action: 'logout-all' }, headers: { authorization: `Bearer ${token}` } })
    await handler(req, res)
    expect(res.statusCode).toBe(200)
    expect((await me(token)).statusCode).toBe(401)
  })

  it('one account failing to log in does not lock out another on the same network', async () => {
    await User.create({ username: 'victim', email: 'victim@example.com', password: 'hunter22' })
    await User.create({ username: 'other', email: 'other@example.com', password: 'hunter22' })
    for (let i = 0; i < 6; i++) {
      const { req, res } = mockReqRes({ method: 'POST', query: { action: 'login' }, body: { email: 'victim@example.com', password: 'wrongpass' } })
      await handler(req, res)
    }
    const { req, res } = mockReqRes({ method: 'POST', query: { action: 'login' }, body: { email: 'other@example.com', password: 'hunter22' } })
    await handler(req, res)
    expect(res.statusCode).toBe(200)
  })

  it('trying a taken username does not count toward the sign-up limit', async () => {
    await User.create({ username: 'taken', email: 'taken@example.com', password: 'hunter22' })
    for (let i = 0; i < 8; i++) {
      const { req, res } = mockReqRes({ method: 'POST', query: { action: 'register' }, body: { username: 'taken', email: `t${i}@example.com`, password: 'hunter22' } })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    }
    const res = await signUp({ username: 'freeName', email: 'free@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(201)
  })
})

describe('Usernames and messages', () => {
  const register = body => {
    const { req, res } = mockReqRes({ method: 'POST', query: { action: 'register' }, body })
    return handler(req, res).then(() => res)
  }

  it('rejects emoji in a username with a clear message', async () => {
    const res = await register({ username: 'thor⚡', email: 'thor@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(400)
    expect(res._json.message).toMatch(/letters, numbers/)
  })

  it('accepts non-English letters and spaces', async () => {
    const res = await signUp({ username: 'Ásgeir Óðinn', email: 'asgeir@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(201)
  })

  it('names fields in plain words', async () => {
    const res = await register({ username: 'x', email: 'not-an-email', password: 'hunter22' })
    expect(res.statusCode).toBe(400)
    expect(res._json.message).not.toMatch(/^email:/)
  })
})

describe('Email codes', () => {
  const details = { username: 'runa', email: 'runa@example.com', password: 'hunter22' }

  it('a wrong code says how many tries are left, and 5 wrong codes void it', async () => {
    await call('register', details)
    const right = lastCode('runa@example.com', 'signup')
    const wrong = right === '000000' ? '111111' : '000000'
    const first = await call('verify-email', { email: details.email, code: wrong })
    expect(first.statusCode).toBe(400)
    expect(first._json.message).toMatch(/4 tries left/)
    for (let i = 0; i < 4; i++) await call('verify-email', { email: details.email, code: wrong })
    const late = await call('verify-email', { email: details.email, code: right })
    expect(late.statusCode).toBe(400)
    expect(late._json.expired).toBe(true)
    expect(await User.countDocuments()).toBe(0)
  })

  it('codes guessed at the same moment each use up a try', async () => {
    await call('register', details)
    const wrong = lastCode(details.email, 'signup') === '000000' ? '111111' : '000000'
    const all = await Promise.all(Array.from({ length: 12 }, () => call('verify-email', { email: details.email, code: wrong })))
    expect(all.filter(r => /left/.test(r._json.message)).length).toBeLessThanOrEqual(5)
    expect(all.every(r => r.statusCode === 400)).toBe(true)
  })

  it('an expired code is refused', async () => {
    await call('register', details)
    await EmailCode.updateOne({ email: details.email }, { expiresAt: new Date(Date.now() - 1000) })
    const res = await call('verify-email', { email: details.email, code: lastCode(details.email, 'signup') })
    expect(res.statusCode).toBe(400)
    expect(res._json.expired).toBe(true)
  })

  it('a code works only once', async () => {
    await call('register', details)
    const code = lastCode(details.email, 'signup')
    expect((await call('verify-email', { email: details.email, code })).statusCode).toBe(201)
    expect((await call('verify-email', { email: details.email, code })).statusCode).toBe(400)
  })

  it('codes are not stored in plain text', async () => {
    await call('register', details)
    const doc = await EmailCode.findOne({ email: details.email })
    expect(doc.codeHash).not.toContain(lastCode(details.email, 'signup'))
    expect(doc.payload.passwordHash).not.toBe('hunter22')
  })

  it('asking again within a minute is refused, and a resend replaces the code', async () => {
    await call('register', details)
    const first = lastCode(details.email, 'signup')
    const tooSoon = await call('resend-code', { email: details.email, purpose: 'signup' })
    expect(tooSoon.statusCode).toBe(429)
    expect(tooSoon._json.retryAfter).toBeGreaterThan(0)

    await EmailCode.updateOne({ email: details.email }, { lastSentAt: new Date(Date.now() - 61_000) })
    expect((await call('resend-code', { email: details.email, purpose: 'signup' })).statusCode).toBe(200)
    const second = lastCode(details.email, 'signup')
    if (second !== first) {
      expect((await call('verify-email', { email: details.email, code: first })).statusCode).toBe(400)
    }
    expect((await call('verify-email', { email: details.email, code: second })).statusCode).toBe(201)
  })

  it('a resend that could not be sent leaves the earlier code working', async () => {
    await call('register', details)
    const first = lastCode(details.email, 'signup')
    await EmailCode.updateOne({ email: details.email }, { lastSentAt: new Date(Date.now() - 61_000) })
    mailbox.down = true
    const failed = await call('resend-code', { email: details.email, purpose: 'signup' })
    mailbox.down = false
    expect(failed.statusCode).toBeGreaterThanOrEqual(500)
    expect((await call('verify-email', { email: details.email, code: first })).statusCode).toBe(201)
  })

  it('someone else registering the same email cannot finish the first sign-up', async () => {
    await call('register', details)
    const victimToken = signupTokens.get(details.email)
    await EmailCode.updateOne({ email: details.email }, { lastSentAt: new Date(Date.now() - 61_000) })
    // The attacker starts again with the victim's email and their own password
    await call('register', { username: 'intruder', email: details.email, password: 'attacker1' })
    const attackerToken = signupTokens.get(details.email)
    expect(attackerToken).not.toBe(victimToken)
    // The victim enters the newest code from their inbox: refused, not an account with the attacker's password
    const res = await call('verify-email', { email: details.email, code: lastCode(details.email, 'signup'), token: victimToken })
    expect(res.statusCode).toBe(400)
    expect(res._json.restart).toBe(true)
    expect(await User.countDocuments()).toBe(0)
    // Without the token there is no way in at all
    const none = await call('verify-email', { email: details.email, code: lastCode(details.email, 'signup'), token: 'x'.repeat(32) })
    expect(none.statusCode).toBe(400)
    expect(await User.countDocuments()).toBe(0)
  })

  it('a failed send says so plainly and does not block a retry', async () => {
    const res = await call('register', { username: 'bo', email: 'bounce@example.com', password: 'hunter22' })
    expect(res.statusCode).toBe(503)
    expect(res._json.message).toMatch(/couldn’t send the email/)
    expect(await EmailCode.countDocuments({ email: 'bounce@example.com' })).toBe(0)
  })

  it('a duplicate email is refused before any code is sent', async () => {
    await User.create({ username: 'first', email: 'runa@example.com', password: 'hunter22' })
    const res = await call('register', details)
    expect(res.statusCode).toBe(400)
    expect(mailbox.length).toBe(0)
  })
})

describe('Password reset', () => {
  beforeEach(async () => {
    await User.create({ username: 'eir', email: 'eir@example.com', password: 'hunter22' })
  })

  it('answers the same for an unknown email and sends nothing', async () => {
    const res = await call('forgot-password', { email: 'ghost@example.com' })
    expect(res.statusCode).toBe(200)
    expect(mailbox.length).toBe(0)
  })

  it('the code sets a new password, signs in, and ends other sessions', async () => {
    const before = (await call('login', { email: 'eir@example.com', password: 'hunter22' }))._json.token
    expect((await call('forgot-password', { email: 'eir@example.com' })).statusCode).toBe(200)
    const code = lastCode('eir@example.com', 'reset')
    expect(code).toMatch(/^\d{6}$/)

    const res = await call('reset-password', { email: 'eir@example.com', code, password: 'newpass99' })
    expect(res.statusCode).toBe(200)
    expect(res._json.token).toBeTruthy()

    expect((await call('login', { email: 'eir@example.com', password: 'hunter22' })).statusCode).toBe(401)
    expect((await call('login', { email: 'eir@example.com', password: 'newpass99' })).statusCode).toBe(200)
    const { req, res: me } = mockReqRes({ method: 'GET', query: { action: 'me' }, headers: { authorization: `Bearer ${before}` } })
    await handler(req, me)
    expect(me.statusCode).toBe(401)
  })

  it('a wrong reset code changes nothing', async () => {
    await call('forgot-password', { email: 'eir@example.com' })
    const code = lastCode('eir@example.com', 'reset')
    const res = await call('reset-password', { email: 'eir@example.com', code: code === '000000' ? '111111' : '000000', password: 'newpass99' })
    expect(res.statusCode).toBe(400)
    expect((await call('login', { email: 'eir@example.com', password: 'hunter22' })).statusCode).toBe(200)
  })
})

describe('Google sign-in', () => {
  beforeEach(() => {
    process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com'
    googleTokens.clear()
  })
  const token = (claims) => {
    const t = `google-token-${googleTokens.size}-${'x'.repeat(20)}`
    googleTokens.set(t, { sub: 'g-' + claims.email, email_verified: true, ...claims })
    return t
  }

  it('creates a verified account on first sign-in', async () => {
    const res = await call('google', { credential: token({ email: 'Freya@Example.com', name: 'Freya Vanir', picture: 'https://lh3.googleusercontent.com/a/x' }) })
    expect(res.statusCode).toBe(200)
    expect(res._json.token).toBeTruthy()
    expect(res._json.user.username).toBe('Freya Vanir')
    const stored = await User.findOne({ email: 'freya@example.com' })
    expect(stored.emailVerified).toBe(true)
    expect(stored.googleId).toBe('g-Freya@Example.com')
    expect(stored.profileImage).toMatch(/^https:/)
  })

  it('signs the same person in again rather than making a second account', async () => {
    await call('google', { credential: token({ email: 'odin@example.com', name: 'Odin' }) })
    const again = await call('google', { credential: token({ email: 'odin@example.com', name: 'Odin' }) })
    expect(again.statusCode).toBe(200)
    expect(await User.countDocuments()).toBe(1)
  })

  it('links to an existing verified account with the same email', async () => {
    await User.create({ username: 'thor', email: 'thor@example.com', password: 'hunter22', emailVerified: true })
    const res = await call('google', { credential: token({ email: 'thor@example.com', name: 'Thor' }) })
    expect(res._json.user.username).toBe('thor')
    expect(await User.countDocuments()).toBe(1)
    expect((await call('login', { email: 'thor@example.com', password: 'hunter22' })).statusCode).toBe(200)
  })

  it('linking an unverified account drops the password someone else may have set', async () => {
    await User.create({ username: 'squatter', email: 'sif@example.com', password: 'hunter22' })
    const res = await call('google', { credential: token({ email: 'sif@example.com', name: 'Sif' }) })
    expect(res.statusCode).toBe(200)
    expect(await User.countDocuments()).toBe(1)
    expect((await call('login', { email: 'sif@example.com', password: 'hunter22' })).statusCode).toBe(401)
  })

  it('picks a free username when the Google name is taken', async () => {
    await User.create({ username: 'Loki', email: 'loki1@example.com', password: 'hunter22' })
    const res = await call('google', { credential: token({ email: 'loki2@example.com', name: 'Loki' }) })
    expect(res.statusCode).toBe(200)
    expect(res._json.user.username).not.toBe('Loki')
    expect(res._json.user.username).toMatch(/^Loki\d+$/)
  })

  it('refuses a forged token or an unverified Google email', async () => {
    expect((await call('google', { credential: 'forged-token-xxxxxxxxxxxxxxxx' })).statusCode).toBe(401)
    expect((await call('google', { credential: token({ email: 'baldr@example.com', email_verified: false }) })).statusCode).toBe(401)
    expect(await User.countDocuments()).toBe(0)
  })

  it('a Google-only account cannot be entered with a password', async () => {
    await call('google', { credential: token({ email: 'sif@example.com', name: 'Sif' }) })
    expect((await call('login', { email: 'sif@example.com', password: 'anything1' })).statusCode).toBe(401)
  })

  it('says so when Google sign-in is not configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID
    expect((await call('google', { credential: token({ email: 'a@example.com' }) })).statusCode).toBe(503)
  })
})
