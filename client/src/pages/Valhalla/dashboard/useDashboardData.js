import { useState, useEffect, useCallback } from 'react'
import { fetchMangaDashboard } from '../../../utils/anilistSearch'

// Trending, Recently Released and Explore all come from one AniList request
// (fetchMangaDashboard). Loaded once here and shared, so one Retry reloads
// every rail that failed.
export function useDashboardData() {
  const [state, setState] = useState({ data: null, loading: true, error: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchMangaDashboard()
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ data, loading: false, error: !data }) })
    return () => { cancelled = true }
  }, [attempt])

  const retry = useCallback(() => {
    setState(s => ({ ...s, loading: true, error: false }))
    setAttempt(a => a + 1)
  }, [])

  return { ...state, retry }
}
