// Extra parts of Valhalla's Search page: characters and people matching
// the search (one AniList request for both), and, before anything has been
// searched, what's trending plus genre shortcuts into the Archive.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from './theme'
import { ErrorNotice } from './StatusNotes'
import { ANILIST_GENRES, archiveHref } from '../../components/archive/archiveModel'
import { pagePath } from './links'
import { readAdultPref } from './adultPref'
import { searchPeople, fetchTrendingNow } from './anilistExtra'
import { visibleMedia } from './extraUtil'
import { SectionHead, CoverCard, Rail, RailSkeleton, PortraitLink } from './extras'

const firstTitle = nodes => {
  const n = (nodes || [])[0]
  if (!n || (n.isAdult && !readAdultPref())) return null
  return n.title?.english || n.title?.romaji || null
}

/** Characters and people for a search term (hidden when neither matches). */
export function PeopleResults({ query, isCompact }) {
  const [state, setState] = useState({ q: null, status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)
  const q = String(query || '').trim()

  useEffect(() => {
    if (q.length < 2) return undefined
    let live = true
    searchPeople(q)
      .then(data => { if (live) setState({ q, status: 'idle', data }) })
      .catch(() => { if (live) setState({ q, status: 'error', data: null }) })
    return () => { live = false }
  }, [q, attempt])

  if (q.length < 2) return null
  const current = state.q === q ? state : { status: 'loading' }
  const width = isCompact ? 92 : 112
  if (current.status === 'error') {
    return (
      <ErrorNotice compact message="Couldn't search characters and people." style={{ marginBottom: 24 }}
        onRetry={() => { setState(s => ({ ...s, q: null })); setAttempt(a => a + 1) }} />
    )
  }
  if (current.status === 'loading') {
    return <div aria-hidden="true" style={{ marginBottom: 20 }}><RailSkeleton width={width} count={isCompact ? 3 : 8} gap={12} /></div>
  }
  const { characters, staff } = current.data
  if (!characters.length && !staff.length) return null
  return (
    <div style={{ marginBottom: isCompact ? 22 : 30 }}>
      {characters.length > 0 && (
        <section style={{ marginBottom: 18 }}>
          <SectionHead title="Characters" rune="ᛈ" count={characters.length} isCompact={isCompact} as="h3" />
          <Rail label="Characters" gap={12}>
            {characters.map(c => (
              <PortraitLink key={c.id} width={width} to={`${pagePath('Character')}&id=${c.id}`}
                image={c.image?.large || c.image?.medium} name={c.name?.full} sub={firstTitle(c.media?.nodes)} accent={C.primary} />
            ))}
          </Rail>
        </section>
      )}
      {staff.length > 0 && (
        <section>
          <SectionHead title="People" rune="ᚾ" count={staff.length} isCompact={isCompact} as="h3" />
          <Rail label="People" gap={12}>
            {staff.map(s => (
              <PortraitLink key={s.id} width={width} to={`${pagePath('Person')}&id=${s.id}`}
                image={s.image?.large || s.image?.medium} name={s.name?.full}
                sub={(s.primaryOccupations || []).slice(0, 2).join(', ') || firstTitle(s.staffMedia?.nodes)} accent={C.gold} />
            ))}
          </Rail>
        </section>
      )}
    </div>
  )
}

/** Before a search: trending titles and genre shortcuts. */
export function SearchStart({ isCompact }) {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)
  const adult = readAdultPref()

  useEffect(() => {
    let live = true
    fetchTrendingNow(adult)
      .then(items => { if (live) setState({ status: 'idle', items }) })
      .catch(() => { if (live) setState({ status: 'error', items: [] }) })
    return () => { live = false }
  }, [adult, attempt])

  const width = isCompact ? 112 : 148
  const items = visibleMedia(state.items)
  return (
    <div className="val-section">
      <section style={{ marginBottom: isCompact ? 32 : 44 }} aria-labelledby="val-search-genres">
        <SectionHead id="val-search-genres" title="Explore by genre" rune="ᚱ" isCompact={isCompact} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ANILIST_GENRES.map(g => (
            <Link key={g} to={archiveHref('manga', { genre: g })} className="val-x-chip">{g}</Link>
          ))}
        </div>
      </section>
      <section aria-labelledby="val-search-trending">
        <SectionHead id="val-search-trending" title="Trending now" rune="ᚦ" isCompact={isCompact}
          right={<Link to={archiveHref('manga', { tab: 'trending' })} className="val-x-more">See all</Link>} />
        {state.status === 'loading' ? <RailSkeleton width={width} count={isCompact ? 3 : 7} /> : state.status === 'error' ? (
          <ErrorNotice compact message="Couldn't load what's trending." onRetry={() => { setState({ status: 'loading', items: [] }); setAttempt(a => a + 1) }} />
        ) : items.length === 0 ? (
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>Nothing trending right now.</div>
        ) : (
          <Rail label="Trending now" gap={isCompact ? 10 : 16}>
            {items.map(m => <CoverCard key={m.id} item={m} width={width} isCompact={isCompact} sub={m.startDate?.year ? String(m.startDate.year) : null} />)}
          </Rail>
        )}
      </section>
    </div>
  )
}
