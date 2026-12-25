// "Coming soon" on the Dashboard: the realm's most anticipated titles that
// haven't premiered yet (TMDB discover, by popularity),
// soonest first, each with a countdown ("in 12 days"). Loads when it comes
// into view; the list is kept for a few hours.
import { useEffect, useState } from 'react'
import { withCache, Uncached } from '../../utils/apiCache'
import { Rail, PosterCard, CardSkeleton, Notice } from './MidRail'
import { tmdbGet, isoDay, formatDay, HOUR } from './tmdb'
import { itemDate } from './entryShared'
import { startsText } from '../../utils/releaseDates'
import { ASIAN, isRealmItem, itemKey, itemKind, withoutBlocked } from '../../utils/tmdbRules'
import { useInView } from './useInView'
import { SeeAllLink } from '../../components/dashboard/DashUI'
import { useRealm } from './realmContext'

const starts = item => {
  const [year, month, day] = itemDate(item).split('-').map(Number)
  return startsText({ year, month, day })
}

function loadComingSoon(rules) {
  const today = isoDay()
  const kinds = rules === ASIAN ? ['tv'] : ['tv', 'movie']
  return withCache(`tmdb:dash:${rules.cachePart}coming`, 3 * HOUR, async () => {
    const settled = await Promise.allSettled(kinds.flatMap(kind => rules.languages.map(lang => tmdbGet(`discover/${kind}`, {
      with_original_language: lang,
      [kind === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte']: today,
      sort_by: 'popularity.desc',
      without_genres: withoutBlocked(rules),
      include_adult: 'false',
    }))))
    if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
    const seen = new Set()
    const list = settled
      .flatMap(r => (r.status === 'fulfilled' ? (r.value.results || []).slice(0, 12) : []))
      .filter(it => {
        if (seen.has(itemKey(it)) || !itemDate(it) || itemDate(it) < today) return false
        seen.add(itemKey(it))
        return isRealmItem(rules, it)
      })
      .sort((a, b) => itemDate(a).localeCompare(itemDate(b)) || (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24)
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true })
}

/**
 * The most anticipated titles not out yet, with a countdown. `Header` is
 * the Dashboard's section header, so this row looks like every other one.
 */
export default function ComingSoon({ isCompact, Header }) {
  const { realmType, typeLabel, rules, path, words } = useRealm()
  const [ref, inView] = useInView('400px')
  const [state, setState] = useState({ status: 'idle', items: [] })
  const [attempt, setAttempt] = useState(0)
  const width = isCompact ? 124 : 150

  useEffect(() => {
    if (!inView) return undefined
    let live = true
    loadComingSoon(rules)
      // A kept list can be from yesterday: what came out since is no longer coming
      .then(items => { if (live) setState({ status: 'ready', items: items.filter(it => itemDate(it) >= isoDay()) }) })
      .catch(err => {
        console.error('Coming soon load error:', err)
        if (live) setState({ status: 'error', items: [] })
      })
    return () => { live = false }
  }, [inView, attempt, rules])

  if (state.status === 'ready' && !state.items.length) return null
  return (
    <section ref={ref} className="mid-section" aria-label="Coming soon" style={{ marginBottom: isCompact ? 44 : 64, minWidth: 0 }}>
      <Header title="Coming Soon" rune="ᚾ" count={state.items.length} right={<SeeAllLink to={`${path}?page=Archive&tab=upcoming`} label={`See all upcoming ${words.all}`} />} isCompact={isCompact} />
      {state.status === 'error' ? (
        <Notice text={`Couldn’t load upcoming ${words.all}.`} onRetry={() => { setState({ status: 'idle', items: [] }); setAttempt(a => a + 1) }} />
      ) : state.status !== 'ready' ? (
        <div role="status" aria-label="Loading" style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
          {Array.from({ length: isCompact ? 4 : 7 }).map((_, i) => <CardSkeleton key={i} isCompact={isCompact} width={width} />)}
        </div>
      ) : (
        <Rail bleed isCompact={isCompact} label={`Upcoming ${words.all}`}>
          {state.items.map(item => (
            <PosterCard
              key={itemKey(item)}
              item={item}
              kind={itemKind(item)}
              isCompact={isCompact}
              width={width}
              badge={starts(item)}
              sub={[realmType(item) ? typeLabel(realmType(item), true) : null, formatDay(itemDate(item))].filter(Boolean).join(' · ')}
              note={`premieres ${starts(item)}, ${formatDay(itemDate(item))}`}
            />
          ))}
        </Rail>
      )}
    </section>
  )
}
