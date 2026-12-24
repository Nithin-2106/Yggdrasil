import { useState, useEffect, useMemo } from 'react'
import { fetchTvSlim, mapLimit } from '../../../utils/tmdbSearch'
import { kindOf } from '../entryShared'

// ── 8. AIRING: next episodes of listed shows ─────────────────────────────────
// tv/{id} for each listed series that is Watching or Plan to Watch, at most
// four requests at a time, kept for the browser session. Resolves to
// `airing`: { [tmdbId]: next_episode_to_air | null }; `error` when none could
// be loaded.
export const AIRING_STATUSES = new Set(['Watching', 'Plan to Watch'])

export function useAiring(dramas, enabled) {
  const idsKey = useMemo(() => {
    const ids = new Set()
    for (const d of dramas) {
      if (d.tmdbId != null && kindOf(d) === 'tv' && AIRING_STATUSES.has(d.status)) ids.add(String(d.tmdbId))
    }
    return [...ids].sort().join(',')
  }, [dramas])
  const [airing, setAiring] = useState({})
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled || !idsKey) return
    let cancelled = false
    const ids = idsKey.split(',')
    // Shown a few times a second at most, not redrawing the page for each answer
    const found = {}
    let timer = 0
    const show = () => { timer = 0; setAiring(a => ({ ...a, ...found })) }
    mapLimit(ids, 4, id => fetchTvSlim(id).then(d => {
      found[id] = d.next_episode_to_air
      if (!cancelled) timer ||= setTimeout(show, 250)
    })).then(done => {
      if (cancelled) return
      clearTimeout(timer)
      show()
      setError(done.every(d => d.status === 'rejected'))
    })
    return () => { cancelled = true; clearTimeout(timer) }
  }, [idsKey, enabled, attempt])

  const retry = () => { setError(false); setAttempt(n => n + 1) }
  return { airing, error: error && !!idsKey, retry }
}
