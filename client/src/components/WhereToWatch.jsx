// "Where to watch" on an Info page: services in your country (TMDB watch
// providers, data by JustWatch) and the title's official links from AniList.
import { useEffect, useId, useMemo, useState } from 'react'
import { useRegion, regionName, providerGroups, fetchProviders, findAnimeOnTmdb } from '../utils/whereToWatch'
import { safeHttpUrl } from '../utils/safeUrl'
import { themeVars } from './featureTheme'
import { I } from './FeatureIcons'
import './Features.css'

/**
 * Give one of:
 *   tmdb={{ kind: 'tv' | 'movie', id }}               a TMDB title (Midgard)
 *   anime={{ titles: [..], year, isMovie }}           looked up on TMDB (Alfheim)
 * plus optional links: AniList official links (anilistLinks()).
 * verb: 'Watch' or 'Read'.
 */
export default function WhereToWatch({ theme, tmdb, anime, links = [], verb = 'Watch' }) {
  const id = useId()
  const [region, setRegion] = useRegion()
  const [results, setResults] = useState(undefined) // undefined loading, null none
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
  const safeLinks = links.map(l => ({ ...l, url: safeHttpUrl(l.url) })).filter(l => l.url)

  if (results === undefined && !safeLinks.length) {
    return (
      <section className="yf yf-panel" style={themeVars(theme)} aria-busy="true" aria-label={`Where to ${verb.toLowerCase()}`}>
        <div className="yf-panel-h"><span className="yf-rune" aria-hidden="true">{I.tv}</span><div><h2 className="yf-title">Where to {verb.toLowerCase()}</h2><p className="yf-sub">Looking for services…</p></div></div>
      </section>
    )
  }
  const hasProviders = results && Object.keys(results).length > 0
  if (!hasProviders && !safeLinks.length) return null

  const regionList = regions.includes(region) ? regions : [region, ...regions]
  return (
    <section className="yf yf-panel" style={themeVars(theme)} aria-labelledby={`${id}-t`}>
      <div className="yf-panel-h">
        <span className="yf-rune" aria-hidden="true">{I.tv}</span>
        <div>
          <h2 className="yf-title" id={`${id}-t`}>Where to {verb.toLowerCase()}</h2>
          {hasProviders && <p className="yf-sub">In {regionName(region)}</p>}
        </div>
      </div>

      {hasProviders && (
        groups.length ? (
          <div className="yf-ww-groups">
            {groups.map(g => (
              <div key={g.key} className="yf-ww-group">
                <span>{g.label}</span>
                <div className="yf-ww-list">
                  {g.items.map(p => (
                    link
                      ? <a key={p.id} className="yf-ww-item" href={safeHttpUrl(link)} target="_blank" rel="noopener noreferrer" title={`${p.name}: see the offer on TMDB`}>{p.logo && <img src={p.logo} alt="" loading="lazy" />}<span>{p.name}</span></a>
                      : <span key={p.id} className="yf-ww-item">{p.logo && <img src={p.logo} alt="" loading="lazy" />}<span>{p.name}</span></span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="yf-empty">Not on any service in {regionName(region)} that TMDB knows of. Try another country below.</p>
        )
      )}

      {safeLinks.length > 0 && (
        <div className="yf-ww-group">
          <span>Official</span>
          <div className="yf-ww-list">
            {safeLinks.map(l => (
              <a key={l.url} className={`yf-ww-item${l.icon ? '' : ' is-text'}`} href={l.url} target="_blank" rel="noopener noreferrer">
                {l.icon
                  ? <span className="yf-ww-dot" style={{ background: l.color || 'var(--yf-surface-2)' }}><img src={l.icon} alt="" loading="lazy" style={{ width: 20, height: 20, borderRadius: 4 }} /></span>
                  : null}
                <span>{l.name}{l.language ? ` · ${l.language}` : ''}</span>
                {I.external}
              </a>
            ))}
          </div>
        </div>
      )}

      {hasProviders && (
        <div className="yf-ww-foot">
          <label className="yf-note" htmlFor={`${id}-r`}>Country</label>
          <select id={`${id}-r`} className="yf-select" value={region} onChange={e => setRegion(e.target.value)}>
            {regionList.map(r => <option key={r} value={r}>{regionName(r)}{results?.[r] ? '' : ' (none)'}</option>)}
          </select>
          <span className="yf-note" style={{ marginLeft: 'auto' }}>Services data from JustWatch, via TMDB</span>
        </div>
      )}
    </section>
  )
}
