// A character: who they are and the manga they appear in.
// ?page=Character&id=<AniList character id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileView from '../../components/profile/ProfileView'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import { together, usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { anilistWork, characterView, formatGroup, roleName } from '../../components/profile/anilistView'
import { look } from './look'
import { source } from './catalogue'
import { fetchCharacter, fetchCharacterMedia } from './anilistExtra'
import { visibleMedia } from './extraUtil'
import { AniListBusyNote } from './StatusNotes'
import { useProfileList } from './useProfileList'

const mediaKey = i => i.media.id

export default function CharacterPage({ id }) {
  const { status, data, retry } = useProfile(id, fetchCharacter)
  const manga = usePages(id, data?.works, fetchCharacterMedia, mediaKey)
  const list = useProfileList()
  const ch = data?.character
  usePageTitle(ch?.name?.full ? `${ch.name.full} · Valhalla` : 'Character · Valhalla')
  const about = useMemo(() => parseDescription(ch?.description, '/valhalla'), [ch?.description])
  const works = useMemo(() => visibleMedia(manga.items, i => i.media).map(({ media, role }) => anilistWork('manga', media, source.toItem(media), {
    group: formatGroup(media), roles: [{ name: roleName(role) }], length: media.chapters,
  })), [manga.items])

  if (status === 'loading') return <InfoSkeleton look={look} what="character" note={<AniListBusyNote style={{ marginBottom: 18 }} />} />
  if (status !== 'ready') return <InfoLost look={look} what="character" path="/valhalla" valid={status === 'error'} onRetry={retry} />

  const view = {
    ...characterView(ch, about, manga.next ? null : works),
    look, works, unit: 'Ch.',
    none: manga.items.length
      ? 'Their manga appearances are hidden: 18+ titles are off, or they have no cover yet.'
      : 'No manga appearances are listed. This character may only appear in anime.',
    rest: together(manga),
  }
  return <ProfileView view={view} list={list} />
}
