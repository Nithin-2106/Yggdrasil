// "Readers also recommend": AniList's community recommendations for a
// title, best-rated first, as a rail of cover links. Loaded only once the
// section comes near the screen; adult titles follow the reader's choice.
import { useEffect, useState } from 'react'
import { C, FONT } from './theme'
import { ErrorNotice } from './StatusNotes'
import { fetchRecommendations } from './anilistExtra'
import { visibleMedia, useWhenVisible } from './extraUtil'
import { SectionHead, CoverCard, Rail, RailSkeleton } from './extras'

function ThumbIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 11v9H4v-9h3zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7" />
    </svg>
  )
}

export default function CommunityRecs({ anilistId, isCompact, sectionStyle }) {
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
  const width = isCompact ? 116 : 150

  if (state.status === 'idle' && !items.length) return <div ref={ref} />
  return (
    <section ref={ref} className="val-section" style={sectionStyle} aria-labelledby="val-recs-h">
      <SectionHead id="val-recs-h" as="h3" title="Readers also recommend" rune="ᚷ" count={items.length} isCompact={isCompact} />
      {state.status === 'loading' ? <RailSkeleton width={width} count={isCompact ? 3 : 7} /> : state.status === 'error' ? (
        <ErrorNotice compact message="Couldn't load recommendations." onRetry={() => { setState({ status: 'loading', nodes: [] }); setAttempt(a => a + 1) }} />
      ) : (
        <Rail label="Readers also recommend" gap={isCompact ? 10 : 16}>
          {items.map(m => {
            const r = ratingOf.get(m.id) || 0
            return (
              <CoverCard
                key={m.id} item={m} width={width} isCompact={isCompact}
                label={`recommended by ${r} reader${r === 1 ? '' : 's'}`}
                corner={(
                  <span title={r === 1 ? '1 reader recommends this' : `${r} readers recommend this`} style={{ position: 'absolute', bottom: 8, right: 8, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${C.green}66`, color: C.green, fontFamily: FONT.display, fontSize: 10, fontWeight: 700 }}>
                    <ThumbIcon />{r.toLocaleString()}
                  </span>
                )}
                sub={m.startDate?.year ? String(m.startDate.year) : null}
              />
            )
          })}
        </Rail>
      )}
    </section>
  )
}
