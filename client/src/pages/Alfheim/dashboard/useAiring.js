// When your anime air, for Alfheim's Dashboard
import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAiring } from '../alfheimQueries'

const DAY = 24 * 60 * 60 * 1000
const NONE = []

/**
 * The airing schedule for titles you're watching or plan to watch, in one
 * AniList request: { state, retry, of(entry) → its next episodes }. A new set
 * of titles keeps showing the last schedule until its own arrives.
 */
export function useAiring(anime, enabled) {
  const key = useMemo(() => (
    enabled
      ? [...new Set(anime
          .filter(a => (a.status === 'Watching' || a.status === 'Plan to Watch') && a.anilistId)
          .map(a => Number(a.anilistId)))].sort((a, b) => a - b).join(',')
      : ''
  ), [anime, enabled])
  const [state, setState] = useState({ key: '', map: null, error: false })
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    fetchAiring(key.split(',').map(Number))
      .then(map => { if (!cancelled) setState({ key, map, error: false }) })
      .catch(() => { if (!cancelled) setState(st => ({ key, map: st.map, error: true })) })
    return () => { cancelled = true }
  }, [key, retryKey])

  const map = key ? state.map : null
  const of = useCallback(entry => {
    const a = map?.get(Number(entry.anilistId))
    // What came out earlier today still belongs to today
    return a ? a.upcoming.filter(e => e.airingAt > Date.now() - DAY).map(e => ({ ep: e.episode, at: e.airingAt, timed: true })) : NONE
  }, [map])
  const failed = !!key && state.key === key && state.error
  return {
    of,
    state: !key ? 'ready' : failed ? 'error' : map ? 'ready' : 'loading',
    retry: useCallback(() => { setState(s => ({ ...s, error: false })); setRetryKey(k => k + 1) }, []),
  }
}
