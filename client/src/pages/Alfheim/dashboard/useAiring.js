// When your anime air, for Alfheim's Dashboard
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { weekStart } from '../../../utils/week'
import { fetchAiring } from '../alfheimQueries'

const PAUSE = 1500 // titles added one after another are asked about together
const NONE = []

/**
 * The airing schedule for titles you're watching or plan to watch, in one
 * AniList request: { state, retry, of(entry) → its episodes from Monday on }. A new set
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
  const shown = useRef(false)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    const ask = () => fetchAiring(key.split(',').map(Number))
      .then(map => { if (!cancelled) { shown.current = true; setState({ key, map, error: false }) } })
      .catch(err => { console.error('Airing schedule error:', err); if (!cancelled) setState(st => ({ key, map: st.map, error: true })) })
    const timer = setTimeout(ask, shown.current ? PAUSE : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [key, retryKey])

  const map = key ? state.map : null
  const of = useCallback(entry => {
    const monday = weekStart(Date.now())
    return (map?.get(Number(entry.anilistId)) || NONE).filter(e => e.airingAt >= monday).map(e => ({ ep: e.episode, at: e.airingAt, timed: true }))
  }, [map])
  const failed = !!key && state.key === key && state.error
  const retry = useCallback(() => { setState(s => ({ ...s, error: false })); setRetryKey(k => k + 1) }, [])
  const now = !key || map ? 'ready' : failed ? 'error' : 'loading'
  return useMemo(() => ({ of, state: now, retry }), [of, now, retry])
}
