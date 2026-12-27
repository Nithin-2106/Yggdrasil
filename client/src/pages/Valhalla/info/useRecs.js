// "You may also like": AniList's community recommendations for a title,
// best-rated first. Asked for only once its box comes near the screen; adult
// titles follow the reader's choice.
import { useCallback, useEffect, useState } from 'react'
import { fetchRecommendations } from '../anilistExtra'
import { visibleMedia } from '../extraUtil'

/** { state, items: [{ media, rating }], onRetry, ref } for an AniList id (null: not yet) */
export function useRecs(id) {
  const [box, ref] = useState(null)
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  const [load, setLoad] = useState({ state: 'loading', nodes: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (near || !box) return undefined
    const io = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) setNear(true) }, { rootMargin: '400px' })
    io.observe(box)
    return () => io.disconnect()
  }, [box, near])

  useEffect(() => {
    if (!near || !id) return undefined
    let live = true
    fetchRecommendations(id)
      .then(nodes => { if (live) setLoad({ state: 'ready', nodes }) })
      .catch(() => { if (live) setLoad({ state: 'error', nodes: [] }) })
    return () => { live = false }
  }, [near, id, attempt])

  const onRetry = useCallback(() => { setLoad({ state: 'loading', nodes: [] }); setAttempt(a => a + 1) }, [])
  const rated = load.nodes
    .map(n => ({ media: n?.mediaRecommendation, rating: n?.rating || 0 }))
    .filter(({ media, rating }) => media && rating > 0 && media.type !== 'ANIME' && media.format !== 'NOVEL')
  return { state: load.state, items: visibleMedia(rated, r => r.media).slice(0, 20), onRetry, ref }
}
