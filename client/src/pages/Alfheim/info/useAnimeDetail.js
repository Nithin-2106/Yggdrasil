// client/src/pages/Alfheim/info/useAnimeDetail.js
// The title's AniList data (false when it has no such title), with Retry
import { useState, useEffect } from 'react'
import { fetchAnimeDetail } from '../../../utils/anilistAnimeSearch'

export function useAnimeDetail(anilistId, validId) {
  const [data,         setData]         = useState(null)
  const [loading,      setLoading]      = useState(validId)
  const [reloadKey,    setReloadKey]    = useState(0)

  // Alfheim scrolls a newly opened title to the top (and restores the
  // position on Back), so this page doesn't scroll itself.
  useEffect(() => {
    if (!validId) return
    // Per-title state starts fresh: Alfheim keys InfoPage by anilistId,
    // so a different title remounts this component instead of resetting here.
    let cancelled = false
    fetchAnimeDetail(Number(anilistId))
      .catch(err => {
        if (!cancelled) console.error('InfoPage fetch error:', err)
        return null
      })
      .then(d => {
        if (cancelled) return
        setData(d)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [anilistId, validId, reloadKey])

  const retry = () => { setLoading(true); setReloadKey(k => k + 1) }

  return { data, loading, retry }
}
