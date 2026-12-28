// One-time emailed codes: issuing (with sending limits) and checking.
import crypto from 'node:crypto'
import EmailCode from './models/EmailCode.js'
import { rateLimitKey, countRecentAttempts, recordAttempt, countIn, removeAttempts } from './rateLimit.js'
import { sendCodeEmail } from './email.js'

// Emailed codes
export const CODE_TTL_MIN = 10
const CODE_MAX_TRIES = 5                 // wrong guesses before a code is void
const RESEND_COOLDOWN_MS = 60 * 1000     // between emails to one address
export const SEND_WINDOW_MS = 60 * 60 * 1000
const SEND_MAX_PER_EMAIL = 5             // emails to one address per hour
export const SEND_MAX_PER_NETWORK = 15          // emails from one network per hour
const VERIFY_WINDOW_MS = 15 * 60 * 1000
const VERIFY_MAX_PER_NETWORK = 30        // code checks from one network per 15 min

const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
// Keyed hash: a leaked database copy doesn't give the codes away.
const hashCode = (email, purpose, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${purpose}:${email}:${code}`).digest('hex')
const sameHash = (a, b) =>
  a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

export class HttpError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra }
}

// Emails a new code (replacing any earlier one) after the sending limits.
// `payload` carries a pending sign-up's details.
export async function issueCode(req, email, purpose, payload) {
  const existing = await EmailCode.findOne({ email, purpose })
  if (existing && Date.now() - existing.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - existing.lastSentAt.getTime())) / 1000)
    throw new HttpError(429, `Please wait ${wait} seconds before asking for another code.`, { retryAfter: wait })
  }
  const netKey = rateLimitKey(req, 'code-send')
  const mailKey = `code-send-email:${email}`
  const byMail = await countIn(mailKey, SEND_WINDOW_MS, SEND_MAX_PER_EMAIL)
  const byNet = byMail && await countIn(netKey, SEND_WINDOW_MS, SEND_MAX_PER_NETWORK)
  if (byMail && !byNet) await removeAttempts([byMail])
  if (!byNet)
    throw new HttpError(429, 'Too many codes requested. Please try again in an hour.')

  const code = newCode()
  const now = new Date()
  await EmailCode.findOneAndUpdate(
    { email, purpose },
    {
      email, purpose,
      codeHash: hashCode(email, purpose, code),
      attempts: 0,
      lastSentAt: now,
      expiresAt: new Date(now.getTime() + CODE_TTL_MIN * 60 * 1000),
      ...(payload ? { payload } : {}),
    },
    { upsert: true, setDefaultsOnInsert: true },
  )
  try {
    await sendCodeEmail(email, code, purpose, CODE_TTL_MIN)
  } catch (err) {
    // Not sent, so it doesn't count towards the limits
    await removeAttempts([byMail, byNet])
    // Forget this code so the cooldown doesn't block a retry. An
    // earlier one, and the sign-up it belongs to, stay as they were.
    if (existing) {
      const { codeHash, attempts, expiresAt } = existing
      await EmailCode.updateOne({ email, purpose }, { codeHash, attempts, expiresAt, lastSentAt: new Date(0), ...(existing.payload ? { payload: existing.payload } : {}) })
    } else await EmailCode.deleteOne({ email, purpose })
    throw err
  }
}

// Checks a code; on success the code is used up and its record returned.
export async function consumeCode(req, email, purpose, code) {
  const netKey = rateLimitKey(req, 'code-verify')
  await recordAttempt(netKey, VERIFY_WINDOW_MS)
  if (await countRecentAttempts(netKey, VERIFY_WINDOW_MS) > VERIFY_MAX_PER_NETWORK)
    throw new HttpError(429, 'Too many attempts. Please try again in 15 minutes.')

  const doc = await EmailCode.findOne({ email, purpose })
  if (!doc || doc.expiresAt.getTime() < Date.now())
    throw new HttpError(400, 'That code has expired. Ask for a new one.', { expired: true })
  // Each try is counted in the database before the code is compared, so
  // guesses sent at the same moment can't share one try
  const counted = await EmailCode.findOneAndUpdate(
    { _id: doc._id, attempts: { $lt: CODE_MAX_TRIES } }, { $inc: { attempts: 1 } }, { returnDocument: 'after' })
  if (!counted) {
    await doc.deleteOne()
    throw new HttpError(400, 'Too many wrong codes. Ask for a new one.', { expired: true })
  }
  if (!sameHash(doc.codeHash, hashCode(email, purpose, code))) {
    const left = CODE_MAX_TRIES - counted.attempts
    throw new HttpError(400, left > 0
      ? `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.`
      : 'Too many wrong codes. Ask for a new one.', left > 0 ? {} : { expired: true })
  }
  await doc.deleteOne()
  return doc
}

