// The fifth door: a word of its own, kept beside the account's password. The
// right word gives out a key that proves it for the hours after; the app only
// ever holds that key in memory, so closing it closes the door.
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from './models/User.js'
import RateLimitAttempt from './models/RateLimitAttempt.js'
import { HttpError, issueCode, consumeCode, CODE_TTL_MIN } from './codes.js'
import { recordAttempt, countRecentAttempts, removeAttempts, clearAttempts } from './rateLimit.js'

const TRIES = 5
const COLD_MS = 15 * 60 * 1000
const KEY_LASTS = '12h'

// bcrypt only uses the first 72 bytes
const newWord = z.string().min(6, 'At least 6 characters').refine(w => Buffer.byteLength(w) <= 72, 'That is too long')
export const speakSchema = z.object({ word: z.string().min(1).max(72) })
export const chooseSchema = z.object({ word: newWord })
export const resetGateSchema = z.object({ word: newWord, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email') })

// Signed apart from logins: neither can stand in for the other
const secret = () => `${process.env.JWT_SECRET}:gate`
const keyFor = (id, version) => jwt.sign({ id: String(id), v: version ?? 0 }, secret(), { expiresIn: KEY_LASTS })
const load = id => User.findById(id).select('+gateHash gateVersion email')
const triesKey = id => `gate:${id}`, coldKey = id => `gate-cold:${id}`

/** Seconds until the door listens again, or 0. */
async function coldFor(id) {
  const cold = await RateLimitAttempt.findOne({ key: coldKey(id) }).sort({ createdAt: -1 }).lean()
  return cold ? Math.max(0, Math.ceil((cold.createdAt.getTime() + COLD_MS - Date.now()) / 1000)) : 0
}
const cold = wait => new HttpError(429, 'The stone is silent.', { wait })

export async function gateState(id) {
  const [user, wait] = await Promise.all([load(id), coldFor(id)])
  return { set: !!user.gateHash, wait }
}

export async function speak(id, word) {
  const user = await load(id)
  if (!user.gateHash) throw new HttpError(409, 'No word has been chosen yet.')
  // Counted before it is compared, so words sent at the same moment can't
  // share a try; and only then is the silence looked for, as it is set before
  // the count starts afresh.
  const attempt = await recordAttempt(triesKey(id), COLD_MS)
  const [wait, tries] = await Promise.all([coldFor(id), countRecentAttempts(triesKey(id), COLD_MS)])
  if (wait || tries > TRIES) {
    await removeAttempts([attempt])
    throw cold(wait || COLD_MS / 1000)
  }
  if (!await bcrypt.compare(word, user.gateHash)) {
    if (tries < TRIES) throw new HttpError(403, 'Nothing answers.', { wait: 0 })
    await recordAttempt(coldKey(id), COLD_MS)
    await clearAttempts(triesKey(id))
    throw cold(COLD_MS / 1000)
  }
  await clearAttempts(triesKey(id))
  return { key: keyFor(id, user.gateVersion) }
}

/** The first word. Once there is one, only an emailed code changes it. */
export async function choose(id, word) {
  const gateHash = await bcrypt.hash(word, 12)
  const user = await User.findOneAndUpdate({ _id: id, gateHash: null }, { $set: { gateHash } }, { returnDocument: 'after' })
  if (!user) throw new HttpError(409, 'A word has been chosen already.')
  return { key: keyFor(id, user.gateVersion) }
}

export async function forgot(req, id) {
  const user = await load(id)
  if (!user.gateHash) throw new HttpError(409, 'No word has been chosen yet.')
  await issueCode(req, user.email, 'gate')
  return { expiresInMinutes: CODE_TTL_MIN }
}

/** A new word, by the emailed code. Keys given out before stop working. */
export async function resetGate(req, id, { code, word }) {
  await consumeCode(req, (await load(id)).email, 'gate', code)
  const gateHash = await bcrypt.hash(word, 12)
  const user = await User.findOneAndUpdate({ _id: id }, { $set: { gateHash }, $inc: { gateVersion: 1 } }, { returnDocument: 'after' })
  await Promise.all([clearAttempts(triesKey(id)), clearAttempts(coldKey(id))])
  return { key: keyFor(id, user.gateVersion) }
}

/** Throws unless the request carries this account's key. (403: a 401 would end the login.) */
export async function requireKey(req, id) {
  let key = null
  try { key = jwt.verify(String(req.headers['x-gate'] || ''), secret()) } catch { /* none, or it ran out */ }
  if (key?.id !== String(id) || key.v !== ((await load(id)).gateVersion ?? 0)) throw new HttpError(403, 'Nothing answers.')
}
