// Search additions: characters and people matching the search (one AniList
// request alongside the title search), and, before anything is searched,
// what's trending plus genre shortcuts into the Archive.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from './theme'
import { InlineError } from './feedback'
import { searchPeople } from './alfheimExtraQueries'
import { fetchAnimeDashboard } from '../../utils/anilistAnimeSearch'
import { ANILIST_GENRES, archiveHref } from '../../components/archive/archiveModel'
import { characterTo, personTo } from './infoLink'
import { titleOf } from './extrasUtil'
import { SectionHead, MediaTile, PortraitTile, Rail, TileSkeletons } from './extrasUi'

/** "Characters" and "People" rails for a search that has run. */
export function PeopleResults({ query, isCompact }) {
  const [st, setSt] = useState({ query: null, data: null, status: 'loading' })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!query) return undefined
    let cancelled = false
    searchPeople(query)
      .then(data => { if (!cancelled) setSt({ query, data, status: 'ready' }) })
      .catch(() => { if (!cancelled) setSt({ query, data: null, status: 'error' }) })
    return () => { cancelled = true }
  }, [query, retry])

  if (!query) return null
  const status = st.query === query ? st.status : 'loading'
  const w = isCompact ? 100 : 124
  if (status === 'error') {
    return <InlineError message="Couldn’t search characters and people." onRetry={() => { setSt(s => ({ ...s, query: null })); setRetry(r => r + 1) }} style={{ marginBottom: 28 }} />
  }
  if (status === 'loading') {
    return (
      <div style={{ marginBottom: 28 }}>
        <SectionHead title="Characters & People" rune="ᛈ" />
        <TileSkeletons count={isCompact ? 3 : 7} width={w} ratio={1.33} />
      </div>
    )
  }
  const { characters, staff } = st.data
  if (!characters.length && !staff.length) return null
  return (
    <div style={{ marginBottom: isCompact ? 28 : 36, minWidth: 0 }}>
      {characters.length > 0 && (
        <section style={{ marginBottom: 18 }} aria-label="Characters">
          <SectionHead title="Characters" rune="ᛈ" count={characters.length} />
          <Rail label="Characters">
            {characters.map(c => {
              const from = c.media?.nodes?.[0]
              return (
                <PortraitTile key={c.id} width={w} to={characterTo(c.id)} image={c.image?.large || c.image?.medium} name={c.name?.full}
                  sub={from ? titleOf(from) : c.name?.native} />
              )
            })}
          </Rail>
        </section>
      )}
      {staff.length > 0 && (
        <section aria-label="People">
          <SectionHead title="People" rune="ᚨ" count={staff.length} />
          <Rail label="People">
            {staff.map(p => (
              <PortraitTile key={p.id} width={w} to={personTo(p.id)} image={p.image?.large || p.image?.medium} name={p.name?.full}
                sub={(p.primaryOccupations || []).slice(0, 2).join(', ') || p.name?.native} accent={C.aurora} />
            ))}
          </Rail>
        </section>
      )}
    </div>
  )
}

/** Before a search: trending titles and genre shortcuts. */
export function SearchDiscover({ isCompact }) {
  const [st, setSt] = useState({ items: null, status: 'loading' })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let cancelled = false
    // The Dashboard's bundle: usually already cached, so no extra request
    fetchAnimeDashboard()
      .then(d => { if (!cancelled) setSt({ items: (d?.trending || []).slice(0, 16), status: d ? 'ready' : 'error' }) })
      .catch(() => { if (!cancelled) setSt({ items: null, status: 'error' }) })
    return () => { cancelled = true }
  }, [retry])
  const w = isCompact ? 104 : 132

  return (
    <div className="alf-section" style={{ minWidth: 0, marginTop: 8 }}>
      <section aria-label="Trending now" style={{ marginBottom: 32 }}>
        <SectionHead title="Trending now" rune="ᚦ" />
        {st.status === 'error' ? (
          <InlineError message="Couldn’t load what’s trending." onRetry={() => { setSt({ items: null, status: 'loading' }); setRetry(r => r + 1) }} />
        ) : st.status === 'loading' ? (
          <TileSkeletons count={isCompact ? 4 : 8} width={w} />
        ) : (
          <Rail label="Trending now">{st.items.map(m => <MediaTile key={m.id} media={m} width={w} />)}</Rail>
        )}
      </section>

      <section aria-label="Explore by genre">
        <SectionHead title="Explore by genre" rune="ᚷ" />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ANILIST_GENRES.map(g => (
            <Link key={g} to={archiveHref('anime', { genre: g })} className="alf-x-btn" style={{ fontFamily: FONT.display, letterSpacing: '0.1em', textTransform: 'none', fontSize: 12, color: C.text, borderColor: 'rgba(255,255,255,0.14)', background: 'rgba(14,21,38,0.6)' }}>
              {g}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
