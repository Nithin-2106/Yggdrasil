// "Where to watch": streaming services in your country, from TMDB's watch
// providers (data by JustWatch), plus AniList's official links.
import { useEffect, useState } from 'react'
import { withCache } from './apiCache'
import { safeFetch } from './tmdbSearch'

const REGION_KEY = 'ygg:region'

function guessRegion() {
  try {
    const saved = localStorage.getItem(REGION_KEY)
    if (saved && /^[A-Z]{2}$/.test(saved)) return saved
  } catch { /* storage blocked */ }
  const langs = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language] : []
  for (const l of langs) {
    const m = String(l || '').match(/[-_]([A-Za-z]{2})$/)
    if (m) return m[1].toUpperCase()
  }
  return 'US'
}

let region = null
const listeners = new Set()

/** The country used for streaming services, shared by every page. */
export function useRegion() {
  const [r, setR] = useState(() => (region ??= guessRegion()))
  useEffect(() => {
    listeners.add(setR)
    return () => { listeners.delete(setR) }
  }, [])
  const set = next => {
    region = next
    try { localStorage.setItem(REGION_KEY, next) } catch { /* storage blocked */ }
    listeners.forEach(fn => fn(next))
  }
  return [r, set]
}

let names // slow to make, and sorting the countries asks hundreds of times
export function regionName(code) {
  try {
    names ??= new Intl.DisplayNames(undefined, { type: 'region' })
    return names.of(code) || code
  } catch { return code }
}

const GROUPS = [
  ['flatrate', 'Stream'], ['free', 'Free'], ['ads', 'With ads'], ['rent', 'Rent'], ['buy', 'Buy'],
]

/** Splits TMDB's watch/providers result for one country into groups. */
export function providerGroups(results, code) {
  const r = results?.[code]
  const regions = Object.keys(results || {}).sort((a, b) => regionName(a).localeCompare(regionName(b)))
  if (!r) return { link: null, groups: [], regions }
  const groups = GROUPS
    .map(([key, label]) => ({
      key, label,
      items: (r[key] || [])
        .slice()
        .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
        .map(p => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : '' })),
    }))
    .filter(g => g.items.length)
  return { link: r.link || null, groups, regions }
}

/** TMDB providers for a series ('tv') or film ('movie'). Resolves results by country. */
export function fetchProviders(kind, tmdbId) {
  const k = kind === 'movie' ? 'movie' : 'tv'
  return withCache(`tmdb:providers:${k}:${tmdbId}`, 6 * 60 * 60 * 1000, async () => {
    const d = await safeFetch(`/api/tmdb?path=${k}/${encodeURIComponent(tmdbId)}/watch/providers`, 8000)
    if (!d) throw new Error('TMDB didn’t answer') // don't keep a failure for hours
    return d.results || {}
  })
}

/**
 * Finds an anime on TMDB by title and year (series or film), so its streaming
 * services can be shown. Resolves { kind, id } or null.
 */
export function findAnimeOnTmdb({ titles, year, isMovie }) {
  const names = [...new Set((titles || []).filter(Boolean))].slice(0, 2)
  if (!names.length) return Promise.resolve(null)
  const kind = isMovie ? 'movie' : 'tv'
  return withCache(`tmdb:anime-match:${kind}:${names.join('|')}:${year || ''}`, 24 * 60 * 60 * 1000, async () => {
    let answered = 0
    // With the year first; then without it, because TMDB files every season
    // of a show under the first season's year (a 2018 Season 3 is a 2013 show).
    const years = year ? [year, null] : [null]
    for (const y of years) {
      for (const name of names) {
        const yearParam = y ? `&${kind === 'movie' ? 'year' : 'first_air_date_year'}=${y}` : ''
        const d = await safeFetch(`/api/tmdb?path=search/${kind}&query=${encodeURIComponent(name)}${yearParam}&include_adult=false`, 8000).catch(() => null)
        if (d) answered++
        const hit = (d?.results || []).find(r => r.original_language === 'ja' && (r.genre_ids || []).includes(16))
          || (d?.results || []).find(r => r.original_language === 'ja' && y)
        if (hit) return { kind, id: hit.id }
      }
    }
    if (!answered) throw new Error('TMDB didn’t answer') // a real "no match" is kept; a failure isn't
    return null
  })
}

/** AniList's official streaming/reading links, in a common shape. */
export function anilistLinks(externalLinks) {
  return (externalLinks || [])
    .filter(l => l && l.type === 'STREAMING' && !l.isDisabled && l.url)
    .map(l => ({ name: l.site, url: l.url, color: l.color || '', icon: l.icon || '', language: l.language || '' }))
    .filter((l, i, all) => all.findIndex(x => x.name === l.name && x.language === l.language) === i)
}
