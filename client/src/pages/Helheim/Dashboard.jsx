// Helheim's Dashboard: the realms' shared page with its own lists, for all of
// it or for one kind
import { useCallback, useEffect, useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useExplorePicks } from '../../hooks/useExplorePicks'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import { premiere } from '../../components/dashboard/dashData'
import DashView from '../../components/dashboard/DashView'
import { useLiked, useLoad } from '../../components/dashboard/useDashData'
import { useWorkList } from '../../components/profile/useWorkList'
import { tmdbPosterProps } from '../../utils/display'
import { franchiseKeys, scoreWeight } from '../../utils/explorePick'
import { itemKind } from '../../utils/tmdbRules'
import { fetchRecommendations } from '../../utils/tmdbSearch'
import Top10Section from '../TmdbRealm/dashboard/Top10Section'
import { useAiring } from '../TmdbRealm/dashboard/useAiring'
import EntryModal from '../TmdbRealm/EntryModal'
import { itemDate, kindOf, tmdbImg } from '../TmdbRealm/entryShared'
import { useMyList } from '../TmdbRealm/myListStore'
import { GENRE_NAME } from '../TmdbRealm/tmdb'
import { useRealmList } from '../TmdbRealm/useRealmList'
import { helheim } from './realm'
import { isHidden, learn } from './source'
import { Shelf, useShelf } from './Shelf'

const NONE = []
const poster = (item, sizes) => tmdbPosterProps(item.cover, sizes)
const exploreKeys = m => franchiseKeys(m.name || m.title, m.original_name || m.original_title)
const exploreWeight = m => scoreWeight(m.vote_count >= 5 ? m.vote_average * 10 : null)
const toItem = raw => {
  const item = helheim.source.toItem(raw, itemKind(raw))
  return {
    ...item,
    score: raw.vote_count >= 5 ? item.score : null, // a handful of votes says little
    genres: (raw.genre_ids || []).map(id => GENRE_NAME[id]).filter(Boolean).slice(0, 3),
    text: (raw.overview || '').trim(),
    art: raw.backdrop_path ? { src: tmdbImg(raw.backdrop_path, 'w1280') } : { src: tmdbImg(raw.poster_path, 'w500'), isCover: true },
  }
}
const toSoon = raw => { const [year, month, day] = itemDate(raw).split('-').map(Number); return { ...toItem(raw), ...premiere({ year, month, day }) } }
const LOOKS = 14 // recommendations asked about, for each title you liked

export default function Dashboard({ isCompact }) {
  usePageTitle(null)
  const [shown, pick] = useShelf()
  const { freshen } = useMyList()
  useEffect(() => { freshen() }, [freshen])
  return <><Shelf shown={shown} onPick={pick} /><Boxes key={shown.key} shelf={shown} isCompact={isCompact} /></>
}

function Boxes({ shelf: { key, words: all, kinds, source, rails }, isCompact }) {
  const { look, dash, words, STATUS_COLOR } = helheim
  const my = useMyList(), { retry, resolve, find: findEntry } = my
  const state = my.loading ? 'loading' : my.error ? 'error' : 'ready'
  const entries = useMemo(() => my.entries.filter(e => kinds.includes(kindOf(e))), [my.entries, kinds])
  const list = useMemo(() => ({ entries, retry, state }), [entries, retry, state])
  const { find } = useWorkList(useRealmList())

  const loadLiked = useCallback(async seeds => {
    const asked = await Promise.allSettled(seeds.map(e => fetchRecommendations(kindOf(e), e.tmdbId)))
    if (asked.every(r => r.status === 'rejected')) throw asked[0].reason
    const lists = asked.map(r => (r.status === 'fulfilled' ? r.value : []).filter(m => m.poster_path && kinds.includes(itemKind(m))).slice(0, LOOKS))
    await learn(lists.flat().map(m => ({ kind: itemKind(m), id: m.id })))
    return lists.map(l => l.filter(isHidden).map(toItem))
  }, [kinds])

  const trending = useLoad(rails.trending), recent = useLoad(rails.recent), soon = useLoad(rails.soon), pool = useLoad(rails.explore)
  const liked = useLiked({ list, idKey: 'tmdbId', load: loadLiked, find })
  const exclude = useMemo(() => new Set((pool.data || NONE).filter(m => findEntry(itemKind(m), m.id)).map(m => m.id)), [pool.data, findEntry])
  const avoidKeys = useMemo(() => new Set(entries.flatMap(e => franchiseKeys(e.title))), [entries])
  const picks = useExplorePicks({ pool: pool.data, ready: state !== 'loading', known: state !== 'error', memoryKey: `hel:explore:${key}`, exclude, avoidKeys, keysOf: exploreKeys, weightOf: exploreWeight })

  const boxes = {
    trending: useBox(trending, toItem), recent: useBox(recent, toItem), soon: useBox(soon, toSoon), liked,
    explore: {
      ...pool, state: pool.state === 'ready' && !picks.ready ? 'loading' : pool.state, cast: picks.refresh,
      items: useMemo(() => picks.items.map(toItem), [picks.items]),
    },
  }
  const airing = useAiring(entries, state === 'ready')
  return (
    <DashView
      realm="hel" look={look} words={useMemo(() => ({ all, plan: 'Plan to watch', cast: words.refresh, follow: 'votes' }), [all, words])}
      list={list} find={find} boxes={boxes} airing={airing}
      poster={poster} entryPoster={tmdbPosterProps} statusColor={STATUS_COLOR} source={source}
      form={(entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />}
      top10={<DashThemeContext.Provider value={dash}><Top10Section isCompact={isCompact} /></DashThemeContext.Provider>}
    />
  )
}

function useBox({ state, retry, data }, to) {
  const items = useMemo(() => (data || NONE).map(to), [data, to])
  return useMemo(() => ({ state, retry, items }), [state, retry, items])
}
