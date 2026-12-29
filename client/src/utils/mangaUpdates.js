// client/src/utils/mangaUpdates.js
// Looks a Valhalla title up on MangaUpdates through our /api/mangaupdates
// route (which also caches on Vercel's CDN). Returns the match summary,
// null when there is no confident match, or MU_UNAVAILABLE when the lookup
// itself failed (a server error or no connection), so the page can offer a
// retry. Failures are never cached.
import { withCache, Uncached } from './apiCache'

const TTL = 30 * 60 * 1000

export const MU_UNAVAILABLE = 'unavailable'

const BUSY_MS = 61 * 1000 // our route counts requests by the minute

/** patient: when too many were asked at once, wait for the next minute instead of giving up */
export function fetchMangaUpdates(media, { patient = false } = {}) {
  if (!media?.id) return Promise.resolve(null)
  const title = media.title?.english || media.title?.romaji || ''
  if (!title) return Promise.resolve(null)

  const params = new URLSearchParams({ title })
  if (media.title?.romaji && media.title.romaji !== title) params.set('alt', media.title.romaji)
  if (media.title?.native) params.set('native', media.title.native)
  if (media.startDate?.year) params.set('year', String(media.startDate.year))
  if (media.countryOfOrigin) params.set('country', media.countryOfOrigin)

  return withCache(`mu:${media.id}`, TTL, async () => {
    try {
      const ask = () => fetch(`/api/mangaupdates?${params}`)
      let res = await ask()
      if (res.status === 429 && patient) {
        await new Promise(r => setTimeout(r, BUSY_MS))
        res = await ask()
      }
      if (!res.ok) throw new Uncached(res.status >= 500 || res.status === 429 ? MU_UNAVAILABLE : null)
      const body = await res.json()
      return body?.match || null
    } catch (err) {
      if (err instanceof Uncached) throw err
      throw new Uncached(MU_UNAVAILABLE)
    }
  })
}
