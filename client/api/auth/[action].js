import crypto from 'node:crypto'
import { connectDB } from '../_lib/mongodb.js'
import User from '../_lib/models/User.js'
import EmailCode from '../_lib/models/EmailCode.js'
import jwt from 'jsonwebtoken'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { validateBody, ValidationError } from '../_lib/validate.js'
import {
  registerSchema, loginSchema, verifyEmailSchema, resendSchema, forgotSchema, resetSchema, googleSchema,
} from '../_lib/schemas/auth.js'
import { rateLimitKey, countRecentAttempts, recordAttempt, removeAttempts, clearAttempts } from '../_lib/rateLimit.js'
import { EmailNotConfigured, EmailSendFailed } from '../_lib/email.js'
import { HttpError, issueCode, consumeCode, CODE_TTL_MIN, SEND_WINDOW_MS, SEND_MAX_PER_NETWORK } from '../_lib/codes.js'
import bcrypt from 'bcryptjs'
import { withSentry } from '../_lib/sentry.js'
import { requireAuth } from '../_lib/auth.js'
import * as Sentry from '@sentry/node'

// Usernames are matched case-insensitively with a regex, so any regex
// metacharacters in user input must be escaped first.
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: '365d' })

const publicUser = (user) =>
  ({ id: user._id, username: user.username, email: user.email, profileImage: user.profileImage })

// A login lasts a year, and /me hands back a fresh year-long token once the
// current one is a day old: anyone who opens the app at least once a year
// stays signed in until they sign out (or sign out everywhere).
const RENEW_AFTER_S = 24 * 60 * 60

// Login: capped on FAILED attempts only — this targets credential
// brute-forcing, not normal traffic. Failures are counted:
// - per account from one network (5): a stranger can't lock you out just by
//   knowing your email, because their failures don't count against your network;
// - per account from anywhere (30): a looser cap on spread-out guessing;
// - per network (20): one person mistyping on shared Wi-Fi can't lock
//   everyone else on it out.
// A successful sign-in clears that account's failures.
const LOGIN_WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const LOGIN_MAX_PER_ACCOUNT = 5
const LOGIN_MAX_PER_ACCOUNT_ANYWHERE = 30
const LOGIN_MAX_PER_NETWORK = 20

// Compared against when no account has the email, so a wrong email takes as
// long as a wrong password and timing can't reveal which emails exist.
let dummyHash
const getDummyHash = () => (dummyHash ??= bcrypt.hash('not-a-real-password', 12))

// Accounts actually created per network per hour (scripted sign-up spam).
const REGISTER_WINDOW_MS = 60 * 60 * 1000
const REGISTER_MAX_ATTEMPTS = 5

