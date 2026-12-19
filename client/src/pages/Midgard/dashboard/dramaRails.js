// TMDB data behind Midgard's Dashboard rails: the drama filter every fetch
// runs through, the cached rail loaders and the hook that loads a rail.
import { useState, useEffect, useRef, useCallback } from 'react'
import { detectDramaType, BLOCKED_GENRES, safeFetch } from '../../../utils/tmdbSearch'
import { withCache, Uncached } from '../../../utils/apiCache'
import { EXPLORE_COUNT } from '../../../utils/explorePick'
import { loadExplorePool } from '../midgardData'
import { C, TYPE_COLOR } from '../theme'

const TMDB_BASE  = '/api/tmdb'

// ── Drama type helpers ────────────────────────────────────────────────────────
const ALLOWED_COUNTRIES = new Set(['KR', 'CN', 'TW', 'HK', 'JP'])
const ALLOWED_LANGUAGES = new Set(['ko', 'zh', 'ja'])
// BLOCKED_GENRES (shared with search) includes 16 = Animation — this is what
// keeps anime out of Midgard. Every Dashboard fetch (and the Top 10 search
// modal) runs through isValidDrama() instead of duplicating this check inline.

export function isValidDrama(item) {
  const countries = (item.origin_country || []).map(c => c.toUpperCase())
  const lang      = (item.original_language || '').toLowerCase()
  const genres    = item.genre_ids || []
  const validOrigin =
    countries.some(c => ALLOWED_COUNTRIES.has(c)) || ALLOWED_LANGUAGES.has(lang)
  return (
    validOrigin &&
    !!item.poster_path &&
    !genres.some(g => BLOCKED_GENRES.has(g))
  )
}

// Original language first, origin country as the fallback (co-productions)
export const getDramaType = detectDramaType

export const typeColor = type => TYPE_COLOR[type] || C.primary

// The Top 10's region tabs, and the drama "type" each may contain
export const REGIONS = ['Korean', 'Chinese', 'Japanese']
export const REGION_TYPE = { Korean: 'Kdrama', Chinese: 'Cdrama', Japanese: 'Jdrama' }

// TMDB list helpers. A single page rejects on failure; settledResults() then
// keeps whatever pages did load and only rejects when every one failed, so a
// rail can tell "TMDB is unreachable" apart from "nothing matched". A page
// that stalls is given up after 8s, so a rail shows Retry instead of
// shimmering forever.
const TMDB_TIMEOUT = 8000
const tmdbList = (path, query) =>
  safeFetch(`${TMDB_BASE}?path=${path}&${query}`, TMDB_TIMEOUT)
    .then(d => d.results || [])
const discover = query => tmdbList('discover/tv', query)

async function settledResults(promises) {
  const settled = await Promise.allSettled(promises)
  if (settled.length && settled.every(p => p.status === 'rejected')) {
    throw new Error('Could not reach TMDB', { cause: settled[0].reason })
  }
  return settled.flatMap(p => (p.status === 'fulfilled' ? p.value : []))
}

function dedupeById(items) {
  const seen = new Set()
  return items.filter(item => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

// A date as YYYY-MM-DD in the user's own time zone (toISOString is UTC,
// which is still yesterday for hours each morning east of Greenwich).
const isoDay = (msAgo = 0) => {
  const d = new Date(Date.now() - msAgo)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const DAY_MS = 24 * 60 * 60 * 1000

// Each rail's finished list is kept in the browser for a few hours, so a
// reload doesn't refire its dozen TMDB requests. An empty result (every
// request failed) is never cached.
const RAIL_TTL = 3 * 60 * 60 * 1000
// An empty list (genuinely nothing matched) isn't cached either; a total
// failure rejects so the rail can offer Retry.
const cachedRail = (key, build) =>
  withCache(key, RAIL_TTL, async () => {
    const list = await build()
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true })

// Loads a cached rail; `retry` re-runs it after a failure.
export function useRail(load) {
  const [state, setState] = useState({ items: [], loading: true, error: false })
  const [attempt, setAttempt] = useState(0)
  const loadRef = useRef(load)
  useEffect(() => {
    let cancelled = false
    loadRef.current()
      .then(items => { if (!cancelled) setState({ items, loading: false, error: false }) })
      .catch(err => {
        console.error(err)
        if (!cancelled) setState({ items: [], loading: false, error: true })
      })
    return () => { cancelled = true }
  }, [attempt])
  const retry = useCallback(() => {
    setState({ items: [], loading: true, error: false })
    setAttempt(a => a + 1)
  }, [])
  return { ...state, retry }
}

// Trending: TMDB's weekly trending TV chart, kept to Korean/Chinese/Japanese dramas.
// The chart is global, so several pages are read; if it still yields only a
// handful, popular dramas that first aired in the last ~60 days top it up.
const TRENDING_PAGES = [1, 2, 3, 4, 5, 6]
export const loadTrending = () => {
  const today = isoDay()
  return cachedRail(`tmdb:dash:trending-week:${today}`, async () => {
    const results = await settledResults(TRENDING_PAGES.map(page => tmdbList('trending/tv/week', `page=${page}`)))
    let list = dedupeById(results).filter(isValidDrama)
    if (list.length < 12) {
      const since = isoDay(60 * DAY_MS)
      const extra = await settledResults(['ko', 'zh', 'ja'].map(lang =>
        discover(`with_original_language=${lang}&first_air_date.gte=${since}&first_air_date.lte=${today}&sort_by=popularity.desc`)
      )).catch(() => [])
      const more = extra.filter(isValidDrama).sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      list = dedupeById([...list, ...more])
    }
    return list.slice(0, 45)
  })
}

// Recently Released: the last ~three months of first episodes
export const loadRecentlyReleased = () => {
  const threeMonthsAgo = isoDay(90 * DAY_MS)
  const today = isoDay()
  const countries = ['KR', 'CN', 'JP', 'TW']
  return cachedRail(`tmdb:dash:recent:${today}`, async () => {
    const results = await settledResults(countries.flatMap(country =>
      [1, 2, 3].map(page =>
        discover(`with_origin_country=${country}&first_air_date.gte=${threeMonthsAgo}&first_air_date.lte=${today}&sort_by=first_air_date.desc&page=${page}`)
      )
    ))
    return dedupeById(results).filter(isValidDrama).sort((a, b) =>
      (b.first_air_date || '').localeCompare(a.first_air_date || '')
    ).slice(0, 45)
  })
}

// Explore's pool (midgardData.loadExplorePool: Korean, Chinese and Japanese
// dramas by popularity, top rated, a random genre and a random era, on
// random pages, cached for a few hours), minus what Trending and Recently
// Released already show
export const loadExplore = async () => {
  const [pool, trending, recent] = await Promise.all([
    loadExplorePool(),
    loadTrending().catch(() => []),
    loadRecentlyReleased().catch(() => []),
  ])
  const valid = pool.filter(isValidDrama)
  const onRails = new Set([...trending, ...recent].map(i => i.id))
  const fresh = valid.filter(i => !onRails.has(i.id))
  return fresh.length >= EXPLORE_COUNT * 2 ? fresh : valid
}
