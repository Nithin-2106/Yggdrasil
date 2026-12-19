// Franchise view on an Info page: every season, film, OVA and spin-off, in
// release order, with your progress through the whole thing.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { fetchFranchise, franchiseProgress, FORMAT_LABEL, RELATION_LABEL } from '../utils/franchise'
import { themeVars, REALM_META, infoHref } from './featureTheme'
import { I } from './FeatureIcons'
import './Features.css'

/**
 * The display part, for any source. items: [{ key, title, cover, href,
 * badge, meta, isSelf, mine: { label, done } | null (not in your list) |
 * undefined (signed out: no label) }]. cross: same shape.
 */
export function FranchiseView({ theme, title = 'The whole saga', items, cross = [], crossLabel, progress, loading }) {
  if (loading) {
    return (
      <section className="yf yf-panel" style={themeVars(theme)} aria-busy="true" aria-label={title}>
        <div className="yf-panel-h"><span className="yf-rune" aria-hidden="true">{I.layers}</span><div><h2 className="yf-title">{title}</h2><p className="yf-sub">Tracing the branches…</p></div></div>
        <div className="yf-rail">{[0, 1, 2, 3].map(i => <span key={i} className="yf-skel" />)}</div>
      </section>
    )
  }
  if ((!items || items.length < 2) && !cross.length) return null
  return (
    <section className="yf yf-panel" style={themeVars(theme)} aria-label={title}>
      <div className="yf-panel-h">
        <span className="yf-rune" aria-hidden="true">{I.layers}</span>
        <div>
          <h2 className="yf-title">{title}</h2>
          {items?.length > 1 && <p className="yf-sub">{items.length} parts in release order</p>}
        </div>
      </div>
      {progress && progress.total > 1 && (
        <div className="yf-progress">
          <div className="yf-progress-bar" aria-hidden="true"><span style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} /></div>
          <span className="yf-progress-t"><b>{progress.done}</b> of {progress.total} done{progress.tracked > progress.done ? ` · ${progress.tracked - progress.done} more in your list` : ''}</span>
        </div>
      )}
      {items?.length > 1 && <Rail items={items} />}
      {cross.length > 0 && (
        <>
          <p className="yf-note" style={{ marginTop: 4 }}>{crossLabel}</p>
          <Rail items={cross} />
        </>
      )}
    </section>
  )
}

function Rail({ items }) {
  return (
    <div className="yf-rail">
      {items.map(it => {
        const inner = (
          <>
            <span className="yf-card-cover">
              {it.cover ? <img src={it.cover} alt="" loading="lazy" decoding="async" /> : null}
              {it.badge && <span className="yf-card-badge">{it.badge}</span>}
              {it.mine !== undefined && <span className={`yf-card-mine${it.mine ? (it.mine.done ? ' is-done' : '') : ' is-none'}`}>{it.mine ? it.mine.label : 'Not in your list'}</span>}
            </span>
            <span className="yf-card-t">{it.title}</span>
            {it.meta && <span className="yf-card-m">{it.meta}</span>}
          </>
        )
        const cls = `yf-card${it.isSelf ? ' is-self' : ''}`
        return it.href && !it.isSelf
          ? <Link key={it.key} to={it.href} className={cls}>{inner}</Link>
          : <div key={it.key} className={cls} aria-current={it.isSelf ? 'page' : undefined}>{inner}</div>
      })}
    </div>
  )
}

// Lists are fetched once per page view (the offline layer keeps a copy).
const listCache = new Map()
if (typeof window !== 'undefined') {
  for (const ev of ['ygg:list-changed', 'ygg:saved', 'ygg:account-changed']) window.addEventListener(ev, () => listCache.clear())
}
function loadList(realm) {
  if (!listCache.has(realm)) {
    listCache.set(realm, axios.get(`/api/media/${realm}`).then(r => (Array.isArray(r.data) ? r.data : [])).catch(() => { listCache.delete(realm); return [] }))
    setTimeout(() => listCache.delete(realm), 60000)
  }
  return listCache.get(realm)
}

const mineOf = (realm, e) => {
  if (!e) return null
  const total = e.episodes?.total ?? e.chapters?.total
  const cur = e.episodes?.current ?? e.chapters?.current ?? 0
  const short = REALM_META[realm]?.short || ''
  if (e.status === 'Completed') return { label: 'Completed', done: true }
  if (e.status === REALM_META[realm]?.active) return { label: total ? `${short.toUpperCase()} ${cur}/${total}` : `${short.toUpperCase()} ${cur}`, done: false }
  return { label: e.status, done: false }
}

/**
 * AniList-based franchise for Alfheim (realm 'anime') and Valhalla ('manga').
 * entries: the realm's list if the page has it (else it is fetched).
 * signedIn: false skips list lookups.
 */
export function AniListFranchise({ realm, anilistId, theme, entries, signedIn = true }) {
  const [data, setData] = useState(undefined)
  const [mine, setMine] = useState(entries || null)
  const [crossMine, setCrossMine] = useState(null)
  const other = realm === 'anime' ? 'manga' : 'anime'

  useEffect(() => {
    let live = true
    setData(undefined)
    fetchFranchise(anilistId).then(d => { if (live) setData(d) }).catch(() => { if (live) setData(null) })
    return () => { live = false }
  }, [anilistId])

  useEffect(() => { if (entries) setMine(entries) }, [entries])
  useEffect(() => {
    if (entries || !signedIn) return undefined
    let live = true
    loadList(realm).then(l => { if (live) setMine(l) })
    return () => { live = false }
  }, [realm, entries, signedIn])
  useEffect(() => {
    if (!signedIn || !data?.cross?.length) return undefined
    let live = true
    loadList(other).then(l => { if (live) setCrossMine(l) })
    return () => { live = false }
  }, [other, data, signedIn])

  const byId = useMemo(() => new Map((mine || []).filter(e => e.anilistId != null).map(e => [Number(e.anilistId), e])), [mine])
  const crossById = useMemo(() => new Map((crossMine || []).filter(e => e.anilistId != null).map(e => [Number(e.anilistId), e])), [crossMine])

  if (data === undefined) return <FranchiseView theme={theme} loading />
  if (!data) return null

  const unit = it => (it.type === 'MANGA' ? (it.chapters ? `${it.chapters} ch` : '') : (it.episodes && it.format !== 'MOVIE' ? `${it.episodes} eps` : ''))
  const shape = (rlm, map) => it => ({
    key: it.id,
    title: it.title,
    cover: it.cover,
    href: infoHref(rlm, it.id),
    isSelf: it.isSelf,
    badge: it.isSelf ? 'You are here' : (RELATION_LABEL[it.relation] || ''),
    meta: [FORMAT_LABEL[it.format] || it.format, it.year, unit(it)].filter(Boolean).join(' · '),
    mine: signedIn ? mineOf(rlm, map.get(it.id)) : undefined,
  })
  const items = data.items.map(shape(realm, byId))
  const cross = data.cross.map(shape(other, crossById))
  const progress = signedIn ? franchiseProgress(data.items, id => byId.get(id)?.status) : null
  const otherName = REALM_META[other].name
  return (
    <FranchiseView
      theme={theme}
      items={items}
      cross={cross}
      progress={progress}
      crossLabel={realm === 'anime' ? `The story in ${otherName} (manga):` : `On screen in ${otherName} (anime):`}
    />
  )
}
