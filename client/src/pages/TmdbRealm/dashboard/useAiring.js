import { useCallback, useEffect, useMemo, useState } from 'react'
import { mapLimit } from '../../../utils/tmdbSearch'
import { kindOf } from '../entryShared'
import { weekEnd, weekStart } from '../../../utils/week'
import { fetchEpisodes, followedIds } from './airingEpisodes'

const NONE = []

/**
 * When the series you're watching or plan to watch are out, asked at most
 * eight at a time and kept for the browser session:
 * { state, retry, of(entry) → its episodes from Monday on }. `state` is
 * 'loading' until an episode for this week is found or all have answered,
 * 'error' when some couldn't be asked and there is none to show.
 */
export function useAiring(entries, enabled) {
  const idsKey = useMemo(() => followedIds(entries).join(','), [entries])
  const [airing, setAiring] = useState({})
  const [soon, setSoon] = useState(false)
  const [error, setError] = useState(false)
  const [asked, setAsked] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Asked again when a new week begins: TMDB's answers are read for one week
  const [week, setWeek] = useState(() => weekStart(Date.now()))
  useEffect(() => {
    const t = setTimeout(() => setWeek(weekStart(Date.now())), weekEnd(week) - Date.now() + 1000)
    return () => clearTimeout(t)
  }, [week])

  useEffect(() => {
    if (!enabled || !idsKey) return
    let cancelled = false
    // Shown about once a second at most, not redrawing the page for each answer
    const found = {}
    let timer = 0
    const show = () => {
      timer = 0
      const end = weekEnd(Date.now())
      setAiring(a => ({ ...a, ...found }))
      setSoon(Object.values(found).some(list => list.length > 0 && list[0].at < end))
    }
    mapLimit(idsKey.split(','), 8, id => fetchEpisodes(id).then(list => {
      found[id] = list
      if (!cancelled) timer ||= setTimeout(show, 800)
    })).then(done => {
      if (cancelled) return
      clearTimeout(timer)
      show()
      setAsked(true)
      // One TMDB no longer has (404) stays lost however often it is asked
      setError(done.some(d => d.status === 'rejected' && d.reason?.status !== 404))
    })
    return () => { cancelled = true; clearTimeout(timer) }
  }, [idsKey, enabled, attempt, week])

  const retry = useCallback(() => { setError(false); setAsked(false); setAttempt(n => n + 1) }, [])
  const of = useCallback(entry => (kindOf(entry) === 'tv' && airing[entry.tmdbId]) || NONE, [airing])
  const state = !idsKey || soon ? 'ready' : !asked ? 'loading' : error ? 'error' : 'ready'
  return useMemo(() => ({ of, state, retry }), [of, state, retry])
}
