import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchTvSlim, mapLimit } from '../../../utils/tmdbSearch'
import { kindOf } from '../entryShared'

// tv/{id} for each listed series that is Watching or Plan to Watch, at most
// four requests at a time, kept for the browser session:
// { state, retry, of(entry) → its next episode, in a list }. `state` is
// 'loading' until an episode for this week is found or all have answered,
// 'error' when some couldn't be asked and there is none to show.
const NONE = []
const WEEK = 7 * 24 * 60 * 60 * 1000
const dayOf = next => {
  const [y, m, d] = (next?.air_date || '').split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d).getTime() : null
}
const AIRING_STATUSES = new Set(['Watching', 'Plan to Watch'])

export function useAiring(dramas, enabled) {
  const idsKey = useMemo(() => {
    const ids = new Set()
    for (const d of dramas) {
      if (d.tmdbId != null && kindOf(d) === 'tv' && AIRING_STATUSES.has(d.status)) ids.add(String(d.tmdbId))
    }
    return [...ids].sort().join(',')
  }, [dramas])
  const [airing, setAiring] = useState({})
  const [soon, setSoon] = useState(false)
  const [error, setError] = useState(false)
  const [asked, setAsked] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled || !idsKey) return
    let cancelled = false
    const ids = idsKey.split(',')
    // Shown a few times a second at most, not redrawing the page for each answer
    const found = {}
    let timer = 0
    const show = () => {
      timer = 0
      setAiring(a => ({ ...a, ...found }))
      setSoon(Object.values(found).some(next => dayOf(next) < Date.now() + WEEK && dayOf(next) != null))
    }
    mapLimit(ids, 4, id => fetchTvSlim(id).then(d => {
      found[id] = d.next_episode_to_air
      if (!cancelled) timer ||= setTimeout(show, 250)
    })).then(done => {
      if (cancelled) return
      clearTimeout(timer)
      show()
      setAsked(true)
      // One TMDB no longer has (404) stays lost however often it is asked
      setError(done.some(d => d.status === 'rejected' && d.reason?.status !== 404))
    })
    return () => { cancelled = true; clearTimeout(timer) }
  }, [idsKey, enabled, attempt])

  const retry = useCallback(() => { setError(false); setAsked(false); setAttempt(n => n + 1) }, [])
  const of = useCallback(entry => {
    const next = kindOf(entry) === 'tv' ? airing[entry.tmdbId] : null
    const at = dayOf(next)
    return at ? [{ ep: next.episode_number, season: next.season_number, at, timed: false }] : NONE
  }, [airing])
  const state = !idsKey || soon ? 'ready' : !asked ? 'loading' : error ? 'error' : 'ready'
  return useMemo(() => ({ of, state, retry }), [of, state, retry])
}
