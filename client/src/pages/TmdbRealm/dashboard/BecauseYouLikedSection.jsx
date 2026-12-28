import { useState, useEffect, useRef, useMemo } from 'react'
import { fetchRecommendations } from '../../../utils/tmdbSearch'
import { SectionHeader, HorizontalScroll, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { kindOf, normKind } from '../entryShared'
import { useMyList } from '../myListStore'
import { RailError, RailLoading } from './RailStates'
import DramaCard from './DramaCard'
import { useRealm } from '../realmContext'

// TMDB recommendations for the three highest-rated entries (7 or more),
// kept to the realm's titles not already in the list.
const REC_COUNT = 12

export default function BecauseYouLikedSection({ dramas, isCompact }) {
  const { isRealmItem } = useRealm()
  const myList = useMyList()
  const seedsKey = useMemo(() => JSON.stringify(
    dramas
      .filter(d => d.tmdbId != null && Number(d.rating) >= 7)
      .sort((a, b) => (Number(b.rating) - Number(a.rating)) || (lastTouched(b) - lastTouched(a)))
      .slice(0, 3)
      .map(d => ({ kind: kindOf(d), id: d.tmdbId, title: d.title }))
  ), [dramas])
  // Picks for the seeds in `key` (a different key: still loading)
  const [state, setState] = useState({ key: '', items: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  // "Already in the list" as of when the picks load (a quick add from this
  // rail then keeps its card, with the new status chip)
  const findRef = useRef(myList.find)
  useEffect(() => { findRef.current = myList.find }, [myList.find])

  useEffect(() => {
    const seeds = JSON.parse(seedsKey)
    if (!seeds.length) return
    let cancelled = false
    Promise.allSettled(seeds.map(seed => fetchRecommendations(seed.kind, seed.id))).then(settled => {
      if (cancelled) return
      const lists = settled.map((r, i) => (r.status === 'fulfilled' ? r.value : [])
        .map(item => ({ item, kind: normKind(item.media_type || seeds[i].kind), because: seeds[i].title }))
        .filter(({ item, kind }) => isRealmItem(item) && !findRef.current(kind, item.id)))
      // Round-robin, so every liked title gets a say
      const seen = new Set(), picks = []
      for (let i = 0; picks.length < REC_COUNT && lists.some(l => i < l.length); i++) {
        for (const l of lists) {
          const p = l[i]
          if (!p) continue
          const key = `${p.kind}:${p.item.id}`
          if (seen.has(key) || picks.length >= REC_COUNT) continue
          seen.add(key)
          picks.push(p)
        }
      }
      setState({ key: seedsKey, items: picks, failed: settled.every(r => r.status === 'rejected') })
    })
    return () => { cancelled = true }
  }, [seedsKey, isRealmItem, attempt])

  if (seedsKey === '[]') return null
  const title = 'Because You Liked…'
  if (state.key !== seedsKey) return <RailLoading title={title} rune="ᚷ" isCompact={isCompact} />
  if (state.failed) return <RailError title={title} rune="ᚷ" isCompact={isCompact} onRetry={() => { setState(s => ({ ...s, key: '' })); setAttempt(a => a + 1) }} />
  if (!state.items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune="ᚷ" count={state.items.length} isCompact={isCompact} right={<SeeAllLink to="/oracle" label="See all recommendations for you" />} />
      <HorizontalScroll label={title} memoryKey="because" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {state.items.map(({ item, kind, because }) => (
          <DramaCard key={`${kind}-${item.id}`} item={item} kind={kind} because={because} isCompact={isCompact} />
        ))}
      </HorizontalScroll>
    </section>
  )
}
