// One title's page in Midgard and Jotunheim: TMDB's series or film and your
// own entry, laid out by the shared Info page (components/info).
import { useMemo } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { tmdbPosterProps } from '../../utils/display'
import { useLegendIds } from '../../utils/legends'
import { useAuth } from '../../context/AuthContext'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { howMany } from '../../components/info/infoFormat'
import { useProgress } from '../../components/info/useProgress'
import EntryModal from './EntryModal'
import EpisodeList from './EpisodeList'
import { storyHref } from '../../components/featureTheme'
import { timesOf } from '../../components/mylist/listModel'
import { storyList } from '../../components/story/storyList'
import { countedSeasons, hasStory } from './tmdbStory'
import { archiveGenre } from './archiveSource'
import { personPath } from './tmdb'
import { useRealm } from './realmContext'
import { useInfoPage } from './info/useInfoPage'
import { IMG_BASE, infoPath, itemTitle, itemYear } from './entryShared'
import { isValidTmdbId, playableVideos, isTrailer, formatAirDate, filmRuntime } from './info/infoData'

const firstOf = people => people.filter((p, i, all) => all.findIndex(x => x.id === p.id) === i).slice(0, 3)
/** TMDB's pictures, small for the page and large for the viewer (the originals only on very wide screens) */
const pictures = (list, thumb, large) => (list || []).map(p => ({ thumb: `${IMG_BASE}/${thumb}${p.file_path}`, large: `${IMG_BASE}/${window.innerWidth > 1600 ? 'original' : large}${p.file_path}` }))
const named = people => people.map(p => ({ name: p.name, to: p.id && personPath(p.id) }))

