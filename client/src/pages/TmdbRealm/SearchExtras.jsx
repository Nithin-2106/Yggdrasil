// Extra parts of the Search page:
//   SearchPeople    actors and directors matching the query (TMDB person
//                   search), linking to their pages
//   SearchDiscover  for an empty search: what's trending now and genre
//                   shortcuts that open the Archive with that genre
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { withCache, Uncached } from '../../utils/apiCache'
import { normalizeSearchQuery } from '../../utils/tmdbSearch'
import { rankResults, matchScore, MATCH_MIN } from '../../utils/searchRank'
import { tmdbImg, itemTitle } from './entryShared'
import { RailHeader, Rail, PosterCard, RailSkeleton, Notice } from './MidRail'
import { tmdbGet, personPath, HOUR, MINUTE } from './tmdb'
import { isRealmItem } from '../../utils/tmdbRules'
import { archiveHref } from '../../components/archive/archiveModel'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// ── People ────────────────────────────────────────────────────────────────────
const PREFERRED = new Set(['Acting', 'Directing', 'Writing'])
const PERSON_TMDB_RANK = {
  titles: p => [p.name, p.original_name].filter(Boolean),
  popularity: p => p.popularity || 0,
}

const searchPeople = q =>
  withCache(`tmdb:search:person:${q}`, 10 * MINUTE, async () => {
    const d = await tmdbGet('search/person', { query: q, include_adult: 'false', page: 1 })
    const people = (d.results || []).filter(p => p && !p.adult && p.id != null)
    // Best name match first (shared ranking: accents, word order, typos),
    // then, among people whose name matches, actors and directors first
    return rankResults(q, people, PERSON_TMDB_RANK)
      .map((p, i) => ({ p, i, strong: matchScore(q, PERSON_TMDB_RANK.titles(p)) >= MATCH_MIN }))
      .sort((a, b) => (b.strong - a.strong) || (PREFERRED.has(b.p.known_for_department) ? 1 : 0) - (PREFERRED.has(a.p.known_for_department) ? 1 : 0) || a.i - b.i)
      .map(x => x.p)
      .slice(0, 14)
  })

