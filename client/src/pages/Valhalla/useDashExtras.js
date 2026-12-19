// The Dashboard's spotlight and Coming soon data: one AniList request,
// kept on this device for a few hours, shared by both sections.
import { useCallback, useEffect, useState } from 'react'
import { fetchDashboardExtras } from './anilistExtra'

/** `{ data, status, retry }` for the spotlight and Coming soon. */
export function useDashExtras() {
  const [state, setState] = useState({ data: null, status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    fetchDashboardExtras()
      .then(data => { if (live) setState({ data, status: 'idle' }) })
      .catch(() => { if (live) setState({ data: null, status: 'error' }) })
    return () => { live = false }
  }, [attempt])
  const retry = useCallback(() => { setState({ data: null, status: 'loading' }); setAttempt(a => a + 1) }, [])
  return { ...state, retry }
}

