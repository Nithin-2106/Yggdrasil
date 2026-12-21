// client/src/pages/Midgard/browse/useBrowseParams.js
// Sort, realm, kind, genre and year live in the URL so Back restores them
import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { GENRES, MIN_YEAR, SORT_KEYS, TYPE_KEYS, thisYear } from './browseConfig'

export function useBrowseParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const sortParam  = searchParams.get('sort')
  const realmParam = searchParams.get('realm')
  const sortMode   = SORT_KEYS.has(sortParam) ? sortParam : 'popularity'
  const typeFilter = TYPE_KEYS.has(realmParam) ? realmParam : 'Kdrama'
  // Series (default) or films (?kind=movie)
  const kind       = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'
  const genreList  = GENRES[kind]
  const genreParam = Number(searchParams.get('genre'))
  // A genre that doesn't exist for this kind (a series genre on films) is ignored
  const genre      = genreList.some(g => g.id === genreParam) ? genreParam : null
  const yearParam  = Number(searchParams.get('year'))
  // Upcoming has nothing in past years, so one carried over from another view is dropped
  const minYear    = sortMode === 'upcoming' ? thisYear() : MIN_YEAR
  const year       = Number.isInteger(yearParam) && yearParam >= minYear && yearParam <= thisYear() + 1 ? yearParam : null

  const setParams = useCallback(changes => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, String(v))
      }
      return next
    }, { replace: true })
  }, [setSearchParams])
  const setSortMode   = mode => setParams({ sort: mode === 'popularity' ? null : mode })
  const setTypeFilter = type => setParams({ realm: type === 'Kdrama' ? null : type })
  // Switching kind drops a genre the other kind doesn't have
  const setKind = k => {
    const nextKind = k === 'movie' ? 'movie' : 'tv'
    const keepGenre = genre != null && GENRES[nextKind].some(g => g.id === genre)
    setParams({ kind: nextKind === 'movie' ? 'movie' : null, genre: keepGenre ? genre : null })
  }
  const setGenre = v => setParams({ genre: v })
  const setYear  = v => setParams({ year: v })
  const clearFilters = () => setParams({ genre: null, year: null })
  const filtersOn = genre != null || year != null

  return {
    sortMode, typeFilter, kind, genreList, genre, year, filtersOn,
    setSortMode, setTypeFilter, setKind, setGenre, setYear, clearFilters,
  }
}
