// A character: who they are, the anime they appear in and who voices them.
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
import { fetchCharacter, fetchCharacterMedia } from './alfheimExtraQueries'
import { titleOf } from './extrasUtil'
import { BusyNote } from './feedback'
import { personTo } from './infoLink'
import { useProfileList } from './useProfileList'

const mediaKey = i => i.media.id
const LANGUAGES = [['jp', 'Japanese'], ['en', 'English']]

/** Everyone who voiced them, once each and the most often heard first; Japanese, then English */
function voicesIn(items) {
  return LANGUAGES.flatMap(([lang, word]) => {
    const byId = new Map()
    for (const { media, [lang]: actors } of items) {
      for (const a of actors) {
        if (!a?.id) continue
        const had = byId.get(a.id)
        if (had) had.count++
        else byId.set(a.id, { a, count: 1, first: media })
      }
    }
    return [...byId.values()].sort((x, y) => y.count - x.count).map(({ a, count, first }) => ({
      key: `${lang}-${a.id}`, image: a.image?.large || a.image?.medium, name: a.name?.full || a.name?.native, to: personTo(a.id),
      sub: `${word} · ${count > 1 ? `${count} titles` : titleOf(first)}`,
    }))
  })
}

export default function CharacterPage({ id }) {
  const { status, data, retry } = useProfile(id, fetchCharacter)
  const anime = usePages(id, data?.appearances, fetchCharacterMedia, mediaKey)
  const list = useProfileList()
  const ch = data?.character
  usePageTitle(ch?.name?.full ? `${ch.name.full} · Alfheim` : 'Character · Alfheim')
  const about = useMemo(() => parseDescription(ch?.description), [ch?.description])
  const works = useMemo(() => anime.items.map(({ media, role }) => anilistWork('anime', media, source.toItem(media), {
    group: formatGroup(media), roles: [{ name: roleName(role) }], length: media.episodes,
  })), [anime.items])
  const voices = useMemo(() => voicesIn(anime.items), [anime.items])

  if (status === 'loading') return <InfoSkeleton look={look} what="character" note={<BusyNote style={{ marginBottom: 18 }} />} />
  if (status !== 'ready') return <InfoLost look={look} what="character" path="/alfheim" valid={status === 'error'} onRetry={retry} />

  const view = {
    ...characterView(ch, about, anime.next ? null : works),
    look, works, unit: 'Eps', none: 'No anime appearances are listed.',
    people: { title: 'Voices', rune: 'ᛗ', items: voices },
    rest: together(anime),
  }
  return <ProfileView view={view} list={list} />
}
