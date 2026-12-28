import RateLimitAttempt from './models/RateLimitAttempt.js'
import type { ApiRequest } from './httpTypes.js'

// Vercel sits behind a proxy, so the real client IP arrives via
// x-forwarded-for (format: "client, proxy1, proxy2, ..."). Falls back to
// 'unknown' rather than throwing — worst case, all unidentifiable clients
// share one bucket, which is a safe failure mode for a rate limiter
// (slightly stricter, never silently disabled).
function getClientIp(req: ApiRequest): string {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0]
  }
  return 'unknown'
}

export function rateLimitKey(req: ApiRequest, action: string): string {
  return `${action}:${getClientIp(req)}`
}

export async function countRecentAttempts(key: string, windowMs: number): Promise<number> {
  const windowStart = new Date(Date.now() - windowMs)
  return RateLimitAttempt.countDocuments({ key, createdAt: { $gte: windowStart } })
}

export async function recordAttempt(key: string, windowMs: number): Promise<string> {
  const doc = await RateLimitAttempt.create({ key, expiresAt: new Date(Date.now() + windowMs) })
  return String(doc._id)
}

// Counts this request in, then says whether it is over the limit (and takes it
// back out if so). Recorded first, so requests sent at the same moment can't
// all slip under it.
export async function overLimit(key: string, windowMs: number, max: number): Promise<boolean> {
  return !await countIn(key, windowMs, max)
}

/** The same, for a request that may still fail: its id for removeAttempts, or null when over. */
export async function countIn(key: string, windowMs: number, max: number): Promise<string | null> {
  const id = await recordAttempt(key, windowMs)
  if (await countRecentAttempts(key, windowMs) <= max) return id
  await removeAttempts([id])
  return null
}

// Undo specific recorded attempts (e.g. ones that turned out to succeed).
export async function removeAttempts(ids: string[]): Promise<void> {
  if (ids.length) await RateLimitAttempt.deleteMany({ _id: { $in: ids } })
}

// Forget every attempt under a key (e.g. an account's failures after a
// successful sign-in).
export async function clearAttempts(key: string): Promise<void> {
  await RateLimitAttempt.deleteMany({ key })
}
