// TMDB loading and plain formatting for the Info page (no React here, so
// the helpers can be unit-tested).
import { withCache, Uncached } from '../../../utils/apiCache'
import { safeFetch } from '../../../utils/tmdbSearch'

const TMDB_BASE = '/api/tmdb'

// TMDB air dates are plain 'YYYY-MM-DD' strings
export function formatAirDate(str) {
  if (!str) return null
  const d = new Date(`${str}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The show plus its cast, images, videos and keywords in ONE TMDB request
// (append_to_response) instead of five. Kept in memory for 10 minutes so
// going back and forth between titles doesn't refetch. A request that
// stalls is given up after 8s so the page shows its error + Retry.
const DETAIL_TTL = 10 * 60 * 1000
const TMDB_TIMEOUT = 8000
const fetchDrama = id =>
  withCache(`tmdb:tv:${id}`, DETAIL_TTL, async () => {
    const body = await safeFetch(`${TMDB_BASE}?path=tv/${id}&append_to_response=credits,images,videos,keywords,recommendations`, TMDB_TIMEOUT)
    if (!body?.id) throw new Error(`Failed to load tv/${id}`)
    return body
  })

// A film's details under the series field names the page reads (name,
// first_air_date, keywords.results…), with `runtime` kept as the film's.
// Production companies stand in for networks.
export function normalizeMovie(d) {
  const countries = Array.isArray(d.origin_country) && d.origin_country.length
    ? d.origin_country
    : (d.production_countries || []).map(c => c.iso_3166_1).filter(Boolean)
  return {
    ...d,
    name: d.title,
    original_name: d.original_title,
    first_air_date: d.release_date,
    origin_country: countries,
    keywords: { results: d.keywords?.keywords || d.keywords?.results || [] },
    networks: (d.production_companies || []).slice(0, 4),
  }
}

// The film plus its extras in one request; if the proxy refuses the extras,
// the bare film still loads.
const fetchFilm = id =>
  withCache(`tmdb:movie:${id}`, DETAIL_TTL, async () => {
    const film = body => {
      if (!body?.id) throw new Error(`Failed to load movie/${id}`)
      return normalizeMovie(body)
    }
    let body
    try {
      body = await safeFetch(`${TMDB_BASE}?path=movie/${id}&append_to_response=credits,images,videos,keywords,recommendations`, TMDB_TIMEOUT)
    } catch (err) {
      if (/HTTP 404/.test(err.message)) throw err
      // Not kept, so the next visit asks for the rest again
      throw new Uncached(film(await safeFetch(`${TMDB_BASE}?path=movie/${id}`, TMDB_TIMEOUT)))
    }
    return film(body)
  })

/** Only a film's length, in minutes; 0 when TMDB can't say. */
export const fetchRuntime = id =>
  withCache(`tmdb:movie:${id}:runtime`, DETAIL_TTL, async () => Number((await safeFetch(`${TMDB_BASE}?path=movie/${id}`, TMDB_TIMEOUT))?.runtime) || 0)
    .catch(() => 0)

export const fetchTitle = (kind, id) => (kind === 'movie' ? fetchFilm(id) : fetchDrama(id))

// "2h 14m" / "48m"
export function filmRuntime(min) {
  const m = Number(min) || 0
  if (!m) return null
  const h = Math.floor(m / 60)
  return h ? `${h}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m}m`
}

// TMDB ids are positive integers; anything else can't load
export const isValidTmdbId = id => /^\d+$/.test(String(id ?? '')) && Number(id) > 0

// When TMDB has no English overview, the show's own language often has one.
// TMDB's `language` takes ISO 639-1; its original_language uses 'cn' for
// Cantonese, which shares the Chinese translations.
export const ORIGINAL_SYNOPSIS_LANGS = { ko: 'ko', zh: 'zh', cn: 'zh', ja: 'ja' }
export const fetchOriginalOverview = (id, lang, kind = 'tv') =>
  withCache(`tmdb:${kind}:${id}:overview:${lang}`, DETAIL_TTL, async () => {
    const body = await safeFetch(`${TMDB_BASE}?path=${kind}/${id}&language=${lang}`, TMDB_TIMEOUT)
    if (!body?.id) throw new Error(`Failed to load ${kind}/${id} (${lang})`)
    return (body.overview || '').trim()
  })

// Trailers and teasers first, then any other YouTube videos (clips, etc.)
export function playableVideos(videos) {
  const yt = (videos || []).filter(v => v.site === 'YouTube' && v.key)
  return [...yt.filter(isTrailer), ...yt.filter(v => !isTrailer(v))]
}
export const isTrailer = v => v.type === 'Trailer' || v.type === 'Teaser'
