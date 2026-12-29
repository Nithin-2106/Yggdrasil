// One manga's page: AniList's title, MangaUpdates' release ledger and your own
// entry, laid out by the shared Info page (components/info).
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchMangaDetail, detectMangaType, getTitle, getYear, getCover, formatScore, formatStatus } from '../../utils/anilistSearch'
import { anilistPosterProps } from '../../utils/display'
import { anilistLinks } from '../../utils/whereToWatch'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { anilistDateToString, cleanDescription, orderCharacters, anilistTags, relatedTitles, howMany, votes } from '../../components/info/infoFormat'
import { hasEnded } from '../../components/info/progress'
import { useProgress } from '../../components/info/useProgress'
import { storyHref } from '../../components/featureTheme'
import { timesOf } from '../../components/mylist/listModel'
import { hasStory } from '../../components/story/anilistStory'
import { storyList } from '../../components/story/storyList'
import { C, TYPE_COLOR } from './theme'
import { look } from './look'
import EntryModal from './EntryModal'
import { AniListBusyNote } from './StatusNotes'
import { STATUS_CONFIG } from './entryStatus'
import { apiPosterProps, infoPath, pagePath } from './links'
import { resolveEntryId, upsertCachedEntry, useMangaList } from './listCache'
import { announce } from './realmToast'
import ReleaseLedger from './info/ReleaseLedger'
import { useInfoEntry } from './info/useInfoEntry'
import { useRecs } from './info/useRecs'

const MAKERS = ['Story', 'Art', 'Story & Art', 'Original Story', 'Character Design', 'Original Character Design']
const COUNTRY = { JP: 'Japan', KR: 'South Korea', CN: 'China', TW: 'Taiwan', HK: 'Hong Kong' }
const personTo = id => `${pagePath('Person')}&id=${id}`

