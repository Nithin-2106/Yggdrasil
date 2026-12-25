// One title's page in Midgard and Jotunheim: TMDB's series or film and your
// own entry, laid out by the shared Info page (components/info).
import { useIsCompact } from '../../hooks/useMediaQuery'
import { tmdbPosterProps } from '../../utils/display'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import Section from '../../components/info/Section'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { progressOf } from '../../components/info/infoFormat'
import EntryHistory from '../../components/EntryHistory'
import WhereToWatch from '../../components/WhereToWatch'
import EntryModal from './EntryModal'
import EpisodeList from './EpisodeList'
import { storyHref } from '../../components/featureTheme'
import { hasStory } from './tmdbStory'
import InfoRecommendations from './InfoRecommendations'
import ImageGrid from './info/ImageGrid'
import { archiveGenre } from './archiveSource'
import { personPath } from './tmdb'
import { useRealm } from './realmContext'
import { useInfoPage } from './info/useInfoPage'
import { IMG_BASE } from './entryShared'
import { isValidTmdbId, playableVideos, isTrailer, formatAirDate, filmRuntime } from './info/infoData'

const firstOf = people => people.filter((p, i, all) => all.findIndex(x => x.id === p.id) === i).slice(0, 3)
const named = people => people.map(p => ({ name: p.name, to: p.id && personPath(p.id) }))

