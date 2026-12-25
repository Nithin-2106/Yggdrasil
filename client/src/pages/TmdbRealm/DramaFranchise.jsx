// "The whole saga" on the Info page, drawn by the shared FranchiseView:
//   a film in a TMDB collection shows every film of it in release order,
//   with your status on each; a series with more than one season shows its
//   seasons, marked done up to the one you're on.
// Renders nothing when there is only one part.
import { useEffect, useMemo, useState } from 'react'
import { FranchiseView } from '../../components/Franchise'
import { infoHref } from '../../components/featureTheme'
import { tmdbImg, itemTitle, itemYear, episodeProgress, localDay } from './entryShared'
import { fetchCollection, sortParts } from './dramaGaps'
import { useRealm } from './realmContext'

// Your entry as the small label on a film's card
function filmMine(entry) {
  if (!entry) return null
  if (entry.status === 'Completed') return { label: 'Completed', done: true }
  return { label: entry.status, done: false }
}

function FilmSaga({ data, signedIn, findEntry }) {
  const { C, key: realmKey, words } = useRealm()
  const colId = data.belongs_to_collection?.id ?? null
  // undefined: loading; null: failed or none
  const [col, setCol] = useState(undefined)

  useEffect(() => {
    if (colId == null) return undefined
    let live = true
    fetchCollection(colId)
      .then(c => { if (live) setCol(c) })
      .catch(() => { if (live) setCol(null) })
    return () => { live = false }
  }, [colId])

  const parts = useMemo(() => sortParts(col?.parts), [col])
  if (colId == null || col === null) return null
  if (col === undefined) return <FranchiseView theme={C} title={data.belongs_to_collection?.name || 'The whole saga'} loading />

  const today = localDay()
  const mineList = parts.map(p => (signedIn ? findEntry('movie', p.id) : null))
  const tracked = mineList.filter(Boolean).length
  const done = mineList.filter(e => e?.status === 'Completed').length
  const items = parts.map((p, i) => {
    const entry = mineList[i]
    const isSelf = Number(p.id) === Number(data.id)
    const date = p.release_date || ''
    return {
      key: p.id,
      title: itemTitle(p),
      cover: tmdbImg(p.poster_path, 'w185'),
      href: infoHref(realmKey, p.id, 'movie'),
      isSelf,
      badge: isSelf ? 'You are here' : (!date || date > today ? 'Not out yet' : ''),
      meta: [words.film, itemYear(p)].filter(Boolean).join(' · '),
      mine: signedIn ? filmMine(entry) : undefined,
    }
  })
  return (
    <FranchiseView
      theme={C}
      title={col.name || data.belongs_to_collection?.name || 'The whole saga'}
      items={items}
      progress={signedIn ? { done, tracked, total: items.length } : null}
    />
  )
}

function SeriesSeasons({ data, entry, signedIn }) {
  const { C } = useRealm()
  const seasons = (data.seasons || [])
    .filter(s => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number)
  if (seasons.length < 2) return null

  const finished = entry?.status === 'Completed'
  const lastSeason = seasons[seasons.length - 1].season_number
  const current = Math.min(Number(entry?.season?.current) || 0, lastSeason)
  // When you finished, the seasons out at that point (as far as you tracked).
  const finishedUpTo = Math.max(current, Number(entry?.season?.total) || 0) || lastSeason
  const today = localDay()
  const ep = episodeProgress(entry?.episodes)
  // With no season set, your episodes count across the whole show
  const items = seasons.map((s, at) => {
    const n = s.season_number
    const length = Number(s.episode_count) || 0
    const before = seasons.slice(0, at).reduce((sum, x) => sum + (Number(x.episode_count) || 0), 0)
    const seen = current ? 0 : Math.max(0, Math.min(length, ep.current - before))
    const here = !current && ep.current >= before && ep.current < before + length
    const aired = s.air_date ? s.air_date <= today : s.episode_count > 0 // undated: only if it has episodes
    let mine = signedIn ? null : undefined
    if (signedIn && entry) {
      if (!aired) mine = { label: 'Not out yet', done: false }
      else if (finished) mine = n <= finishedUpTo ? { label: 'Watched', done: true } : { label: 'New since', done: false }
      else if (current && n < current) mine = { label: 'Watched', done: true }
      else if (current && n === current) {
        mine = { label: entry.status === 'Watching' ? (ep.hasTotal ? `EPS ${ep.current}/${ep.total}` : `EPS ${ep.current}`) : entry.status, done: false }
      } else if (current && n > current) mine = { label: 'Still ahead', done: false }
      else if (!current && ep.current > 0) {
        if (length && seen >= length) mine = { label: 'Watched', done: true }
        else mine = { label: here ? (entry.status === 'Watching' ? `EPS ${seen}/${length}` : entry.status) : 'Still ahead', done: false }
      }
      else mine = { label: entry.status, done: false }
    }
    const year = s.air_date ? s.air_date.slice(0, 4) : ''
    return {
      key: s.id ?? n,
      title: s.name || `Season ${n}`,
      cover: tmdbImg(s.poster_path, 'w185') || tmdbImg(data.poster_path, 'w185'),
      badge: current && n === current && !finished ? 'You’re here' : '',
      meta: [`S${n}`, s.episode_count ? `${s.episode_count} eps` : '', year].filter(Boolean).join(' · '),
      mine,
    }
  })
  const done = items.filter(it => it.mine?.done).length
  return (
    <FranchiseView
      theme={C}
      title="Every season"
      items={items}
      progress={signedIn && entry ? { done, tracked: done, total: items.length } : null}
    />
  )
}

/** kind: 'tv' | 'movie'; data: the Info page's TMDB details. */
export default function DramaFranchise({ data, kind, entry, signedIn, findEntry }) {
  if (!data) return null
  return kind === 'movie'
    ? <FilmSaga data={data} signedIn={signedIn} findEntry={findEntry} />
    : <SeriesSeasons data={data} entry={entry} signedIn={signedIn} />
}
