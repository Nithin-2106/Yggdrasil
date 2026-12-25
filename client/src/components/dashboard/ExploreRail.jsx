// The Explore section's frame, the same in every realm: a header with the
// refresh button ("Cast the Runes" / "Cast the Nets"), and a rail of
// cards that dims for a moment while a new draw comes in. The realm brings
// its picks (from hooks/useExplorePicks), its card and its failure state.
import { useState, useEffect, useRef } from 'react'
import { useDashTheme } from './dashTheme'
import { sectionGap } from './dashKit'
import { SectionHeader, HorizontalScroll, SkeletonCard } from './DashUI'
import { EXPLORE_COUNT } from '../../utils/explorePick'

// explore:     what useExplorePicks returns ({ items, refresh })
// loading:     still waiting for the pool or the first draw
// failed:      element shown in place of the section when the pool failed
// refreshLabel the button's words
// renderItem:  item => card
export default function ExploreRail({ explore, loading, failed, refreshLabel, renderItem, memoryKey, isCompact }) {
  const { C, FONT, prefix } = useDashTheme()
  const [spinning, setSpinning] = useState(false)
  const spinTimer = useRef(null)
  useEffect(() => () => clearTimeout(spinTimer.current), [])

  const refresh = () => {
    if (!explore.items.length) return
    setSpinning(true)
    explore.refresh()
    clearTimeout(spinTimer.current)
    spinTimer.current = setTimeout(() => setSpinning(false), 450)
  }

  const RefreshButton = (
    <button
      onClick={refresh}
      disabled={loading || !explore.items.length}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))',
        color: C.primary, background: C.primarySoft,
        border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 16px', minHeight: isCompact ? 44 : 36,
        cursor: loading ? 'wait' : 'pointer', transition: 'all .2s', whiteSpace: 'nowrap',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.boxShadow = `0 0 16px ${C.primary}33` }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44'; e.currentTarget.style.boxShadow = 'none' }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
        style={{ transform: spinning ? 'rotate(360deg)' : 'none', transition: spinning ? 'transform .45s ease' : 'none' }}>
        <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
      </svg>
      {refreshLabel}
    </button>
  )

  if (failed) return failed
  if (!loading && !explore.items.length) return null

  return (
    <section className={`${prefix}-section`} style={sectionGap(isCompact)}>
      <SectionHeader title="Explore" rune="ᚱ" right={RefreshButton} isCompact={isCompact} />
      <div style={{ opacity: spinning ? 0.4 : 1, transition: 'opacity .2s' }}>
        <HorizontalScroll label="Explore" memoryKey={memoryKey} isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {loading
            ? Array.from({ length: EXPLORE_COUNT }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)
            : explore.items.map(renderItem)
          }
        </HorizontalScroll>
      </div>
    </section>
  )
}
