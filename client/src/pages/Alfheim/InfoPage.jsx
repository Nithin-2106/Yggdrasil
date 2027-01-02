// One anime's page: AniList's title and your own entry, laid out by the
// shared Info page (components/info).
import { useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { detectAnimeFormat, getTitle, getYear, getCover, formatScore, formatStatus, formatSource } from '../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../utils/display'
import { anilistLinks } from '../../utils/whereToWatch'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import Episodes from '../../components/info/Episodes'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { hasEnded } from '../../components/info/progress'
import { useProgress } from '../../components/info/useProgress'
import { anilistDateToString, cleanDescription, orderCharacters, anilistTags, relatedTitles, howMany, votes } from '../../components/info/infoFormat'
import { storyHref } from '../../components/featureTheme'
import { timesOf } from '../../components/mylist/listModel'
import { hasStory } from '../../components/story/anilistStory'
import { storyList } from '../../components/story/storyList'
import { C, FORMAT_COLOR } from './theme'
import { look } from './look'
import EntryModal from './EntryModal'
import { BusyNote } from './feedback'
import { STATUS_CONFIG } from './entryShared'
import { characterTo, infoTo, personTo } from './infoLink'
import { resolveId, showUndo, upsertEntry, useAnimeList } from './listStore'
import { useInfoExtras } from './useAlfheimExtras'
import { titleOf, yearOf } from './extrasUtil'
import { pickStaff, formatRuntime, episodeRows } from './info/infoUtil'
import { useAnimeDetail } from './info/useAnimeDetail'
import { useOwnEntry } from './info/useOwnEntry'

const capital = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
const myList = { ...storyList({ api: '/api/media/anime', upsert: upsertEntry, idOf: resolveId }), toast: showUndo }

export default function InfoPage({ anilistId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  // ?id= must be a positive whole number; anything else (missing, "abc",
  // "0") goes straight to the error state instead of loading forever
  const validId = /^[1-9]\d*$/.test(anilistId || '')
  // Episodes, recommendations and voice actor links: one more request, made
  // alongside the title's own
  const extras = useInfoExtras(validId ? anilistId : null)
  const { data, loading, retry } = useAnimeDetail(anilistId, validId)
  const { byAnilistId } = useAnimeList()
  const [now] = useState(() => Date.now())
  // The open form, with the entry captured when it was opened: the live
  // entry goes null if the session ends, and the form must not lose what
  // was typed (or vanish) when it does
  const [modal, setModal] = useState(null)
  // The user's own entry (until the check has finished the page shows
  // neither "Add" nor the entry)
  const { existing, existingReady, lookupFailed, setExisting, fetchExisting, retryLookup } =
    useOwnEntry({ user, authLoading, anilistId, validId })
  const format = data && detectAnimeFormat(data), isFilm = format === 'Movie'
  const airing = data?.status === 'RELEASING'
  const progress = useProgress(data && !isFilm && { counter: 'episodes', active: 'Watching', total: data.episodes, ongoing: !hasEnded(data.status), unit: 'Episode' }, existing, myList)

  usePageTitle(data ? `${getTitle(data)} · Alfheim` : 'Alfheim')

  const closeModal = useCallback(() => setModal(null), [])
  const openModal = () => setModal({ entry: existing })
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  // Use the saved entry the API sends back; refetch only when it doesn't
  const handleSaved = saved => {
    setModal(null)
    if (saved && saved._id) setExisting(saved)
    else fetchExisting()
  }

  // Keyed by the entry captured on open, so live changes never remount it
  const entryModal = modal && (
    <EntryModal
      key={modal.entry?._id ?? 'new'}
      animeData={data}
      existingEntry={modal.entry}
      onClose={closeModal}
      onSaved={handleSaved}
      onDeleted={() => { setModal(null); setExisting(null) }}
      // Saving as new hit "already in your list": the modal switches to
      // the stored entry and the page follows it
      onFoundExisting={setExisting}
    />
  )

  if (loading) return <InfoSkeleton look={look} note={<BusyNote style={{ marginBottom: 18 }} />} />
  if (!data) return <InfoLost look={look} path="/alfheim" valid={validId && data !== false} entry={existing} onRetry={retry} onEdit={openModal}>{entryModal}</InfoLost>

  const title = getTitle(data), cover = getCover(data), score = formatScore(data.averageScore)
  const titles = [data.title?.english, data.title?.romaji].filter(Boolean)
  const rows = isFilm ? [] : episodeRows(extras.data, now, data.episodes)
  const upTo = existing?.status === 'Completed' ? Infinity : Number(existing?.episodes?.current) || 0
  const aired = airing && rows.find(r => !r.out)

  const view = {
    look, realm: 'anime', title, accent: FORMAT_COLOR[format] || C.primary,
    art: { src: data.bannerImage || cover, soft: !data.bannerImage },
    cover: cover ? anilistPosterProps(data.coverImage, '232px') : null,
    subtitles: [data.title?.romaji, data.title?.native],
    meta: [`Anime ${format.toLowerCase().replace('ova', 'OVA')}`, getYear(data) && String(getYear(data)), !isFilm && howMany(data.episodes, 'episode'), airing && { text: formatStatus(data.status), live: true }],
    crowd: { from: 'AniList', score: Number(score) > 0 && score },
    ratings: { kind: 'anime', id: data.id, title, whole: ['TV', 'TV_SHORT', 'ONA'].includes(data.format), uid: user ? String(user.id ?? user._id) : null, signIn },
    mine: {
      state: lookupFailed ? 'failed' : !existingReady ? 'checking' : existing ? 'in' : 'out',
      entry: existing, status: STATUS_CONFIG[existing?.status], progress,
      times: { label: 'Watched', count: existing && timesOf(existing) }, on: 'Watching on',
      onOpen: () => (user ? openModal() : signIn()), onRetry: retryLookup,
    },
    compareTo: compareWithHref('anime', anilistId),
    storyTo: hasStory({ ...data, type: 'ANIME' }) && storyHref('anime', anilistId),
    trailers: data.trailer?.id && data.trailer.site === 'youtube' ? [{ key: data.trailer.id }] : [],
    synopsis: { text: cleanDescription(data.description) },
    genres: (data.genres || []).map(g => ({ label: g, to: `/alfheim?${new URLSearchParams({ page: 'Search', genre: g })}` })),
    tags: anilistTags(data),
    facts: [
      { label: 'Type', value: { TV: 'TV series', TV_SHORT: 'TV short' }[data.format] || format },
      { label: 'Status', value: formatStatus(data.status) },
      { label: 'Episodes', value: data.episodes },
      { label: 'Length', value: formatRuntime(data.duration, format) },
      { label: 'Next episode', value: aired && `Episode ${aired.n}, ${aired.day}` },
      { label: 'Season', value: data.season && data.seasonYear && `${capital(data.season)} ${data.seasonYear}` },
      { label: 'Started', value: anilistDateToString(data.startDate) },
      { label: 'Ended', value: anilistDateToString(data.endDate) },
      { label: 'Source', value: formatSource(data.source) },
      { label: 'Studio', people: (data.studios?.edges || []).filter(e => e.isMain).map(e => ({ name: e.node.name })) },
      { label: 'Country', value: data.countryOfOrigin !== 'JP' && data.countryOfOrigin },
      { label: 'Members', value: data.popularity > 0 && data.popularity.toLocaleString() },
      { label: 'Favourites', value: data.favourites > 0 && data.favourites.toLocaleString() },
    ],
    where: { links: anilistLinks(data.externalLinks), anime: titles.length ? { titles, year: getYear(data), isMovie: isFilm } : undefined },
    episodes: rows.length > 0 && {
      count: rows.length,
      render: props => (
        <Episodes
          {...props} look={look} list={rows} count={rows.length} upTo={upTo} tracking={!!existing}
          onMark={progress && ((n, watched) => progress.goTo({ season: 0, at: watched ? n - 1 : n }))}
          note={extras.data.scheduleCut && 'AniList lists more aired episodes than shown here.'}
        />
      ),
    },
    people: [
      {
        title: 'Characters', rune: 'ᛗ',
        items: orderCharacters(data).map(({ node, role, voiceActors }, i) => {
          const actor = voiceActors?.[0]?.name?.full, actorId = extras.data?.vaByChar?.[node?.id]
          return {
            key: `${node?.id}-${i}`, image: node?.image?.large, name: node?.name?.full, main: role === 'MAIN', to: node?.id && characterTo(node.id),
            sub: actor, subTo: actor && actorId && personTo(actorId), subLabel: `Voice actor: ${actor}`,
          }
        }),
      },
      { title: 'Staff', rune: 'ᚾ', items: pickStaff(data).map(({ node, role }, i) => ({ key: `${node?.id}-${i}`, image: node?.image?.large, name: node?.name?.full, sub: role, to: node?.id && personTo(node.id) })) },
    ],
    related: relatedTitles(data),
    recs: {
      state: extras.status === 'idle' ? 'ready' : extras.status, onRetry: extras.retry,
      items: (extras.data?.recommendations || []).map(({ media, rating }) => {
        const status = byAnilistId.get(media.id)?.status
        return {
          key: media.id, to: infoTo(media.id), cover: anilistPosterProps(media.coverImage, '150px'), title: titleOf(media), sub: yearOf(media) && String(yearOf(media)),
          ...votes(rating, 'viewer'), listed: status && { text: status, color: STATUS_CONFIG[status]?.color },
        }
      }),
    },
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
