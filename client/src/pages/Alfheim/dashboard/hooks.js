// Data behind Alfheim's Dashboard
import { useState, useEffect, useCallback, useMemo } from 'react'
import { fetchAnimeDashboard } from '../../../utils/anilistAnimeSearch'
import { fetchAiring } from '../alfheimQueries'

// Trending, Recently Released and Explore come from one AniList request
// (fetchAnimeDashboard resolves to null when it fails).
export function useDashboardRails() {
  const [state,     setState]     = useState({ data: null, loading: true, error: false })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchAnimeDashboard()
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ data, loading: false, error: !data }) })
    return () => { cancelled = true }
  }, [reloadKey])

  const retry = useCallback(() => {
    setState({ data: null, loading: true, error: false })
    setReloadKey(k => k + 1)
  }, [])

  return { ...state, retry }
}

// The airing schedule for titles you're watching or plan to watch, in one
// AniList request. A new set of titles keeps showing the last schedule
// until its own arrives.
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

  return {
    map: key ? state.map : null,
    error: !!key && state.key === key && state.error,
    retry: () => setRetryKey(k => k + 1),
  }
}

// The time, refreshed every minute ("in 3h" counts down)
export function useNow(every = 60 * 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}