// The shell passes the TMDB id from the URL (?id=) and the kind (&kind=movie
// for a film; a series otherwise).
export default function InfoPage({ tmdbId, kind = 'tv' }) {
  const { C, key: realmKey, path, look, rules, STATUS_CONFIG, Emblem, detectType, typeColor, typeLabel } = useRealm()
  const validId = isValidTmdbId(tmdbId)
  const isFilm = kind === 'movie'
  const isCompact = useIsCompact()
  const {
    myList, user, signIn, data, credits, images, videos, keywords, loading, missing, origSynopsis,
    entryKnown, myEntry, retry, lookupFailed, retryLookup,
    showModal, modalEntry, openModal, closeModal, handleConflict, handleSaved, handleDeleted,
  } = useInfoPage({ tmdbId, kind, validId })

  const entryModal = showModal && (data || modalEntry) && (
    <EntryModal
      key={modalEntry?._id || 'new'}
      tmdbData={data}
      existingEntry={myList.resolve(modalEntry)}
      kind={kind}
      onConflict={data ? handleConflict : undefined}
      onClose={closeModal}
      onSaved={saved => handleSaved(saved, data?.id ?? tmdbId)}
      onDeleted={handleDeleted}
     
    />
  )

  if (validId && loading) return <InfoSkeleton C={C} />
  if (!data) return <InfoLost C={C} Emblem={Emblem} path={path} valid={validId && !missing} entry={myEntry} onRetry={retry} onEdit={openModal}>{entryModal}</InfoLost>

  const type = detectType(data)
  const accent = typeColor(type)
  const title = data.name || data.original_name
  const score = data.vote_average ? data.vote_average.toFixed(1) : null
  const progress = isFilm ? null : progressOf(myEntry?.episodes)
  const season = Number(myEntry?.season?.current) > 0 && Number(myEntry?.season?.total) > 1 ? myEntry.season.current : null
  const live = ['Returning Series', 'In Production'].includes(data.status)
  const synopsis = (data.overview || '').trim()
  const next = !isFilm && data.next_episode_to_air
  const length = isFilm ? filmRuntime(data.runtime) : data.episode_run_time?.[0] && `${data.episode_run_time[0]}m/ep`
  const videoList = playableVideos(videos?.results)
  const pictures = [['Backdrops', 'backdrop', images?.backdrops || []], ['Posters', 'poster', images?.posters || []]].filter(([, , list]) => list.length)

  const view = {
    look, accent, title, year: data.first_air_date?.split('-')[0],
    // Faded behind the hero: w780 is plenty on phones, w1280 on wide screens
    art: data.backdrop_path ? { src: `${IMG_BASE}/${isCompact ? 'w780' : 'w1280'}${data.backdrop_path}` } : { src: data.poster_path && `${IMG_BASE}/w500${data.poster_path}`, soft: true },
    cover: data.poster_path ? tmdbPosterProps(data.poster_path, '268px') : null,
    subtitles: data.original_name && data.original_name !== title ? [data.original_name] : [],
    badges: [
      { text: typeLabel(type), color: accent },
      data.status && { text: data.status, live, color: live ? C.primary : undefined },
    ].filter(Boolean),
    crowd: { from: 'TMDB score', score: Number(score) > 0 && score, note: data.vote_count > 0 && `${data.vote_count.toLocaleString()} votes` },
    numbers: [
      data.number_of_seasons > 0 && { label: 'Seasons', value: data.number_of_seasons },
      data.number_of_episodes > 0 && { label: 'Episodes', value: data.number_of_episodes },
      length && { label: 'Length', value: length },
    ].filter(Boolean),
    genres: (data.genres || []).map(g => {
      const ours = archiveGenre(g.name, rules)
      return { label: g.name, to: ours && `${path}?${new URLSearchParams({ page: 'Search', genre: ours })}` }
    }),
    credits: [
      isFilm
        ? { label: 'Directed by', people: named(firstOf((credits?.crew || []).filter(c => c.job === 'Director'))) }
        : { label: 'Created by', people: named((data.created_by || []).slice(0, 3)) },
      { label: isFilm ? 'Studio' : 'Network', people: (data.networks || []).map(n => ({ name: n.name })) },
    ],
    mine: {
      state: lookupFailed ? 'failed' : !entryKnown ? 'checking' : myEntry ? 'in' : 'out',
      entry: myEntry, status: STATUS_CONFIG[myEntry?.status], progress: progress && { label: season ? `Season ${season}, episode` : 'Episode', ...progress },
      times: { label: 'Rewatched', count: myEntry?.rewatchCount }, on: 'Watching on',
      onOpen: () => (user ? openModal() : signIn()), onRetry: retryLookup,
    },
    compareTo: compareWithHref(realmKey, data.id, isFilm ? 'movie' : 'tv'),
    storyTo: hasStory(data, kind) && storyHref(realmKey, data.id, isFilm ? 'movie' : 'tv'),
    // Only when TMDB lists a trailer or teaser, not for clips alone
    trailers: videoList.some(isTrailer) ? videoList.map(v => ({ key: v.key, name: v.name })) : [],
    synopsis: synopsis ? { text: synopsis } : origSynopsis,
    facts: [
      { label: isFilm ? 'Released' : 'First aired', value: formatAirDate(data.first_air_date) },
      { label: 'Last aired', value: !isFilm && formatAirDate(data.last_air_date) },
      { label: 'Next episode', value: next?.air_date && `Episode ${next.episode_number}, ${formatAirDate(next.air_date)}` },
    ],
    tags: { label: 'Tags', list: keywords.map(k => ({ name: k.name })) },
    where: <WhereToWatch theme={C} tmdb={{ kind: isFilm ? 'movie' : 'tv', id: data.id }} verb="Watch" />,
    parts: !isFilm && <EpisodeList tvId={data.id} seasons={data.seasons || []} entry={myEntry} isCompact={isCompact} />,
    people: [{
      title: 'Cast', rune: 'ᛗ',
      items: (credits?.cast || []).map((p, i) => ({ key: `${p.id}-${i}`, image: p.profile_path && `${IMG_BASE}/w185${p.profile_path}`, name: p.name, sub: p.character, to: p.id != null && personPath(p.id) })),
    }],
    images: pictures.length > 0 && (
      <Section look={look} title="Images" rune="ᛒ" count={pictures.reduce((n, [, , list]) => n + list.length, 0)}>
        <div className="nf-pics">{pictures.map(([label, shape, list]) => <div key={shape}><h4>{label}</h4><ImageGrid images={list} type={shape} isCompact={isCompact} /></div>)}</div>
      </Section>
    ),
    history: myEntry?._id && <EntryHistory realm={realmKey} entryId={myEntry._id} theme={C} />,
    recs: <InfoRecommendations items={data.recommendations?.results} kind={isFilm ? 'movie' : 'tv'} isCompact={isCompact} />,
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
