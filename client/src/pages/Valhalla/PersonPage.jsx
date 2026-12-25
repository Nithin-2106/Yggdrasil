// A person (author, artist…): who they are and their manga, which can be
// narrowed to what they wrote or drew. ?page=Person&id=<AniList staff id>
import { useMemo, useState } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import ProfileView from '../../components/profile/ProfileView'
import { ProfileLost, ProfileSkeleton } from '../../components/profile/ProfileStates'
import Works from '../../components/profile/Works'
import { usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { personFacts } from '../../components/profile/anilistFacts'
import { look } from './look'
import { source } from './catalogue'
import { useMangaList } from './listCache'
import { fetchPerson, fetchPersonMedia } from './anilistExtra'
import { visibleMedia, roleGroup, mergeRoles } from './extraUtil'
import TitleCard from './TitleCard'

const ROLES = ['All', 'Story & Art', 'Story', 'Art']
const mediaKey = i => i.media.id

export default function PersonPage({ id, onBack }) {
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading) // the reader's status on each title
  const { status, data, retry } = useProfile(id, fetchPerson)
  const manga = usePages(data?.works, page => fetchPersonMedia(id, page), mediaKey)
  const [role, setRole] = useState('All')
  const p = data?.person
  usePageTitle(p?.name?.full ? `${p.name.full} · Valhalla` : 'Person · Valhalla')
  const about = useMemo(() => parseDescription(p?.description, '/valhalla'), [p?.description])

  if (status === 'loading') return <ProfileSkeleton C={look.C} onBack={onBack} />
  if (status !== 'ready') return <ProfileLost C={look.C} Emblem={look.Emblem} what="person" failed={status === 'error'} onRetry={retry} onBack={onBack} />

  const view = {
    look,
    photos: p.image?.large ? [{ src: p.image.large }] : [],
    name: p.name?.full, native: p.name?.native, others: p.name?.alternative || [],
    favourites: p.favourites,
    facts: personFacts(p, about.facts),
    about: { tokens: about.body, length: about.length },
  }
  // A title's roles merged: "Story" and "Art" make "Story & Art"
  const works = visibleMedia(manga.items, i => i.media).map(({ media, roles }) => {
    const group = mergeRoles(roles.map(roleGroup))
    return { ...source.toItem(media), group, detail: group === 'Other' ? roles[0] || 'Credit' : group }
  })
  const countOf = r => (r === 'All' ? works.length : works.filter(w => w.group === r).length)
  const shown = role === 'All' ? works : works.filter(w => w.group === role)
  const none = manga.items.length
    ? 'Their manga credits are hidden: 18+ titles are off, or they have no cover yet.'
    : 'No manga credits are listed. This person may only work in anime.'

  return (
    <ProfileView view={view} onBack={onBack}>
      <Works
        look={look} title="Manga works" rune="ᚾ" count={works.length} items={shown} Card={TitleCard} pages={manga}
        filters={{ label: 'Show their', value: role, onChange: setRole, options: ROLES.map(r => ({ value: r, label: r, count: countOf(r) })).filter(o => o.value === 'All' || o.count) }}
        empty={!works.length && !manga.hasNext && none}
      />
    </ProfileView>
  )
}
