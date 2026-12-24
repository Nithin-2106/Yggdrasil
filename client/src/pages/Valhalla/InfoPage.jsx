// One manga's page: AniList's title, MangaUpdates' release ledger and your own
// entry, laid out by the shared Info page (components/info).
import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchMangaDetail, detectMangaType, getTitle, getYear, getCover, formatScore, formatStatus } from '../../utils/anilistSearch'
import { anilistPosterProps } from '../../utils/display'
import { anilistLinks } from '../../utils/whereToWatch'
import { compareWithHref } from '../../utils/compare'
import InfoView from '../../components/info/InfoView'
import { InfoSkeleton, InfoLost } from '../../components/info/InfoStates'
import { anilistDateToString, cleanDescription, orderCharacters, anilistTags, relatedTitles, progressOf } from '../../components/info/infoFormat'
import EntryHistory from '../../components/EntryHistory'
import WhereToWatch from '../../components/WhereToWatch'
import { AniListFranchise } from '../../components/Franchise'
import { C, TYPE_COLOR } from './theme'
import { ShieldEmblem } from './ornaments'
import { look } from './look'
import EntryModal from './EntryModal'
import { AniListBusyNote } from './StatusNotes'
import { STATUS_CONFIG } from './entryStatus'
import { pagePath } from './links'
import { useMangaList } from './listCache'
import CommunityRecs from './CommunityRecs'
import ReleaseLedger from './info/ReleaseLedger'
import { useInfoEntry } from './info/useInfoEntry'

const MAKERS = ['Story', 'Art', 'Story & Art', 'Original Story', 'Character Design', 'Original Character Design']
const COUNTRY = { JP: 'Japan', KR: 'South Korea', CN: 'China', TW: 'Taiwan' }
const personTo = id => `${pagePath('Person')}&id=${id}`

export default function InfoPage({ anilistId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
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
  useMangaList(user, authLoading)
  const { existing, entryChecked, lookupFailed, setExisting, fetchExisting, cachedList } =
    useInfoEntry({ user, authLoading, anilistId, numericId, attempt })

  // The shell keys this page by id, so a new title always starts afresh
  useEffect(() => {
    if (!numericId) return undefined
    window.scrollTo({ top: 0, behavior: 'instant' })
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
      isCompact={isCompact}
    />
  )

  if (numericId && loading) return <InfoSkeleton C={C} note={<AniListBusyNote style={{ marginBottom: 18 }} />} />
  if (!data) return (
    <InfoLost C={C} Emblem={ShieldEmblem} path="/valhalla" valid={!!numericId} entry={existing} onRetry={() => { setLoading(true); setAttempt(a => a + 1) }} onEdit={openModal}>{entryModal}</InfoLost>
  )

  const type = detectMangaType(data)
  const accent = TYPE_COLOR[type] || C.primary
  const title = getTitle(data)
  const cover = getCover(data)
  const score = formatScore(data.averageScore)
  const progress = progressOf(existing?.chapters)
  // Unnamed people are left out (AniList sometimes has no name for one)
  const staff = (data.staff?.edges || []).filter(e => e?.node?.name?.full && MAKERS.includes(e.role)).slice(0, 8)
  const links = anilistLinks(data.externalLinks)

  const view = {
    look, accent, title, year: getYear(data),
    art: { src: data.bannerImage || cover, soft: !data.bannerImage },
    cover: cover ? (data.coverImage?.large ? anilistPosterProps(data.coverImage, '268px') : { src: cover }) : null,
    subtitles: [data.title?.romaji !== title && data.title?.romaji, data.title?.native].filter(Boolean),
    badges: [
      { text: type, color: accent },
      data.status && { text: formatStatus(data.status), live: data.status === 'RELEASING', color: data.status === 'FINISHED' ? undefined : C.primary },
    ].filter(Boolean),
    crowd: { from: 'AniList score', score: Number(score) > 0 && score, note: data.favourites > 0 && `${data.favourites.toLocaleString()} favourites` },
    numbers: [
      data.popularity > 0 && { label: 'Readers', value: data.popularity.toLocaleString() },
      data.chapters > 0 && { label: 'Chapters', value: data.chapters },
      data.volumes > 0 && { label: 'Volumes', value: data.volumes },
    ].filter(Boolean),
    genres: (data.genres || []).map(g => ({ label: g, to: `/valhalla?${new URLSearchParams({ page: 'Search', genre: g })}` })),
    credits: [{ label: 'By', people: staff.map(e => ({ name: e.node.name.full, role: e.role, to: e.node.id && personTo(e.node.id) })) }],
    mine: {
      state: lookupFailed ? 'failed' : !entryChecked ? 'checking' : existing ? 'in' : 'out',
      entry: existing, status: STATUS_CONFIG[existing?.status], progress: progress && { label: 'Chapter', ...progress },
      times: { label: 'Reread', count: existing?.rereadCount }, on: 'Reading on',
      onOpen: () => (user ? openModal() : navigate('/profile', { state: { from: location.pathname + location.search } })), onRetry: fetchExisting,
    },
    compareTo: compareWithHref('manga', data.id ?? numericId),
    synopsis: { text: cleanDescription(data.description) },
    facts: [
      { label: 'Format', value: data.format === 'ONE_SHOT' ? 'One shot' : null },
      { label: 'Country', value: COUNTRY[data.countryOfOrigin] || data.countryOfOrigin },
      { label: 'Started', value: anilistDateToString(data.startDate) },
      { label: 'Ended', value: anilistDateToString(data.endDate) },
    ],
    tags: { label: 'Tags', list: anilistTags(data) },
    where: links.length > 0 && <WhereToWatch theme={C} links={links} verb="Read" />,
    parts: <ReleaseLedger media={data} isCompact={isCompact} />,
    saga: <AniListFranchise realm="manga" anilistId={data.id ?? anilistId} theme={C} entries={user ? cachedList || undefined : undefined} signedIn={!!user} />,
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
    history: existing?._id && <EntryHistory realm="manga" entryId={existing._id} theme={C} />,
    recs: <CommunityRecs anilistId={data.id ?? numericId} isCompact={isCompact} />,
  }
  return <InfoView view={view}>{entryModal}</InfoView>
}
