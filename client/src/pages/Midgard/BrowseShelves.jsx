// Ready-made shelves at the top of Browse (only while no genre or year is
// chosen): top rated, popular now, recently finished and top films for the
// realm picked in Browse's origin pills. Four TMDB requests at most, two at a
// time, sent only when the shelves come into view. "See all" switches the
// grid below to the matching Browse view (or opens Rankings when Browse has
// no such filter).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { withCache } from '../../utils/apiCache'
import { mapLimit } from '../../utils/tmdbSearch'
import { C } from './theme'
import { MID_NAV } from './entryShared'
import { RailHeader, Rail, PosterCard, RailSkeleton, Notice, ArrowRight } from './MidRail'
import { tmdbGet, isRealmItem, realmType, isoDay, originOf, WITHOUT_BLOCKED, MINUTE } from './midgardData'
import { useInView } from './useInView'
import { pillStyle } from './midStyles'

const COUNTRY = { Kdrama: 'KR', Cdrama: 'CN', Jdrama: 'JP' }
const FILM_LANG = { Kdrama: 'ko', Cdrama: 'zh', Jdrama: 'ja' }
const TTL = 30 * MINUTE

function shelvesFor(realm) {
  const label = originOf(realm)?.label || 'Korean'
  const country = COUNTRY[realm] || 'KR'
  const base = { with_origin_country: country, without_genres: WITHOUT_BLOCKED, include_adult: 'false' }
  return [
    {
      key: 'top', title: `Top rated ${label} dramas`, rune: 'ᛏ', kind: 'tv',
      path: 'discover/tv', params: { ...base, sort_by: 'vote_average.desc', 'vote_count.gte': 50 },
      seeAll: { sort: 'toprated', kind: null },
    },
    {
      key: 'popular', title: 'Popular now', rune: 'ᛊ', kind: 'tv',
      path: 'discover/tv', params: { ...base, sort_by: 'popularity.desc', 'vote_count.gte': 10 },
      seeAll: { sort: null, kind: null },
    },
    {
      // Ended series with an episode in the last ~11 weeks
      key: 'finished', title: 'Recently finished', rune: 'ᚲ', kind: 'tv',
      path: 'discover/tv', params: { ...base, with_status: 3, 'air_date.gte': isoDay(-75), 'air_date.lte': isoDay(), sort_by: 'popularity.desc' },
      seeAllHref: `?page=Rankings&tab=popular&origin=${realm}`,
    },
    {
      key: 'films', title: `Top ${label} films`, rune: 'ᚠ', kind: 'movie',
      path: 'discover/movie', params: { ...base, with_original_language: FILM_LANG[realm] || 'ko', sort_by: 'vote_average.desc', 'vote_count.gte': 50 },
      seeAll: { sort: 'toprated', kind: 'movie' },
    },
  ]
}

const loadShelf = (shelf, realm) =>
  withCache(`tmdb:shelf:${shelf.path}:${new URLSearchParams(shelf.params)}`, TTL, async () => {
    const d = await tmdbGet(shelf.path, shelf.params)
    return (d.results || []).filter(it => isRealmItem(it) && realmType(it) === realm).slice(0, 18)
  }, { persist: true })

export default function BrowseShelves({ realm, onSeeAll, isCompact }) {
  const [ref, inView] = useInView('200px')
  const shelves = shelvesFor(realm)
  const [state, setState] = useState({ realm: null, results: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!inView) return undefined
    let live = true
    const defs = shelvesFor(realm)
    mapLimit(defs, 2, s => loadShelf(s, realm)).then(results => {
      if (live) setState({ realm, results })
    })
    return () => { live = false }
  }, [inView, realm, attempt])

  const results = state.realm === realm ? state.results : null
  const allFailed = results && results.every(r => r.status === 'rejected')

  return (
    <div ref={ref} aria-label="Shelves" role="region" style={{ marginBottom: isCompact ? 30 : 44, minWidth: 0 }}>
      {allFailed && (
        <Notice text="Couldn’t load the shelves." onRetry={() => { setState({ realm: null, results: null }); setAttempt(a => a + 1) }} />
      )}
      {!allFailed && shelves.map((shelf, i) => {
        const res = results?.[i]
        if (res && (res.status === 'rejected' || !res.value.length)) return null
        const action = shelf.seeAllHref ? (
          <Link to={shelf.seeAllHref} state={MID_NAV} className="mid-pill-link mid-tap" style={pillStyle(C.gold)}>See all <ArrowRight /></Link>
        ) : (
          <button type="button" className="mid-pill-link mid-tap" onClick={() => onSeeAll(shelf.seeAll)} style={pillStyle(C.gold)}
            aria-label={`See all: ${shelf.title}`}>
            See all <ArrowRight />
          </button>
        )
        return (
          <section key={shelf.key} aria-labelledby={`mid-shelf-${shelf.key}`} style={{ marginBottom: isCompact ? 26 : 34, minWidth: 0 }}>
            <RailHeader id={`mid-shelf-${shelf.key}`} as="h3" title={shelf.title} rune={shelf.rune} isCompact={isCompact} action={action} />
            {!res ? (
              <RailSkeleton isCompact={isCompact} count={isCompact ? 3 : 7} />
            ) : (
              <Rail isCompact={isCompact} label={shelf.title}>
                {res.value.map(item => <PosterCard key={item.id} item={item} kind={shelf.kind} isCompact={isCompact} />)}
              </Rail>
            )}
          </section>
        )
      })}
    </div>
  )
}
