import { connectDB } from '../_lib/mongodb.js'
import User from '../_lib/models/User.js'
import jwt from 'jsonwebtoken'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { registerSchema, loginSchema } from '../_lib/schemas/auth.js'
import { rateLimitKey, countRecentAttempts, recordAttempt, removeAttempts, clearAttempts } from '../_lib/rateLimit.js'
import bcrypt from 'bcryptjs'
import { withSentry } from '../_lib/sentry.js'
import { requireAuth } from '../_lib/auth.js'
import * as Sentry from '@sentry/node'

// Usernames are matched case-insensitively with a regex, so any regex
// metacharacters in user input must be escaped first.
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: '30d' })

// /me hands back a fresh 30-day token once the current one is a day old, so
// someone who uses the app regularly is never logged out by expiry.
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

// Register: capped on accounts actually created per network per hour —
// this targets scripted account-creation spam. Trying a username that's
// taken doesn't count, so a person hunting for a free name isn't locked out.
const REGISTER_WINDOW_MS = 60 * 60 * 1000 // 1 hour
const REGISTER_MAX_ATTEMPTS = 5

async function handler(req, res) {
  try {
    await connectDB()
    const { action } = req.query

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
      const ok = user
        ? await user.comparePassword(password)
        : (await bcrypt.compare(password, await getDummyHash()), false)
      if (!ok) {
        return res.status(401).json({ message: 'Invalid email or password' })
      }
      // Signed in: this attempt doesn't count, and the account's earlier
      // failures are forgiven.
      await Promise.all([removeAttempts([ids[0]]), clearAttempts(acctKey), clearAttempts(anywhereKey)])
      const token = signToken(user)
      return res.json({
        token,
        user: { id: user._id, username: user.username, email: user.email, profileImage: user.profileImage }
      })
    }

    // POST /api/auth/register
    if (action === 'register' && req.method === 'POST') {
      const { username, email, password, profileImage } = validateBody(registerSchema, req.body)

      const key = rateLimitKey(req, 'register')
      const recentAttempts = await countRecentAttempts(key, REGISTER_WINDOW_MS)
      if (recentAttempts >= REGISTER_MAX_ATTEMPTS) {
        return res.status(429).json({ message: 'Too many accounts created from this network. Please try again later.' })
      }

      // A taken username is public anyway, so say so plainly (and don't
      // count it). A taken email is not said outright, and does count toward
      // the limit, so sign-up can't be used to probe which emails have accounts.
      const nameTaken = await User.exists({ username: { $regex: `^${escapeRegex(username.trim())}$`, $options: 'i' } })
      if (nameTaken)
        return res.status(400).json({ message: 'That username is taken — try another' })
      const emailTaken = await User.exists({ email: email.toLowerCase() })
      if (emailTaken) {
        await recordAttempt(key, REGISTER_WINDOW_MS)
        return res.status(400).json({ message: 'We couldn’t create an account with that email. If it’s yours, sign in instead.' })
      }

      let user
      try {
        user = await User.create({
          username: username.trim(),
          email: email.toLowerCase(),
          password,
          profileImage
        })
      } catch (err) {
        // Two sign-ups with the same name or email at the same moment: the
        // checks above both pass and the database's unique index stops one.
        if (err?.code === 11000) {
          const field = Object.keys(err.keyPattern || err.keyValue || {})[0]
          return res.status(400).json({ message: field === 'username'
            ? 'That username is taken — try another'
            : 'We couldn’t create an account with that email. If it’s yours, sign in instead.' })
        }
        throw err
      }
      await recordAttempt(key, REGISTER_WINDOW_MS)
      const token = signToken(user)
      return res.status(201).json({
        token,
        user: { id: user._id, username: user.username, email: user.email, profileImage: user.profileImage }
      })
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
    console.error('Auth handler error:', err)
    Sentry.captureException(err)
    // The function can be frozen as soon as the response is sent, so send
    // the error report first.
    await Sentry.flush(2000).catch(() => {})
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export default withSentry(handler)