const usernameTaken = (name) =>
  User.exists({ username: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' } })

// ── Google ────────────────────────────────────────────────────────────────
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex')
// Does this browser's sign-up token match the pending sign-up?
const ownsSignup = (pending, token) => {
  const stored = pending?.payload?.secretHash
  if (!stored || !token) return false
  const a = Buffer.from(sha256(token)), b = Buffer.from(stored)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

// A username from a Google profile that fits the username rules and is free.
async function freeUsername(name, email) {
  const base = (String(name || '').normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu, '').trim()
    || email.split('@')[0].replace(/[^\p{L}\p{N}._-]/gu, '')
    || 'Wanderer')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .slice(0, 24) || 'Wanderer'
  if (!(await usernameTaken(base))) return base
  for (let i = 0; i < 20; i++) {
    const candidate = `${base}${crypto.randomInt(10, 10_000)}`
    if (!(await usernameTaken(candidate))) return candidate
  }
  return `Wanderer${crypto.randomInt(100_000, 1_000_000)}`
}

async function handler(req, res) {
  try {
    const { action } = req.query
    if (action === 'config' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'public, max-age=300')
      return res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null })
    }
    await connectDB()

    // POST /api/auth/login
    if (action === 'login' && req.method === 'POST') {
      const { email, password } = validateBody(loginSchema, req.body)

      const netKey = rateLimitKey(req, 'login')
      const acctKey = `login-account:${email.toLowerCase()}:${netKey}`
      const anywhereKey = `login-account-any:${email.toLowerCase()}`

      // Record this attempt BEFORE checking, then count: requests fired at
      // the same moment each see the others, so they can't all slip under
      // the limit. Attempts that end up succeeding (or blocked) are removed.
      const ids = await Promise.all([netKey, acctKey, anywhereKey].map(k => recordAttempt(k, LOGIN_WINDOW_MS)))
      const [netCount, acctCount, anywhereCount] = await Promise.all(
        [netKey, acctKey, anywhereKey].map(k => countRecentAttempts(k, LOGIN_WINDOW_MS)))
      if (netCount > LOGIN_MAX_PER_NETWORK || acctCount > LOGIN_MAX_PER_ACCOUNT || anywhereCount > LOGIN_MAX_PER_ACCOUNT_ANYWHERE) {
        await removeAttempts(ids) // being blocked doesn't extend the block
        return res.status(429).json({ message: 'Too many failed login attempts. Please try again in 15 minutes.' })
      }

      const user = await User.findOne({ email: email.toLowerCase() })
      const ok = user?.password
        ? await user.comparePassword(password)
        : (await bcrypt.compare(password, await getDummyHash()), false)
      if (!ok) {
        return res.status(401).json({ message: 'Invalid email or password' })
      }
      // Signed in: this attempt doesn't count, and the account's earlier
      // failures are forgiven.
      await Promise.all([removeAttempts([ids[0]]), clearAttempts(acctKey), clearAttempts(anywhereKey)])
      return res.json({ token: signToken(user), user: publicUser(user) })
    }

    // POST /api/auth/register — step 1 of sign-up: checks the details and
    // emails a code. The account is only created once the code is entered.
    if (action === 'register' && req.method === 'POST') {
      const { username, email: rawEmail, password, profileImage } = validateBody(registerSchema, req.body)
      const email = rawEmail.toLowerCase()

      const key = rateLimitKey(req, 'register')
      if (await countRecentAttempts(key, REGISTER_WINDOW_MS) >= REGISTER_MAX_ATTEMPTS) {
        return res.status(429).json({ message: 'Too many accounts created from this network. Please try again later.' })
      }
      // A taken username is public anyway, so say so plainly. A taken email
      // is not said outright, so sign-up can't be used to probe for accounts.
      if (await usernameTaken(username))
        return res.status(400).json({ message: 'That username is taken — try another' })
      if (await User.exists({ email }))
        return res.status(400).json({ message: 'We couldn’t create an account with that email. If it’s yours, sign in instead.' })

      const passwordHash = await bcrypt.hash(password, 12)
      // Only the browser holding this secret can finish (or resend) the
      // sign-up: someone else registering the same email later replaces the
      // pending one but can't complete the original with their password.
      const signupToken = crypto.randomBytes(24).toString('base64url')
      await issueCode(req, email, 'signup', { username: username.trim(), passwordHash, profileImage, secretHash: sha256(signupToken) })
      return res.json({ status: 'code_sent', email, expiresInMinutes: CODE_TTL_MIN, signupToken })
    }

    // POST /api/auth/verify-email — step 2 of sign-up: the code creates the account.
    if (action === 'verify-email' && req.method === 'POST') {
      const { email: rawEmail, code, token } = validateBody(verifyEmailSchema, req.body)
      const email = rawEmail.toLowerCase()
      if (!ownsSignup(await EmailCode.findOne({ email, purpose: 'signup' }), token))
        return res.status(400).json({ message: 'This sign-up was restarted. Please start again.', restart: true })
      const pending = await consumeCode(req, email, 'signup', code)
      const { username, passwordHash, profileImage } = pending.payload || {}
      if (!username || !passwordHash)
        return res.status(400).json({ message: 'That sign-up has expired. Please start again.', expired: true })

      // Someone may have taken the name or email in the meantime.
      if (await usernameTaken(username))
        return res.status(400).json({ message: 'That username was taken meanwhile — please start again with another.', restart: true })
      if (await User.exists({ email }))
        return res.status(400).json({ message: 'An account with that email already exists. Sign in instead.', restart: true })

      const user = new User({ username, email, password: passwordHash, profileImage: profileImage || '', emailVerified: true })
      user.$locals.passwordHashed = true
      try {
        await user.save()
      } catch (err) {
        if (err?.code === 11000)
          return res.status(400).json({ message: 'That username or email was just taken — please start again.', restart: true })
        throw err
      }
      await recordAttempt(rateLimitKey(req, 'register'), REGISTER_WINDOW_MS)
      return res.status(201).json({ token: signToken(user), user: publicUser(user) })
    }

    // POST /api/auth/resend-code — a fresh code for a sign-up or reset in progress.
    if (action === 'resend-code' && req.method === 'POST') {
      const { email: rawEmail, purpose, token } = validateBody(resendSchema, req.body)
      const email = rawEmail.toLowerCase()
      if (purpose === 'signup') {
        const pending = await EmailCode.findOne({ email, purpose: 'signup' })
        if (!pending?.payload?.username || !ownsSignup(pending, token))
          return res.status(400).json({ message: 'That sign-up has expired. Please start again.', restart: true })
        await issueCode(req, email, 'signup', pending.payload.toObject ? pending.payload.toObject() : pending.payload)
      } else if (await User.exists({ email })) {
        try {
          await issueCode(req, email, 'reset')
        } catch (err) {
          // Like forgot-password: a cooldown must not reveal that the account exists.
          if (!(err instanceof HttpError && err.status === 429)) throw err
        }
      }
      return res.json({ status: 'code_sent' })
    }

    // POST /api/auth/forgot-password — emails a reset code. The reply is the
    // same whether or not the email has an account.
    if (action === 'forgot-password' && req.method === 'POST') {
      const { email: rawEmail } = validateBody(forgotSchema, req.body)
      const email = rawEmail.toLowerCase()
      const netKey = rateLimitKey(req, 'forgot')
      if (await countRecentAttempts(netKey, SEND_WINDOW_MS) >= SEND_MAX_PER_NETWORK)
        return res.status(429).json({ message: 'Too many requests. Please try again in an hour.' })
      await recordAttempt(netKey, SEND_WINDOW_MS)
      if (await User.exists({ email })) {
        try {
          await issueCode(req, email, 'reset')
        } catch (err) {
          // A cooldown on a real account must look like success too.
          if (!(err instanceof HttpError && err.status === 429)) throw err
        }
      }
      return res.json({ status: 'code_sent', expiresInMinutes: CODE_TTL_MIN })
    }

    // POST /api/auth/reset-password — the code sets a new password and signs
    // in; every other session is signed out.
    if (action === 'reset-password' && req.method === 'POST') {
      const { email: rawEmail, code, password } = validateBody(resetSchema, req.body)
      const email = rawEmail.toLowerCase()
      await consumeCode(req, email, 'reset', code)
      const user = await User.findOne({ email })
      if (!user) return res.status(400).json({ message: 'That code has expired. Ask for a new one.', expired: true })
      user.password = password
      user.emailVerified = true
      user.tokenVersion = (user.tokenVersion ?? 0) + 1
      await user.save()
      await clearAttempts(`login-account-any:${email}`)
      return res.json({ token: signToken(user), user: publicUser(user) })
    }

    // POST /api/auth/google — signs in (or up) with a Google ID token.
    if (action === 'google' && req.method === 'POST') {
      const clientId = process.env.GOOGLE_CLIENT_ID
      if (!clientId) return res.status(503).json({ message: 'Google sign-in isn’t set up yet.' })
      const { credential } = validateBody(googleSchema, req.body)

      const netKey = rateLimitKey(req, 'google')
      await recordAttempt(netKey, LOGIN_WINDOW_MS)
      if (await countRecentAttempts(netKey, LOGIN_WINDOW_MS) > 30)
        return res.status(429).json({ message: 'Too many attempts. Please try again in 15 minutes.' })

      let claims
      try {
        ;({ payload: claims } = await jwtVerify(credential, googleKeys, {
          issuer: ['https://accounts.google.com', 'accounts.google.com'],
          audience: clientId,
        }))
      } catch {
        return res.status(401).json({ message: 'Google sign-in failed. Please try again.' })
      }
      const email = String(claims.email || '').toLowerCase()
      if (!claims.sub || !email || claims.email_verified !== true)
        return res.status(401).json({ message: 'Your Google account’s email isn’t verified.' })

      let user = await User.findOne({ googleId: claims.sub })
      if (!user) {
        user = await User.findOne({ email })
        if (user) {
          // Same email as an existing account: Google has verified it, so
          // the two are linked. An account whose email was never confirmed
          // may have been made by someone else with this address, so its
          // password and sessions are dropped first.
          if (!user.emailVerified) {
            user.password = undefined
            user.tokenVersion = (user.tokenVersion ?? 0) + 1
          }
          user.googleId = claims.sub
          user.emailVerified = true
          if (!user.profileImage && /^https:\/\//.test(claims.picture || '')) user.profileImage = claims.picture
          await user.save()
        } else {
          const key = rateLimitKey(req, 'register')
          if (await countRecentAttempts(key, REGISTER_WINDOW_MS) >= REGISTER_MAX_ATTEMPTS)
            return res.status(429).json({ message: 'Too many accounts created from this network. Please try again later.' })
          try {
            user = await User.create({
              username: await freeUsername(claims.name, email),
              email,
              googleId: claims.sub,
              emailVerified: true,
              profileImage: /^https:\/\//.test(claims.picture || '') ? String(claims.picture).slice(0, 2048) : '',
            })
          } catch (err) {
            if (err?.code !== 11000) throw err
            // Created at the same moment by another tab: use that one.
            user = await User.findOne({ googleId: claims.sub })
            if (!user) throw err
          }
          await recordAttempt(key, REGISTER_WINDOW_MS)
        }
      }
      return res.json({ token: signToken(user), user: publicUser(user) })
    }

    // GET /api/auth/me
    if (action === 'me' && req.method === 'GET') {
      const { user, issuedAt, error, status } = await requireAuth(req)
      if (error) return res.status(status).json({ message: error })
      const renewed = Date.now() / 1000 - issuedAt > RENEW_AFTER_S ? signToken(user) : undefined
      return res.json({
        id: user._id, username: user.username,
        email: user.email, profileImage: user.profileImage,
        ...(renewed && { token: renewed }),
      })
    }

    // POST /api/auth/logout-all — ends every session on every device.
    if (action === 'logout-all' && req.method === 'POST') {
      const { user, error, status } = await requireAuth(req)
      if (error) return res.status(status).json({ message: error })
      await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } })
      return res.json({ message: 'Signed out everywhere' })
    }

    return res.status(405).json({ message: 'Method not allowed' })
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ message: err.message })
    }
    if (err instanceof HttpError) {
      return res.status(err.status).json({ message: err.message, ...err.extra })
    }
    if (err instanceof EmailNotConfigured) {
      return res.status(503).json({ message: 'Email codes aren’t set up yet. Please try again later.' })
    }
    if (err instanceof EmailSendFailed) {
      // Logged (with the email service's reason) so it shows in Vercel's logs.
      console.error('Email send failed:', err.message)
      Sentry.captureException(err)
      await Sentry.flush(2000).catch(() => {})
      return res.status(503).json({ message: 'We couldn’t send the email just now. Please try again in a few minutes.' })
    }
    console.error('Auth handler error:', err)
    Sentry.captureException(err)
    // The function can be frozen as soon as the response is sent, so send
    // the error report first.
    await Sentry.flush(2000).catch(() => {})
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export default withSentry(handler)
