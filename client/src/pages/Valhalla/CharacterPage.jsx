// A character: who they are and the manga they appear in.
// ?page=Character&id=<AniList character id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import ProfileView from '../../components/profile/ProfileView'
import { ProfileLost, ProfileSkeleton } from '../../components/profile/ProfileStates'
import Works from '../../components/profile/Works'
import { usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { characterFacts } from '../../components/profile/anilistFacts'
import { look } from './look'
import { source } from './catalogue'
import { useMangaList } from './listCache'
import { fetchCharacter, fetchCharacterMedia } from './anilistExtra'
import { visibleMedia } from './extraUtil'
import TitleCard from './TitleCard'

const ROLE_LABEL = { MAIN: 'Main', SUPPORTING: 'Supporting', BACKGROUND: 'Background' }
const mediaKey = i => i.media.id

export default function CharacterPage({ id, onBack }) {
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading) // the reader's status on each appearance
  const { status, data, retry } = useProfile(id, fetchCharacter)
  const manga = usePages(data?.works, page => fetchCharacterMedia(id, page), mediaKey)
  const ch = data?.character
  usePageTitle(ch?.name?.full ? `${ch.name.full} · Valhalla` : 'Character · Valhalla')
  const about = useMemo(() => parseDescription(ch?.description, '/valhalla'), [ch?.description])

  if (status === 'loading') return <ProfileSkeleton C={look.C} onBack={onBack} />
  if (status !== 'ready') return <ProfileLost C={look.C} Emblem={look.Emblem} what="character" failed={status === 'error'} onRetry={retry} onBack={onBack} />

  const view = {
    look,
    photos: ch.image?.large ? [{ src: ch.image.large }] : [],
    name: ch.name?.full, native: ch.name?.native, others: ch.name?.alternative || [],
    spoilerNames: (ch.name?.alternativeSpoiler || []).filter(Boolean),
    favourites: ch.favourites,
    facts: characterFacts(ch, about.facts),
    about: { tokens: about.body, length: about.length },
  }
  const works = visibleMedia(manga.items, i => i.media).map(({ media, role }) => ({ ...source.toItem(media), detail: ROLE_LABEL[role] || 'Appears' }))
  const none = manga.items.length
    ? 'Their manga appearances are hidden: 18+ titles are off, or they have no cover yet.'
    : 'No manga appearances are listed. This character may only appear in anime.'

  return (
    <ProfileView view={view} onBack={onBack}>
      <Works look={look} title="Manga appearances" rune="ᚹ" count={works.length} items={works} Card={TitleCard} pages={manga} empty={!works.length && !manga.hasNext && none} />
    </ProfileView>
  )
}
