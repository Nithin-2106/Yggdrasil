// "Where to watch" on a title's page: services in your country (TMDB watch
// providers, data by JustWatch) and the title's official links from AniList.
import { useEffect, useId, useMemo, useState } from 'react'
import { useRegion, regionName, providerGroups, fetchProviders, findAnimeOnTmdb } from '../../utils/whereToWatch'
import { safeHttpUrl } from '../../utils/safeUrl'
import { Card } from './Carving'
import { serviceRows } from './infoFormat'

const FEW = 6

/**
 * Give one of:
 *   tmdb={{ kind: 'tv' | 'movie', id }}               a TMDB title
 *   anime={{ titles: [..], year, isMovie }}           looked up on TMDB (Alfheim)
 * plus optional links: AniList official links (anilistLinks()).
 * verb: 'watch' or 'read'.
 */
export default function WhereToWatch({ look, tmdb, anime, links = [], verb = 'watch' }) {
  const id = useId()
  const [region, setRegion] = useRegion()
  const [results, setResults] = useState(undefined) // undefined loading, null none
  const [all, setAll] = useState(false)
  const tmdbKey = tmdb ? `${tmdb.kind}:${tmdb.id}` : ''
  const animeKey = anime ? `${(anime.titles || []).join('|')}:${anime.year || ''}:${anime.isMovie ? 1 : 0}` : ''

  useEffect(() => {
    let live = true
    setResults(undefined)
    const run = async () => {
      let target = tmdb?.id ? { kind: tmdb.kind, id: tmdb.id } : null
      if (!target && anime) target = await findAnimeOnTmdb(anime).catch(() => null)
      if (!target) return null
      return fetchProviders(target.kind, target.id)
    }
    if (!tmdbKey && !animeKey) { setResults(null); return undefined }
    run().then(r => { if (live) setResults(r || null) }).catch(() => { if (live) setResults(null) })
    return () => { live = false }
  }, [tmdbKey, animeKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const { groups, regions, link } = useMemo(() => providerGroups(results || {}, region), [results, region])
  const rows = serviceRows(groups, safeHttpUrl(link), links.map(l => ({ ...l, url: safeHttpUrl(l.url) })).filter(l => l.url))
  const loading = results === undefined
  const hasProviders = !loading && results && Object.keys(results).length > 0
  if (!loading && !hasProviders && !rows.length) return null

  const more = rows.length > FEW + 1 // never a button for just one
  const shown = all || !more ? rows : rows.slice(0, FEW)
  const regionList = regions.includes(region) ? regions : [region, ...regions]
  return (
    <Card look={look} title={`Where to ${verb}`} rune="ᚢ" aria-busy={loading || undefined}>
      {!rows.length && <p className="ip-note">{loading ? 'Looking for services…' : `Not on any service in ${regionName(region)} that TMDB knows of. Try another country.`}</p>}
      {rows.length > 0 && (
        <ul className="ip-where">
          {shown.map(r => {
            const inside = <>{r.logo ? <img src={r.logo} alt="" loading="lazy" /> : <i aria-hidden="true">{r.name[0]}</i>}<span><span>{r.name}</span><small>{r.how}</small></span></>
            return <li key={r.key}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.official ? undefined : `${r.name}: see the offer on TMDB`}>{inside}</a> : <div>{inside}</div>}</li>
          })}
        </ul>
      )}
      {more && <button type="button" className="ip-link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `${rows.length - FEW} more`}</button>}
      {hasProviders && (
        <div className="ip-region">
          <label htmlFor={id}>Country</label>
          <select id={id} className="ip-pick" value={region} onChange={e => setRegion(e.target.value)}>
            {regionList.map(r => <option key={r} value={r}>{regionName(r)}{results[r] ? '' : ' (none)'}</option>)}
          </select>
          From JustWatch, via TMDB
        </div>
      )}
    </Card>
  )
}
