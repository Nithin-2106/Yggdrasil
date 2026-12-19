// Ready-made shelves above Browse's grid (only while no filter is on):
// top manhwa, completed series, short reads and the most popular of all
// time. One AniList request for all four, sent once the shelves come near
// the screen; "See all" opens the matching Browse view, or Rankings.
import { useEffect, useState } from 'react'
import { ErrorNotice } from './StatusNotes'
import { pagePath } from './links'
import { fetchShelves } from './anilistExtra'
import { visibleMedia, useWhenVisible } from './extraUtil'
import { SectionHead, CoverCard, Rail, RailSkeleton, MoreLink } from './extras'

const SHELVES = [
  { key: 'topManhwa',  title: 'Top manhwa',             rune: 'ᛏ', to: `${pagePath('Browse')}&sort=toprated&type=manhwa` },
  { key: 'completed',  title: 'Completed series',       rune: 'ᚲ', to: `${pagePath('Rankings')}&tab=popular` },
  { key: 'shortReads', title: 'Short reads · ≤ 50 ch',  rune: 'ᛊ', to: `${pagePath('Rankings')}` },
  { key: 'popular',    title: 'Most popular all time',  rune: 'ᚠ', to: `${pagePath('Browse')}&sort=popular` },
]

export default function BrowseShelves({ isCompact }) {
  const [ref, visible] = useWhenVisible('200px')
  const [state, setState] = useState({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!visible) return undefined
    let live = true
    fetchShelves()
      .then(data => { if (live) setState({ status: 'idle', data }) })
      .catch(() => { if (live) setState({ status: 'error', data: null }) })
    return () => { live = false }
  }, [visible, attempt])

  const width = isCompact ? 112 : 148
  const gap = isCompact ? 10 : 16

  if (state.status === 'error') {
    return (
      <div ref={ref} style={{ marginBottom: isCompact ? 32 : 44 }}>
        <ErrorNotice compact message="Couldn't load the shelves from AniList." onRetry={() => { setState({ status: 'loading', data: null }); setAttempt(a => a + 1) }} />
      </div>
    )
  }

  return (
    <div ref={ref} aria-label="Shelves" role="region" style={{ marginBottom: isCompact ? 20 : 28 }}>
      {SHELVES.map(shelf => {
        const items = state.data ? visibleMedia(state.data[shelf.key]) : []
        if (state.status === 'idle' && !items.length) return null
        return (
          <section key={shelf.key} className="val-section" style={{ marginBottom: isCompact ? 28 : 40 }}>
            <SectionHead
              title={shelf.title} rune={shelf.rune} isCompact={isCompact}
              right={<MoreLink to={shelf.to} label={`See all: ${shelf.title}`}>See all</MoreLink>}
            />
            {state.status === 'loading'
              ? <RailSkeleton width={width} gap={gap} count={isCompact ? 3 : 7} />
              : (
                <Rail label={shelf.title} gap={gap}>
                  {items.map(m => (
                    <CoverCard key={m.id} item={m} width={width} isCompact={isCompact}
                      sub={[m.startDate?.year, m.chapters ? `${m.chapters} ch` : null].filter(Boolean).join(' · ') || null} />
                  ))}
                </Rail>
              )}
          </section>
        )
      })}
    </div>
  )
}
