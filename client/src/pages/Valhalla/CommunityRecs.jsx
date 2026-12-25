// "You may also like": AniList's community recommendations for a
// title, best-rated first, as a rail of cover links. Loaded only once the
// section comes near the screen; adult titles follow the reader's choice.
import { useEffect, useState } from 'react'
import Section from '../../components/info/Section'
import Votes from '../../components/info/Votes'
import { C, FONT } from './theme'
import { look } from './look'
import { ErrorNotice } from './StatusNotes'
import { fetchRecommendations } from './anilistExtra'
import { visibleMedia, useWhenVisible } from './extraUtil'
import { CoverCard, Rail, RailSkeleton } from './extras'

export default function CommunityRecs({ anilistId, isCompact }) {
  const [ref, visible] = useWhenVisible('400px')
  const [state, setState] = useState({ status: 'loading', nodes: [] })
  const [attempt, setAttempt] = useState(0)
  const id = Number(anilistId) || null

  useEffect(() => {
    if (!visible || !id) return undefined
    let live = true
    fetchRecommendations(id)
      .then(nodes => { if (live) setState({ status: 'idle', nodes }) })
      .catch(() => { if (live) setState({ status: 'error', nodes: [] }) })
    return () => { live = false }
  }, [visible, id, attempt])

  const rated = state.nodes.filter(n => n?.mediaRecommendation && (n.rating ?? 0) > 0 && n.mediaRecommendation.type !== 'ANIME' && n.mediaRecommendation.format !== 'NOVEL')
  const ratingOf = new Map(rated.map(n => [n.mediaRecommendation.id, n.rating]))
  const items = visibleMedia(rated.map(n => n.mediaRecommendation)).slice(0, 20)
  const width = isCompact ? 124 : 150

  if (state.status === 'idle' && !items.length) return <div ref={ref} />
  return (
    <Section ref={ref} look={look} title="You may also like" rune="ᚷ" count={items.length}>
      {state.status === 'loading' ? <RailSkeleton width={width} count={isCompact ? 3 : 7} isCompact={isCompact} /> : state.status === 'error' ? (
        <ErrorNotice compact message="Couldn't load recommendations." onRetry={() => { setState({ status: 'loading', nodes: [] }); setAttempt(a => a + 1) }} />
      ) : (
        <Rail label="Readers also recommend" isCompact={isCompact}>
          {items.map(m => {
            const r = ratingOf.get(m.id) || 0
            return (
              <CoverCard
                key={m.id} item={m} width={width} isCompact={isCompact}
                label={`recommended by ${r} reader${r === 1 ? '' : 's'}`}
                corner={<Votes n={r} who="reader" C={C} color={C.green} font={FONT.display} />}
                sub={m.startDate?.year ? String(m.startDate.year) : null}
              />
            )
          })}
        </Rail>
      )}
    </Section>
  )
}
