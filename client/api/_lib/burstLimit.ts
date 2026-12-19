// A cheap per-instance limit for the public proxies (TMDB, MangaUpdates),
// which run on every page view and shouldn't pay for a database round trip
// (so this file stays free of database imports). It only stops bursts from
// one network hitting one warm instance, which is what a script hammering
// the proxy looks like; real use stays far below it.
type Req = { headers: Record<string, string | string[] | undefined> }

function clientIp(req: Req): string {
  const f = req.headers['x-forwarded-for']
  const first = Array.isArray(f) ? f[0] : f
  return (first || '').split(',')[0].trim() || 'unknown'
}

const bursts = new Map<string, { start: number; count: number }>()

export function tooManyBursts(req: Req, action: string, max: number, windowMs = 60_000): boolean {
  const key = `${action}:${clientIp(req)}`
  const now = Date.now()
  const b = bursts.get(key)
  if (!b || now - b.start >= windowMs) {
    if (bursts.size > 5000) bursts.clear()
    bursts.set(key, { start: now, count: 1 })
    return false
  }
  b.count++
  return b.count > max
}
