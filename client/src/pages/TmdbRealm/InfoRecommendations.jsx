// "Viewers also watched" on the Info page: TMDB's recommendations for the
// title (they come with the page's one details request), kept to the realm's
// dramas and films. Hidden when TMDB has none.
import { RailHeader, Rail, PosterCard } from './MidRail'
import { useRealm } from './realmContext'

export default function InfoRecommendations({ items, kind, isCompact }) {
  const { isRealmItem } = useRealm()
  const seen = new Set()
  const picks = (items || []).filter(it => {
    const k = it.media_type === 'movie' ? 'movie' : it.media_type === 'tv' ? 'tv' : kind
    const key = `${k}:${it.id}`
    if (seen.has(key) || !isRealmItem(it)) return false
    seen.add(key)
    return true
  }).slice(0, 20)
  if (!picks.length) return null
  return (
    <section aria-labelledby="mid-recs-h" style={{ minWidth: 0 }}>
      <RailHeader id="mid-recs-h" as="h3" title="Viewers also watched" rune="ᚷ" count={picks.length} sub="Community recommendations from TMDB" isCompact={isCompact} />
      <Rail isCompact={isCompact} label="Recommended titles">
        {picks.map(it => {
          const k = it.media_type === 'movie' ? 'movie' : it.media_type === 'tv' ? 'tv' : kind
          return <PosterCard key={`${k}:${it.id}`} item={it} kind={k} isCompact={isCompact} />
        })}
      </Rail>
    </section>
  )
}
