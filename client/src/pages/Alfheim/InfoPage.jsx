// One anime's page: AniList's title and your own entry, laid out by the
// shared Info page (components/info).
import { useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { detectAnimeFormat, getTitle, getYear, getCover, formatScore, formatStatus, formatSource } from '../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../utils/display'
import { anilistLinks } from '../../utils/whereToWatch'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { anilistDateToString, cleanDescription, orderCharacters, anilistTags, relatedTitles, progressOf } from '../../components/info/infoFormat'
import EntryHistory from '../../components/EntryHistory'
import WhereToWatch from '../../components/WhereToWatch'
import { AniListFranchise } from '../../components/Franchise'
import { C, FORMAT_COLOR } from './theme'
import { ElvenStar } from './ornaments'
import { look } from './look'
import EntryModal from './EntryModal'
import { BusyNote } from './feedback'
import { useAnimeList } from './listStore'
import { STATUS_CONFIG } from './entryShared'
import { characterTo, personTo } from './infoLink'
import { useInfoExtras } from './useAlfheimExtras'
import { EpisodeList, CommunityRecs } from './InfoExtras'
import { pickStaff, formatRuntime } from './info/infoUtil'
import { useAnimeDetail } from './info/useAnimeDetail'
import { useOwnEntry } from './info/useOwnEntry'

const capital = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()

export default function InfoPage({ anilistId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  // The realm's list (for the saga's "in your list" marks)
  const realmList = useAnimeList()
  const listEntries = realmList.status === 'ready' ? realmList.entries : undefined
  // ?id= must be a positive whole number; anything else (missing, "abc",
  // "0") goes straight to the error state instead of loading forever
  const validId = /^[1-9]\d*$/.test(anilistId || '')
  // Episodes, recommendations and voice actor links: one more request, made
  // alongside the title's own
  const extras = useInfoExtras(validId ? anilistId : null)
  const { data, loading, retry } = useAnimeDetail(anilistId, validId)
  // The open form, with the entry captured when it was opened: the live
  // entry goes null if the session ends, and the form must not lose what
  // was typed (or vanish) when it does
  const [modal, setModal] = useState(null)
  // The user's own entry (until the check has finished the page shows
  // neither "Add" nor the entry)
  const { existing, existingReady, lookupFailed, setExisting, fetchExisting, retryLookup } =
    useOwnEntry({ user, authLoading, anilistId, validId })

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
      isCompact={isCompact}
    />
  )

  if (loading) return <InfoSkeleton C={C} note={<BusyNote style={{ marginBottom: 18 }} />} />
  if (!data) return <InfoLost C={C} Emblem={ElvenStar} path="/alfheim" valid={validId} entry={existing} onRetry={retry} onEdit={openModal}>{entryModal}</InfoLost>

  const format = detectAnimeFormat(data)
  const accent = FORMAT_COLOR[format] || C.primary
  const title = getTitle(data)
  const cover = getCover(data)
  const score = formatScore(data.averageScore)
  const titles = [data.title?.english, data.title?.romaji].filter(Boolean)
  const progress = progressOf(existing?.episodes)

  const view = {
    look, accent, title, year: getYear(data),
    art: { src: data.bannerImage || cover, soft: !data.bannerImage },
    cover: cover ? anilistPosterProps(data.coverImage, '268px') : null,
    subtitles: [data.title?.romaji !== title && data.title?.romaji, data.title?.native].filter(Boolean),
    badges: [
      { text: format, color: accent },
      data.status && { text: formatStatus(data.status), live: data.status === 'RELEASING', color: data.status === 'FINISHED' ? undefined : C.primary },
      data.countryOfOrigin && data.countryOfOrigin !== 'JP' && { text: data.countryOfOrigin, color: C.aurora },
    ].filter(Boolean),
    crowd: { from: 'AniList score', score: Number(score) > 0 && score, note: data.favourites > 0 && `${data.favourites.toLocaleString()} favourites` },
    numbers: [
      data.popularity > 0 && { label: 'Members', value: data.popularity.toLocaleString() },
      data.episodes > 0 && { label: 'Episodes', value: data.episodes },
      data.duration > 0 && { label: 'Length', value: formatRuntime(data.duration, format) },
    ].filter(Boolean),
    genres: (data.genres || []).map(g => ({ label: g, to: `/alfheim?${new URLSearchParams({ page: 'Search', genre: g })}` })),
    credits: [{ label: 'Studio', people: (data.studios?.edges || []).filter(e => e.isMain).map(e => ({ name: e.node.name })) }],
    mine: {
      state: lookupFailed ? 'failed' : !existingReady ? 'checking' : existing ? 'in' : 'out',
      entry: existing, status: STATUS_CONFIG[existing?.status], progress: progress && { label: 'Episode', ...progress },
      times: { label: 'Rewatched', count: existing?.rewatchCount }, on: 'Watching on',
      onOpen: () => (user ? openModal() : signIn()), onRetry: retryLookup,
    },
    compareTo: compareWithHref('anime', anilistId),
    trailers: data.trailer?.id && data.trailer.site === 'youtube' ? [{ key: data.trailer.id }] : [],
    synopsis: { text: cleanDescription(data.description) },
    facts: [
      { label: 'Source', value: formatSource(data.source) },
      { label: 'Season', value: data.season && data.seasonYear && `${capital(data.season)} ${data.seasonYear}` },
      { label: 'Started', value: anilistDateToString(data.startDate) },
      { label: 'Ended', value: anilistDateToString(data.endDate) },
    ],
    tags: { label: 'Tags', list: anilistTags(data) },
    where: (
      <WhereToWatch
        theme={C} verb="Watch" links={anilistLinks(data.externalLinks)}
        anime={titles.length ? { titles, year: getYear(data), isMovie: format === 'Movie' } : undefined}
      />
    ),
    parts: <EpisodeList extras={extras} />,
    saga: <AniListFranchise realm="anime" anilistId={Number(anilistId)} theme={C} signedIn={!!user} {...(listEntries ? { entries: listEntries } : {})} />,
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
    history: existing?._id && <EntryHistory realm="anime" entryId={existing._id} theme={C} />,
    recs: <CommunityRecs extras={extras} isCompact={isCompact} />,
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