export function SearchPeople({ query, isCompact }) {
  const { C } = useRealm()
  const { shimmerBg } = useRealm().styles
  const q = normalizeSearchQuery(query)
  const [state, setState] = useState({ q: null, status: 'loading', people: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!q) return undefined
    let live = true
    searchPeople(q)
      .then(people => { if (live) setState({ q, status: 'ready', people }) })
      .catch(err => {
        console.error('People search error:', err)
        if (live) setState({ q, status: 'error', people: [] })
      })
    return () => { live = false }
  }, [q, attempt])

  if (!q) return null
  const current = state.q === q ? state : { status: 'loading', people: [] }
  if (current.status === 'ready' && !current.people.length) return null

  return (
    <section className="mid-section" aria-labelledby="mid-people-h" style={{ marginBottom: isCompact ? 26 : 34, minWidth: 0 }}>
      <RailHeader id="mid-people-h" title="People" rune="ᛈ" count={current.people.length} isCompact={isCompact} />
      {current.status === 'error' ? (
        <Notice text="Couldn’t search for people." onRetry={() => { setState({ q: null, status: 'loading', people: [] }); setAttempt(a => a + 1) }} />
      ) : current.status === 'loading' ? (
        <div role="status" aria-label="Searching people" style={{ display: 'flex', gap: 12, overflow: 'hidden' }}>
          {Array.from({ length: isCompact ? 4 : 8 }).map((_, i) => (
            <div key={i} style={{ flexShrink: 0, width: isCompact ? 84 : 104, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              <div style={{ width: isCompact ? 76 : 92, height: isCompact ? 76 : 92, borderRadius: '50%', ...shimmerBg }} />
              <div style={{ width: '80%', height: 10, borderRadius: 4, background: C.surface }} />
            </div>
          ))}
        </div>
      ) : (
        <Rail isCompact={isCompact} label="People">
          {current.people.map(p => <PersonChip key={p.id} person={p} isCompact={isCompact} />)}
        </Rail>
      )}
    </section>
  )
}

function PersonChip({ person, isCompact }) {
  const { C, Emblem, nav } = useRealm()
  const size = isCompact ? 76 : 92
  const known = (person.known_for || []).map(itemTitle).filter(Boolean).slice(0, 2).join(', ')
  return (
    <Link
      to={personPath(person.id)}
      state={nav}
      className="mid-pcard"
      aria-label={`${person.name}${person.known_for_department ? `, ${person.known_for_department}` : ''}${known ? `, known for ${known}` : ''}`}
      style={{ flexShrink: 0, width: isCompact ? 92 : 112, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, textAlign: 'center', color: 'inherit', textDecoration: 'none', scrollSnapAlign: 'start', borderRadius: 12, '--pc': C.primary }}
    >
      <span className="mid-pcard-art" style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', background: C.surface, border: `1px solid ${C.primary}44`, boxShadow: '0 8px 20px rgba(0,0,0,0.45)', display: 'block' }}>
        {person.profile_path
          ? <img src={tmdbImg(person.profile_path, 'w185')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}><Emblem size={24} color={C.textDim} strokeWidth={1.2} /></span>}
      </span>
      <span className="mid-pcard-title" style={{ fontSize: 12.5, fontWeight: 600, color: C.textMuted, lineHeight: 1.3, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{person.name}</span>
      {person.known_for_department && (
        <span style={{ fontSize: 9.5, color: C.primary, fontFamily: FONT.display, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{person.known_for_department}</span>
      )}
    </Link>
  )
}

// ── Empty search: trending + genres ───────────────────────────────────────────
const loadTrending = (kind, rules) =>
  withCache(`tmdb:search:${rules.cachePart}trending:${kind}`, HOUR, async () => {
    const settled = await Promise.allSettled([1, 2, 3].map(page => tmdbGet(`trending/${kind}/week`, { page })))
    if (settled.every(r => r.status === 'rejected')) throw new Error('Could not reach TMDB', { cause: settled[0].reason })
    const seen = new Set()
    const list = settled.flatMap(r => (r.status === 'fulfilled' ? r.value.results || [] : []))
      .filter(it => { if (seen.has(it.id) || !isRealmItem(rules, it)) return false; seen.add(it.id); return true })
      .slice(0, 18)
    if (!list.length) throw new Uncached([])
    return list
  }, { persist: true })

export function SearchDiscover({ kind, isCompact }) {
  const { key: realmKey, C, nav, source, rules, words } = useRealm()
  const [state, setState] = useState({ kind: null, status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    loadTrending(kind, rules)
      .then(items => { if (live) setState({ kind, status: 'ready', items }) })
      .catch(err => {
        console.error('Trending load error:', err)
        if (live) setState({ kind, status: 'error', items: [] })
      })
    return () => { live = false }
  }, [kind, attempt, rules])
  const current = state.kind === kind ? state : { status: 'loading', items: [] }
  const noun = kind === 'movie' ? words.films : words.seriesMany

  return (
    <div style={{ minWidth: 0 }}>
      <section className="mid-section" aria-labelledby="mid-trend-h" style={{ marginBottom: isCompact ? 30 : 42, minWidth: 0 }}>
        <RailHeader id="mid-trend-h" title="Trending now" rune="ᛚ" sub={`The ${noun} everyone is watching this week`} isCompact={isCompact} />
        {current.status === 'error' ? (
          <Notice text={`Couldn’t load trending ${noun}.`} onRetry={() => { setState({ kind: null, status: 'loading', items: [] }); setAttempt(a => a + 1) }} />
        ) : current.status === 'loading' ? (
          <RailSkeleton isCompact={isCompact} />
        ) : current.items.length ? (
          <Rail isCompact={isCompact} label={`Trending ${noun}`}>
            {current.items.map(item => <PosterCard key={item.id} item={item} kind={kind} isCompact={isCompact} />)}
          </Rail>
        ) : (
          <Notice tone="info" text={`No trending ${noun} this week.`} />
        )}
      </section>

      <section className="mid-section" aria-labelledby="mid-genres-h" style={{ minWidth: 0 }}>
        <RailHeader id="mid-genres-h" title="Explore by genre" rune="ᚷ" isCompact={isCompact} />
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {source.genresFor(kind === 'movie' ? 'films' : 'series').map(g => (
            <li key={g.value}>
              <Link
                to={archiveHref(realmKey, { type: kind === 'movie' ? 'films' : 'series', genre: g.value })}
                state={nav}
                className="mid-pill-link"
                style={{
                  display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 18px', borderRadius: 999, boxSizing: 'border-box',
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textDecoration: 'none',
                  color: C.text, background: `rgba(${C.rgb.panel},0.65)`, border: `1px solid ${C.borderPrimary}`,
                }}
              >
                {g.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
