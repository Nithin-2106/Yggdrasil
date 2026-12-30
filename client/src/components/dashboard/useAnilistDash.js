// The AniList side of the Dashboard, for Alfheim and Valhalla: everything but
// your own list comes from one request (utils/anilistAnimeSearch.js,
// utils/anilistSearch.js), kept for a few hours.
import { useMemo } from 'react'
import { useExplorePicks } from '../../hooks/useExplorePicks'
import { anilistPosterProps } from '../../utils/display'
import { franchiseKeys, scoreWeight } from '../../utils/explorePick'
import { plainText } from '../../utils/preview'
import { premiere, toCome } from './dashData'
import { useLiked, useLoad } from './useDashData'

export const anilistPoster = (item, sizes) => anilistPosterProps(item.cover, sizes)

/** AniList's media as the Dashboard shows them. */
export const anilistItem = source => m => {
  const cover = m.coverImage?.extraLarge || m.coverImage?.large
  return {
    ...source.toItem(m), genres: (m.genres || []).slice(0, 3), text: plainText(m.description),
    art: m.bannerImage ? { src: m.bannerImage } : { src: cover, isCover: true },
  }
}

const today = () => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() } }
const SEASON = { WINTER: 'Winter', SPRING: 'Spring', SUMMER: 'Summer', FALL: 'Fall' }
const seasonOf = m => (m.season && m.seasonYear ? `${SEASON[m.season]} ${m.seasonYear}` : '')

// Explore: a few titles drawn from a broad pool (utils/explorePick): one per
// franchise, nothing you have or a sequel of it, and none again until the
// whole pool has been shown. Kept for the tab.
const exploreKeys = m => franchiseKeys(m.title?.english, m.title?.romaji)
const exploreWeight = m => scoreWeight(m.averageScore)

/**
 * fetchBoard   resolves { trending, recent, soon, explore }, null when unreachable
 * toItem       anilistItem(the realm's source)
 * loadLiked    see useLiked
 * list         { state: 'off' | 'loading' | 'error' | 'ready', entries, standIn (see the realm's list) }
 * find         a title's entry in your list
 * memoryKey    where this tab remembers Explore's draw
 */
export function useAnilistDash({ fetchBoard, toItem, loadLiked, list, find, memoryKey }) {
  const { state, data, retry } = useLoad(fetchBoard)
  const { entries } = list
  const shown = useMemo(() => ({
    trending: (data?.trending || []).map(toItem),
    recent: (data?.recent || []).map(toItem),
    soon: toCome((data?.soon || []).map(m => ({ ...toItem(m), start: m.startDate, ...premiere(m.startDate, seasonOf(m)) })), today()),
  }), [data, toItem])

  const exclude = useMemo(() => new Set(entries.map(e => Number(e.anilistId)).filter(Boolean)), [entries])
  const avoidKeys = useMemo(() => new Set(entries.flatMap(e => franchiseKeys(e.title))), [entries])
  const picks = useExplorePicks({
    pool: data?.explore || null,
    // Waits for your list, so the first draw already leaves it out
    ready: list.state !== 'loading', known: list.state !== 'error' && !list.standIn,
    memoryKey, exclude, avoidKeys, keysOf: exploreKeys, weightOf: exploreWeight,
  })
  const explore = useMemo(() => picks.items.map(toItem), [picks.items, toItem])
  const liked = useLiked({ list, idKey: 'anilistId', load: loadLiked, find })
  // The same objects until something in them changes, so a box is drawn again only then
  const boxes = useMemo(() => {
    const box = items => ({ state, retry, items })
    return { trending: box(shown.trending), recent: box(shown.recent), soon: box(shown.soon) }
  }, [state, retry, shown])
  const drawn = state === 'ready' && !picks.ready ? 'loading' : state, { refresh } = picks
  return { ...boxes, liked, explore: useMemo(() => ({ state: drawn, retry, items: explore, cast: refresh }), [drawn, retry, explore, refresh]) }
}