export default function InfoPage({ anilistId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  // Only a positive whole number is an AniList id; anything else (missing,
  // "abc") goes straight to the failed-to-load view instead of a skeleton
  // that never ends or a random title.
  const numericId = /^[1-9]\d{0,9}$/.test(String(anilistId ?? '')) ? Number(anilistId) : null

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  // The open form with the entry it was opened for: kept as it was, so the
  // form (and what was typed) survives the session ending while it is open
  const [modal, setModal] = useState(null)
  const [attempt, setAttempt] = useState(0)

  // Loads the shared list too, for a link opened straight to this page
  const { manga } = useMangaList(user, authLoading)
  const { existing, entryChecked, lookupFailed, setExisting, fetchExisting } =
    useInfoEntry({ user, authLoading, anilistId, numericId, attempt })

  // Your list may not have loaded yet, so the page's own copy is changed too
  const list = useMemo(() => ({
    ...storyList({ api: '/api/media/manga', upsert: entry => { upsertCachedEntry(entry); setExisting(entry) }, idOf: resolveEntryId }),
    toast: announce,
  }), [setExisting])
  const type = data && detectMangaType(data), ongoing = data?.status === 'RELEASING'
  const progress = useProgress(data && { counter: 'chapters', active: 'Reading', total: data.chapters, ongoing: !hasEnded(data.status), unit: 'Chapter' }, existing, list)
  const recs = useRecs(data?.id ?? null)

  // The shell keys this page by id, so a new title always starts afresh
  useEffect(() => {
    if (!numericId) return undefined
    let live = true
    fetchMangaDetail(numericId)
      .catch(err => { if (live) console.error('InfoPage fetch error:', err); return null })
      .then(d => { if (live) { setData(d); setLoading(false) } })
    return () => { live = false }
  }, [numericId, attempt])

  usePageTitle(data ? `${getTitle(data)} · Valhalla` : 'Valhalla')

  const closeModal = useCallback(() => setModal(null), [])
  const openModal = () => setModal({ entry: existing })
  const entryModal = modal && (data || modal.entry) && (
    <EntryModal
      mangaData={data}
      existingEntry={modal.entry}
      onClose={closeModal}
      onSaved={saved => { setModal(null); if (saved?._id) setExisting(saved); else fetchExisting() }}
      onDeleted={() => { setModal(null); setExisting(null) }}
      onFoundExisting={setExisting}
    />
  )

  if (numericId && loading) return <InfoSkeleton look={look} note={<AniListBusyNote style={{ marginBottom: 18 }} />} />
  if (!data) return (
    <InfoLost look={look} path="/valhalla" valid={!!numericId && data !== false} entry={existing} onRetry={() => { setLoading(true); setAttempt(a => a + 1) }} onEdit={openModal}>{entryModal}</InfoLost>
  )

  const title = getTitle(data), cover = getCover(data), score = formatScore(data.averageScore)
  // Unnamed people are left out (AniList sometimes has no name for one)
  const staff = (data.staff?.edges || []).filter(e => e?.node?.name?.full && MAKERS.includes((e.role || '').replace(/\s*\(.*\)\s*$/, ''))).slice(0, 8)
  const links = anilistLinks(data.externalLinks)

  const view = {
    look, realm: 'manga', title, accent: TYPE_COLOR[type] || C.primary,
    art: { src: data.bannerImage || cover, soft: !data.bannerImage },
    cover: cover ? (data.coverImage?.large ? anilistPosterProps(data.coverImage, '232px') : { src: cover }) : null,
    subtitles: [data.title?.romaji, data.title?.native],
    meta: [type, getYear(data) && String(getYear(data)), howMany(data.chapters, 'chapter'), ongoing && { text: formatStatus(data.status), live: true }],
    crowd: { from: 'AniList', score: Number(score) > 0 && score },
    mine: {
      state: lookupFailed ? 'failed' : !entryChecked ? 'checking' : existing ? 'in' : 'out',
      entry: existing, status: STATUS_CONFIG[existing?.status], progress,
      times: { label: 'Read', count: existing && timesOf(existing) }, on: 'Reading on',
      onOpen: () => (user ? openModal() : navigate('/profile', { state: { from: location.pathname + location.search } })), onRetry: fetchExisting,
    },
    compareTo: compareWithHref('manga', data.id ?? numericId),
    storyTo: hasStory({ ...data, type: 'MANGA' }) && storyHref('manga', data.id ?? numericId),
    synopsis: { text: cleanDescription(data.description) },
    genres: (data.genres || []).map(g => ({ label: g, to: `/valhalla?${new URLSearchParams({ page: 'Search', genre: g })}` })),
    tags: anilistTags(data),
    facts: [
      { label: 'Type', value: data.format === 'ONE_SHOT' ? `${type}, one shot` : type },
      { label: 'Status', value: formatStatus(data.status) },
      { label: 'Chapters', value: data.chapters },
      { label: 'Volumes', value: data.volumes },
      { label: 'Started', value: anilistDateToString(data.startDate) },
      { label: 'Ended', value: anilistDateToString(data.endDate) },
      { label: 'By', people: staff.map(e => ({ name: e.node.name.full, role: e.role, to: e.node.id && personTo(e.node.id) })) },
      { label: 'Country', value: COUNTRY[data.countryOfOrigin] || data.countryOfOrigin },
      { label: 'Readers', value: data.popularity > 0 && data.popularity.toLocaleString() },
      { label: 'Favourites', value: data.favourites > 0 && data.favourites.toLocaleString() },
    ],
    where: links.length > 0 && { links, verb: 'read' },
    releases: <ReleaseLedger media={data} />,
    people: [
      {
        title: 'Characters', rune: 'ᛗ',
        // Manga characters have no voice actors: the native name sits underneath
        items: orderCharacters(data).map(({ node, role }, i) => ({
          key: `${node?.id}-${i}`, image: node?.image?.large, name: node?.name?.full || node?.name?.native || 'Unknown', sub: node?.name?.full && node?.name?.native,
          main: role === 'MAIN', to: node?.id && `${pagePath('Character')}&id=${node.id}`,
        })),
      },
      { title: 'Staff', rune: 'ᚾ', items: staff.map(({ node, role }, i) => ({ key: `${node.id}-${i}`, image: node.image?.large, name: node.name.full, sub: role, to: node.id && personTo(node.id) })) },
    ],
    related: relatedTitles(data),
    recs: {
      ...recs,
      items: recs.items.map(({ media, rating }) => {
        const status = manga.find(m => Number(m.anilistId) === media.id)?.status
        return {
          key: media.id, to: infoPath(media.id), cover: apiPosterProps(media, '150px'), title: getTitle(media), sub: media.startDate?.year && String(media.startDate.year),
          ...votes(rating, 'reader'), listed: status && { text: status, color: STATUS_CONFIG[status]?.color },
        }
      }),
    },
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
