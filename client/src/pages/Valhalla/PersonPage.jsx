// A person (author, artist…): who they are and their manga, by what they did
// in each. ?page=Person&id=<AniList staff id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileView from '../../components/profile/ProfileView'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import { together, usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { anilistWork, personView } from '../../components/profile/anilistView'
import { look } from './look'
import { source } from './catalogue'
import { fetchPerson, fetchPersonMedia } from './anilistExtra'
import { visibleMedia, roleGroup, mergeRoles } from './extraUtil'
import { AniListBusyNote } from './StatusNotes'
import { useProfileList } from './useProfileList'

const mediaKey = i => i.media.id

export default function PersonPage({ id }) {
  const { status, data, retry } = useProfile(id, fetchPerson)
  const manga = usePages(id, data?.works, fetchPersonMedia, mediaKey)
  const list = useProfileList()
  const p = data?.person
  usePageTitle(p?.name?.full ? `${p.name.full} · Valhalla` : 'Person · Valhalla')
  const about = useMemo(() => parseDescription(p?.description, '/valhalla'), [p?.description])
  const works = useMemo(() => visibleMedia(manga.items, i => i.media).map(({ media, roles }) => anilistWork('manga', media, source.toItem(media), {
    group: mergeRoles(roles.map(roleGroup)), roles: [{ name: roles.join(', ') || 'Credit' }], length: media.chapters,
  })), [manga.items])

  if (status === 'loading') return <InfoSkeleton look={look} what="person" note={<AniListBusyNote style={{ marginBottom: 18 }} />} />
  if (status !== 'ready') return <InfoLost look={look} what="person" path="/valhalla" valid={status === 'error'} onRetry={retry} />

  const view = {
    ...personView(p, about),
    look, works, unit: 'Ch.',
    none: manga.items.length
      ? 'Their manga credits are hidden: 18+ titles are off, or they have no cover yet.'
      : 'No manga credits are listed. This person may only work in anime.',
    rest: together(manga),
  }
  return <ProfileView view={view} list={list} />
}
