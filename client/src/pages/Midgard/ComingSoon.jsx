// "Coming soon" on the Dashboard: the most anticipated Korean, Chinese and
// Japanese dramas that haven't premiered yet (TMDB discover, by popularity),
// soonest first, each with a countdown ("in 12 days"). Loads when it comes
// into view; the list is kept for a few hours.
import { useEffect, useState } from 'react'
import { withCache, Uncached } from '../../utils/apiCache'
import { C } from './theme'
import { RailHeader, Rail, PosterCard, RailSkeleton, Notice } from './MidRail'
import { tmdbGet, isRealmItem, isoDay, countdownText, formatDay, WITHOUT_BLOCKED, HOUR } from './midgardData'
import { useInView } from './useInView'

const LANGS = ['ko', 'zh', 'ja']

function loadComingSoon() {
  const today = isoDay()
  return withCache(`tmdb:dash:coming:${today}`, 3 * HOUR, async () => {
    const settled = await Promise.allSettled(LANGS.map(lang => tmdbGet('discover/tv', {
      with_original_language: lang,
      'first_air_date.gte': today,
      sort_by: 'popularity.desc',
      without_genres: WITHOUT_BLOCKED,
      include_adult: 'false',
    })))
    if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
    const seen = new Set()
    const list = settled
      .flatMap(r => (r.status === 'fulfilled' ? (r.value.results || []).slice(0, 12) : []))
      .filter(it => {
        if (seen.has(it.id) || !it.first_air_date || it.first_air_date < today) return false
        seen.add(it.id)
        return isRealmItem(it)
      })
      .sort((a, b) => a.first_air_date.localeCompare(b.first_air_date) || (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24)
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true })
}

export default function ComingSoon({ isCompact }) {
  const [ref, inView] = useInView('400px')
  const [state, setState] = useState({ status: 'idle', items: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!inView) return undefined
    let live = true
    loadComingSoon()
      .then(items => { if (live) setState({ status: 'ready', items }) })
      .catch(err => {
        console.error('Coming soon load error:', err)
        if (live) setState({ status: 'error', items: [] })
      })
    return () => { live = false }
  }, [inView, attempt])

  if (state.status === 'ready' && !state.items.length) return null
  return (
    <section ref={ref} className="mid-section" aria-labelledby="mid-coming-h" style={{ marginBottom: isCompact ? 44 : 64, minWidth: 0 }}>
      <RailHeader id="mid-coming-h" title="Coming Soon" rune="ᛃ" count={state.items.length} sub="Premieres on the horizon" isCompact={isCompact} />
      {state.status === 'error' ? (
        <Notice text="Couldn’t load upcoming dramas." onRetry={() => { setState({ status: 'idle', items: [] }); setAttempt(a => a + 1) }} />
      ) : state.status !== 'ready' ? (
        <RailSkeleton isCompact={isCompact} />
      ) : (
        <Rail isCompact={isCompact} label="Upcoming dramas">
          {state.items.map(item => (
            <PosterCard
              key={item.id}
              item={item}
              kind="tv"
              isCompact={isCompact}
              badge={countdownText(item.first_air_date)}
              badgeColor={C.crystal}
              sub={`Premieres ${formatDay(item.first_air_date)}`}
              note={`premieres ${countdownText(item.first_air_date)}, ${formatDay(item.first_air_date)}`}
            />
          ))}
        </Rail>
      )}
    </section>
  )
}
