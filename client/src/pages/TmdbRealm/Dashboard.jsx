// Midgard's and Jotunheim's Dashboard: the shared page (components/dashboard)
// with TMDB's titles and your list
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
import { itemKey, itemKind, TMDB_RULES } from '../../utils/tmdbRules'
import { fetchRecommendations, fetchTvSlim } from '../../utils/tmdbSearch'
import Top10Section from './dashboard/Top10Section'
import { useAiring } from './dashboard/useAiring'
import EntryModal from './EntryModal'
import { itemDate, kindOf, normKind, tmdbImg } from './entryShared'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'
import { GENRE_NAME, eroticKeys } from './tmdb'
import { useRealmList } from './useRealmList'

const poster = (item, sizes) => tmdbPosterProps(item.cover, sizes)
// Explore: a few titles drawn from a broad pool (utils/explorePick): one per
// franchise, nothing you have or a new season of it, and none again until the
// whole pool has been shown. Kept for the tab.
const exploreKeys = m => franchiseKeys(m.name || m.title, m.original_name || m.original_title)
const exploreWeight = m => scoreWeight(m.vote_count >= 20 ? m.vote_average * 10 : null)
const NONE = []

export default function Dashboard({ isCompact = false }) {
  const { key, name, short, look, dash, words, rails, source, isRealmItem, STATUS_COLOR } = useRealm()
  usePageTitle(name)
  const my = useMyList(), { entries, freshen, resolve, find: findEntry, retry } = my
  useEffect(() => { freshen() }, [freshen])
  const state = my.loading ? 'loading' : !my.signedIn ? 'off' : my.error ? 'error' : 'ready'
  const list = useMemo(() => ({ entries, retry, state }), [entries, retry, state])
  const { find, create } = useWorkList(useRealmList())

  const toItem = useCallback((raw, kind = itemKind(raw)) => {
    const item = source.toItem(raw, kind)
    return {
      ...item,
      score: raw.vote_count >= 5 ? item.score : null, // a handful of votes says little
      genres: (raw.genre_ids || []).map(id => GENRE_NAME[id]).filter(Boolean).slice(0, 3),
      text: (raw.overview || '').trim(),
      art: raw.backdrop_path ? { src: tmdbImg(raw.backdrop_path, 'w1280') } : { src: tmdbImg(raw.poster_path, 'w500'), isCover: true },
    }
  }, [source])
  const loadLiked = useCallback(async seeds => {
    const erotic = await eroticKeys(TMDB_RULES[key])
    const asked = await Promise.allSettled(seeds.map(e => fetchRecommendations(kindOf(e), e.tmdbId)))
    if (asked.every(r => r.status === 'rejected')) throw asked[0].reason
    return asked.map((r, i) => (r.status === 'fulfilled' ? r.value : []).filter(m => m.poster_path && isRealmItem(m) && !erotic.has(itemKey(m))).map(m => toItem(m, normKind(m.media_type || kindOf(seeds[i])))))
  }, [isRealmItem, toItem, key])

  const trending = useLoad(rails.loadTrending), recent = useLoad(rails.loadRecentlyReleased), soon = useLoad(rails.loadComingSoon), pool = useLoad(rails.loadExplore)
  const liked = useLiked({ list, idKey: 'tmdbId', load: loadLiked, find })
  // What you have already (by kind: a film can share a series' id)
  const exclude = useMemo(() => new Set((pool.data || NONE).filter(m => findEntry(itemKind(m), m.id)).map(m => m.id)), [pool.data, findEntry])
  const avoidKeys = useMemo(() => new Set(entries.flatMap(e => franchiseKeys(e.title))), [entries])
  // Waits for your list, so the first draw already leaves it out
  const picks = useExplorePicks({ pool: pool.data, ready: state !== 'loading', known: state !== 'error', memoryKey: `${short}:explore`, exclude, avoidKeys, keysOf: exploreKeys, weightOf: exploreWeight })

  const boxes = {
    trending: useBox(trending, toItem), recent: useBox(recent, toItem), liked,
    soon: useBox(soon, useCallback(raw => {
      const [year, month, day] = itemDate(raw).split('-').map(Number)
      return { ...toItem(raw), ...premiere({ year, month, day }) }
    }, [toItem])),
    explore: {
      ...pool, state: pool.state === 'ready' && !picks.ready ? 'loading' : pool.state, cast: picks.refresh,
      items: useMemo(() => picks.items.map(m => toItem(m)), [picks.items, toItem]),
    },
  }
  const airing = useAiring(entries, state === 'ready')
  // TMDB's lists don't say how many episodes a series has
  const add = useCallback(async ({ part }) => {
    const more = part.tmdbKind === 'tv' ? await fetchTvSlim(part.id).catch(() => null) : null
    return create({ ...part, item: { ...part.item, number_of_episodes: more?.number_of_episodes } })
  }, [create])
  return (
    <DashView
      realm={key} look={look} words={useMemo(() => ({ all: words.all, plan: 'Plan to watch', cast: words.refresh, follow: 'votes' }), [words])}
      list={list} find={find} boxes={boxes} airing={airing}
      poster={poster} entryPoster={tmdbPosterProps} statusColor={STATUS_COLOR} source={source} add={add}
      form={(entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />}
      top10={<DashThemeContext.Provider value={dash}><Top10Section isCompact={isCompact} /></DashThemeContext.Provider>}
    />
  )
}

function useBox({ state, retry, data }, toItem) {
  const items = useMemo(() => (data || NONE).filter(m => m.poster_path).map(m => toItem(m)), [data, toItem])
  return useMemo(() => ({ state, retry, items }), [state, retry, items])
}
