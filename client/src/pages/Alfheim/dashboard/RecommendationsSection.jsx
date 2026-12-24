import { useState, useEffect, useMemo } from 'react'
import { SectionHeader, HorizontalScroll, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { getCardCover } from '../../../utils/anilistAnimeSearch'
import { useAnimeList } from '../listStore'
import { fetchRecommendations } from '../alfheimQueries'
import AnimeCard from './AnimeCard'
import { RailFallback } from './Rails'

// ── 4b. BECAUSE YOU LIKED… ────────────────────────────────────────────────────
// Recommendations from AniList for your three best-rated titles (7 or
// higher), one request, minus anything already in your list.
const REC_COUNT = 12

function useRecommendations(anime, enabled) {
  const seeds = useMemo(() => (
    anime
      .filter(a => a.anilistId && Number(a.rating) >= 7)
      .sort((a, b) => Number(b.rating) - Number(a.rating) || lastTouched(b) - lastTouched(a))
      .slice(0, 3)
  ), [anime])
  const key = enabled ? seeds.map(a => Number(a.anilistId)).join(',') : ''
  const [state, setState] = useState({ key: '', groups: null, error: false })
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    fetchRecommendations(key.split(',').map(Number))
      .then(groups => { if (!cancelled) setState({ key, groups, error: false }) })
      .catch(() => { if (!cancelled) setState({ key, groups: null, error: true }) })
    return () => { cancelled = true }
  }, [key, retryKey])

  const current = state.key === key
  return {
    seeds,
    groups: current ? state.groups : null,
    loading: !!key && !current,
    error: current && state.error,
    retry: () => { setState({ key: '', groups: null, error: false }); setRetryKey(k => k + 1) },
  }
}

export default function RecommendationsSection({ anime, enabled, isCompact }) {
  const recs = useRecommendations(anime, enabled)
  const { byAnilistId } = useAnimeList()

  // Taken in turn from each liked title, so all three get a say
  const items = useMemo(() => {
    if (!recs.groups) return []
    const titleOf = new Map(recs.seeds.map(a => [Number(a.anilistId), a.title]))
    const seen = new Set(recs.seeds.map(a => Number(a.anilistId)))
    const queues = recs.groups.map(g => g.items.filter(m => getCardCover(m)).map(m => ({ media: m, because: titleOf.get(g.seedId) })))
    const out = []
    for (let round = 0; out.length < REC_COUNT && queues.some(q => q.length); round++) {
      for (const q of queues) {
        while (q.length) {
          const next = q.shift()
          if (seen.has(next.media.id) || byAnilistId.has(next.media.id)) continue
          seen.add(next.media.id)
          out.push(next)
          break
        }
        if (out.length >= REC_COUNT) break
      }
    }
    return out
  }, [recs.groups, recs.seeds, byAnilistId])

  if (!enabled || !recs.seeds.length) return null
  if (recs.loading || recs.error) {
    return <RailFallback title="Because You Liked…" rune="ᚷ" rails={{ error: recs.error, retry: recs.retry }} isCompact={isCompact} />
  }
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Because You Liked…" rune="ᚷ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/oracle" label="See all recommendations for you" />} />
      <HorizontalScroll memoryKey="because" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(({ media, because }) => (
          <AnimeCard key={media.id} item={media} isCompact={isCompact} note={because ? `Because you liked ${because}` : null} />
        ))}
      </HorizontalScroll>
    </section>
  )
}
