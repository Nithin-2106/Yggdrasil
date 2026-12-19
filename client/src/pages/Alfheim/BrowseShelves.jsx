// Ready-made shelves at the top of Browse (only while no filter is on):
// Top this season, Short ones, Completed series, Most popular. All four come
// from ONE AniList request, sent once the shelves scroll into view or the
// browser is idle, whichever is first.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { C } from './theme'
import { InlineError } from './feedback'
import { useShelves } from './useAlfheimExtras'
import { rankingsTo, browseTo } from './infoLink'
import { currentSeason, seasonLabel } from './extrasUtil'
import { SectionHead, MediaTile, Rail, TileSkeletons, ChevronIcon } from './extrasUi'

function useWhenNear(ref) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (near) return undefined
    const el = ref.current
    let io = null
    let idle = null
    let timer = null
    const go = () => setNear(true)
    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) go() }, { rootMargin: '300px 0px' })
      io.observe(el)
    }
    if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(go, { timeout: 4000 })
    else timer = setTimeout(go, 1500)
    return () => {
      io?.disconnect()
      if (idle != null) window.cancelIdleCallback?.(idle)
      if (timer) clearTimeout(timer)
    }
  }, [ref, near])
  return near
}

export default function BrowseShelves({ isCompact }) {
  const ref = useRef(null)
  const near = useWhenNear(ref)
  const shelves = useShelves(near)
  const { season, year } = currentSeason()
  const w = isCompact ? 104 : 132

  const defs = [
    { key: 'season', title: `Top of ${seasonLabel(season, year)}`, rune: 'ᚹ', to: rankingsTo({ tab: 'season' }) },
    { key: 'short', title: 'Short ones · 13 eps or fewer', rune: 'ᛊ', to: rankingsTo({ length: 'short', status: 'finished' }) },
    { key: 'completed', title: 'Completed series', rune: 'ᚲ', to: rankingsTo({ status: 'finished', format: 'tv' }) },
    { key: 'popular', title: 'Most popular of all time', rune: 'ᚦ', to: browseTo({ browse: 'popularity' }) },
  ]

  return (
    <div ref={ref} style={{ marginBottom: isCompact ? 28 : 40, minWidth: 0 }} aria-label="Shelves" role="region">
      {shelves.status === 'error' ? (
        <InlineError message="Couldn’t load the shelves from AniList." onRetry={shelves.retry} style={{ marginBottom: 24 }} />
      ) : defs.map(d => {
        const items = shelves.data?.[d.key] || []
        if (shelves.status === 'ready' && !items.length) return null
        return (
          <section key={d.key} style={{ marginBottom: isCompact ? 22 : 30 }} aria-label={d.title}>
            <SectionHead
              title={d.title} rune={d.rune}
              right={<Link className="alf-x-seeall" to={d.to} aria-label={`See all: ${d.title}`}>See all <ChevronIcon size={11} /></Link>}
            />
            {shelves.status === 'ready'
              ? <Rail label={d.title}>{items.map(m => <MediaTile key={m.id} media={m} width={w} />)}</Rail>
              : <TileSkeletons count={isCompact ? 4 : 8} width={w} />}
          </section>
        )
      })}
      <div aria-hidden="true" style={{ height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}55, transparent)` }} />
    </div>
  )
}
