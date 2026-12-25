// A character: who they are, who voices them and the anime they appear in.
// ?page=Character&id=<AniList character id>
import { useMemo, useState } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileView from '../../components/profile/ProfileView'
import { ProfileLost, ProfileSkeleton } from '../../components/profile/ProfileStates'
import Works, { ProfileSection } from '../../components/profile/Works'
import { usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { characterFacts } from '../../components/profile/anilistFacts'
import { Person } from '../../components/info/People'
import { look } from './look'
import { source } from './catalogue'
import { fetchCharacter, fetchCharacterMedia } from './alfheimExtraQueries'
import { ROLE_LABEL, titleOf } from './extrasUtil'
import { personTo } from './infoLink'
import TitleCard from './TitleCard'

const mediaKey = i => i.media.id
const LANGUAGES = [{ value: 'jp', label: 'Japanese' }, { value: 'en', label: 'English' }]

// Every voice actor of one language across the character's anime, once each
function voiceActors(items, lang) {
  const byId = new Map()
  for (const it of items) {
    for (const va of it[lang] || []) {
      if (!va?.id) continue
      const had = byId.get(va.id)
      if (had) { had.count++; continue }
      byId.set(va.id, { va, count: 1, first: it.media })
    }
  }
  return [...byId.values()].sort((a, b) => b.count - a.count)
}

export default function CharacterPage({ id, onBack }) {
  const { status, data, retry } = useProfile(id, fetchCharacter)
  const anime = usePages(data?.appearances, page => fetchCharacterMedia(id, page), mediaKey)
  const [lang, setLang] = useState('jp')
  const ch = data?.character
  usePageTitle(ch?.name?.full ? `${ch.name.full} · Alfheim` : 'Character · Alfheim')
  const about = useMemo(() => parseDescription(ch?.description), [ch?.description])
  const voices = useMemo(() => voiceActors(anime.items, lang), [anime.items, lang])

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
  const works = anime.items.map(({ media, role }) => ({ ...source.toItem(media), detail: ROLE_LABEL[role] || 'Appears' }))

  return (
    <ProfileView view={view} onBack={onBack}>
      <ProfileSection
        look={look} title="Voice actors" rune="ᚨ" count={voices.length}
        filters={anime.items.some(i => i.en?.length) && { label: 'Voice actor language', value: lang, onChange: setLang, options: LANGUAGES }}
        empty={!voices.length && `No ${lang === 'jp' ? 'Japanese' : 'English'} voice actor is listed.`}
      >
        <ul className="nf-people">
          {voices.map(({ va, count, first }) => (
            <Person key={va.id} look={look} p={{ to: personTo(va.id), image: va.image?.large || va.image?.medium, name: va.name?.full, sub: count > 1 ? `${count} titles` : titleOf(first) }} />
          ))}
        </ul>
      </ProfileSection>
      <Works look={look} title="Anime appearances" rune="ᚹ" count={works.length} items={works} Card={TitleCard} pages={anime} empty={!works.length && 'No anime appearances are listed.'} />
    </ProfileView>
  )
}
