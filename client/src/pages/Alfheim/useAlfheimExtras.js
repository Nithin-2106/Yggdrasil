// Loading hooks for Alfheim's newer sections. Each keeps { data, status }
// with a retry, and ignores answers that arrive after the page has gone.
import { useState, useEffect, useCallback } from 'react'
import { fetchDashboardExtras, fetchInfoExtras, fetchShelves } from './alfheimExtraQueries'

function useLoad(fetcher, key, enabled = true) {
  const [st, setSt] = useState({ key: null, data: null, status: 'loading' })
  const [retryKey, setRetryKey] = useState(0)
  useEffect(() => {
    if (!enabled || key == null) return undefined
    let cancelled = false
    fetcher(key)
      .then(data => { if (!cancelled) setSt({ key, data, status: 'ready' }) })
      .catch(() => { if (!cancelled) setSt({ key, data: null, status: 'error' }) })
    return () => { cancelled = true }
  }, [fetcher, key, enabled, retryKey])
  const retry = useCallback(() => { setSt(s => ({ ...s, key: null })); setRetryKey(k => k + 1) }, [])
  const current = st.key === key
  return {
    data: current ? st.data : null,
    status: !enabled || key == null ? 'idle' : current ? st.status : 'loading',
    retry,
  }
}

const dash = () => fetchDashboardExtras()
/** The Dashboard spotlight and "Coming soon" (one AniList request). */
export const useDashboardExtras = () => useLoad(dash, 'dashboard')

/** Info page extras (episodes, recommendations, voice actor ids) for an AniList id. */
export const useInfoExtras = id => useLoad(fetchInfoExtras, id || null)

const shelves = () => fetchShelves()
/** Browse shelves; pass enabled=false until they should load. */
export const useShelves = enabled => useLoad(shelves, 'shelves', enabled)