// The shell passes the TMDB id from the URL (?id=) and the kind (&kind=movie
// for a film; a series otherwise).
export default function InfoPage({ tmdbId, kind = 'tv' }) {
  const { key: realmKey, path, API, look, rules, STATUS_CONFIG, detectType, typeColor, typeLabel, isRealmItem, words } = useRealm()
  const validId = isValidTmdbId(tmdbId)
  const isFilm = kind === 'movie'
  const isCompact = useIsCompact(), legends = useLegendIds(useAuth().user)
  const {
    myList, user, signIn, data, credits, images, videos, keywords, loading, missing, origSynopsis,
    entryKnown, myEntry, retry, lookupFailed, retryLookup,
    setExisting, showModal, modalEntry, openModal, closeModal, handleSaved, handleDeleted,
  } = useInfoPage({ tmdbId, kind, validId })

  const { seasons, ongoing } = useMemo(() => (data && !isFilm ? countedSeasons(data, realmKey) : { seasons: [], ongoing: false }), [data, isFilm, realmKey])
  // Your list may not have loaded yet, so the page's own copy is changed too
  const list = {
    ...storyList({ api: API, upsert: entry => { myList.upsert(entry); setExisting(entry) }, idOf: entry => myList.resolve(entry)._id }),
    toast: myList.showUndo,
  }
  const progress = useProgress(data && !isFilm && { counter: 'episodes', active: 'Watching', total: data.number_of_episodes, ongoing, seasons, unit: 'Episode' }, myEntry, list)

  const entryModal = showModal && (data || modalEntry) && (
    <EntryModal
      key={modalEntry?._id || 'new'}
      tmdbData={data}
      existingEntry={myList.resolve(modalEntry)}
      kind={kind}
      onFoundExisting={setExisting}
      onClose={closeModal}
      onSaved={saved => handleSaved(saved, data?.id ?? tmdbId)}
      onDeleted={handleDeleted}
    />
  )

  if (validId && loading) return <InfoSkeleton look={look} />
  if (!data) return <InfoLost look={look} path={path} valid={validId && !missing} entry={myEntry} onRetry={retry} onEdit={openModal}>{entryModal}</InfoLost>

  const type = detectType(data)
  const title = data.name || data.original_name
  const score = data.vote_average ? data.vote_average.toFixed(1) : null
  const live = ['Returning Series', 'In Production'].includes(data.status)
  const kindWord = isFilm ? words.film : 'Series'
  const length = isFilm ? filmRuntime(data.runtime) : data.episode_run_time?.[0] && `${data.episode_run_time[0]}m/ep`
  const synopsis = (data.overview || '').trim()
  const next = !isFilm && data.next_episode_to_air
  const videoList = playableVideos(videos?.results)
  const specials = !isFilm && (data.seasons || []).some(s => s.season_number === 0 && s.episode_count > 0)
  const seen = new Set()

  const view = {
    look, realm: realmKey, title, accent: typeColor(type),
    // Faded behind the top: w780 is plenty on phones, w1280 on wide screens
    art: data.backdrop_path ? { src: `${IMG_BASE}/${isCompact ? 'w780' : 'w1280'}${data.backdrop_path}` } : { src: data.poster_path && `${IMG_BASE}/w500${data.poster_path}`, soft: true },
    cover: data.poster_path ? tmdbPosterProps(data.poster_path, '232px') : null,
    subtitles: [data.original_name],
    meta: [typeLabel(type), kindWord !== typeLabel(type) && kindWord, data.first_air_date?.split('-')[0], isFilm ? length : howMany(data.number_of_episodes, 'episode'), live && { text: data.status, live }],
    crowd: { from: 'TMDB', score: Number(score) > 0 && score, votes: data.vote_count },
    // (not Helheim's: its titles stay between you and TMDB)
    ratings: { drama: 'mdl', screen: 'rt' }[realmKey] && {
      kind: isFilm ? 'movie' : 'tv', id: data.id, title, beside: { drama: 'mdl', screen: 'rt' }[realmKey], uid: user ? String(user.id ?? user._id) : null, signIn,
    },
    mine: {
      state: lookupFailed ? 'failed' : !entryKnown ? 'checking' : myEntry ? 'in' : 'out',
      entry: myEntry, status: STATUS_CONFIG[myEntry?.status], progress,
      times: { label: 'Watched', count: myEntry && timesOf(myEntry) }, on: 'Watching on',
      onOpen: () => (user ? openModal() : signIn()), onRetry: retryLookup,
    },
    compareTo: compareWithHref(realmKey, data.id, isFilm ? 'movie' : 'tv'),
    storyTo: hasStory(data, kind) && storyHref(realmKey, data.id, isFilm ? 'movie' : 'tv'),
    // Only when TMDB lists a trailer or teaser, not for clips alone
    trailers: videoList.some(isTrailer) ? videoList.map(v => ({ key: v.key, name: v.name })) : [],
    synopsis: synopsis ? { text: synopsis } : origSynopsis,
    genres: (data.genres || []).map(g => {
      const ours = archiveGenre(g.name, rules)
      return { label: g.name, to: ours && `${path}?${new URLSearchParams({ page: 'Search', genre: ours })}` }
    }),
    tags: keywords.map(k => ({ name: k.name })),
    facts: [
      { label: 'Type', value: kindWord === typeLabel(type) ? kindWord : `${typeLabel(type)} ${kindWord.toLowerCase()}` },
      { label: 'Status', value: data.status },
      { label: 'Seasons', value: data.number_of_seasons },
      { label: 'Episodes', value: data.number_of_episodes },
      { label: 'Length', value: length },
      { label: 'Next episode', value: next?.air_date && `Episode ${next.episode_number}, ${formatAirDate(next.air_date)}` },
      { label: isFilm ? 'Released' : 'First aired', value: formatAirDate(data.first_air_date) },
      { label: 'Last aired', value: !isFilm && formatAirDate(data.last_air_date) },
      isFilm
        ? { label: 'Director', people: named(firstOf((credits?.crew || []).filter(c => c.job === 'Director'))) }
        : { label: 'Created by', people: named((data.created_by || []).slice(0, 3)) },
      { label: isFilm ? 'Studio' : 'Network', people: (data.networks || []).map(n => ({ name: n.name })) },
    ],
    where: { tmdb: { kind: isFilm ? 'movie' : 'tv', id: data.id } },
    episodes: !isFilm && (seasons.length > 0 || specials) && {
      count: data.number_of_episodes,
      render: props => <EpisodeList {...props} tvId={data.id} seasons={seasons} specials={specials} total={data.number_of_episodes} entry={myEntry} progress={progress} />,
    },
    people: [{
      title: 'Cast', rune: 'ᛗ',
      items: (credits?.cast || []).map((p, i) => ({ key: `${p.id}-${i}`, image: p.profile_path && `${IMG_BASE}/w185${p.profile_path}`, name: p.name, sub: p.character, to: p.id != null && personPath(p.id), legend: !!legends[p.id] })),
    }],
    photos: [
      { title: 'Photos', rune: 'ᛒ', images: pictures(images?.backdrops, 'w300', 'w1280') },
      { title: 'Posters', rune: 'ᛈ', poster: true, images: pictures(images?.posters, 'w342', 'w780') },
    ].filter(g => g.images.length),
    // TMDB's own recommendations, kept to what the realm shows
    recs: {
      state: 'ready',
      items: (data.recommendations?.results || []).map(it => ({ it, k: ['movie', 'tv'].includes(it.media_type) ? it.media_type : kind }))
        .filter(({ it, k }) => !seen.has(`${k}:${it.id}`) && seen.add(`${k}:${it.id}`) && isRealmItem(it)).slice(0, 20)
        .map(({ it, k }) => {
          const status = myList.find(k, it.id)?.status
          return {
            key: `${k}:${it.id}`, to: infoPath(it.id, k), cover: it.poster_path && tmdbPosterProps(it.poster_path, '150px'), title: itemTitle(it), sub: itemYear(it) && String(itemYear(it)),
            corner: it.vote_average > 0 && `★ ${it.vote_average.toFixed(1)}`, label: it.vote_average > 0 && `scored ${it.vote_average.toFixed(1)} on TMDB`,
            listed: status && { text: status, color: STATUS_CONFIG[status]?.color },
          }
        }),
    },
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
