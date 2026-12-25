// A person (staff member or voice actor): who they are, the characters they
// voiced and their anime staff roles. ?page=Person&id=<AniList staff id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileView from '../../components/profile/ProfileView'
import { ProfileLost, ProfileSkeleton } from '../../components/profile/ProfileStates'
import Works, { ProfileSection } from '../../components/profile/Works'
import { usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { personFacts } from '../../components/profile/anilistFacts'
import { Person } from '../../components/info/People'
import { look } from './look'
import { source } from './catalogue'
import { fetchPerson, fetchPersonRoles, fetchPersonVoiced } from './alfheimExtraQueries'
import { ROLE_LABEL, titleOf } from './extrasUtil'
import { characterTo, infoTo } from './infoLink'
import TitleCard from './TitleCard'

const roleKey = i => i.media.id
const voicedKey = i => `${i.character.id}-${i.media.id}`

export default function PersonPage({ id, onBack }) {
  const { status, data, retry } = useProfile(id, fetchPerson)
  const roles = usePages(data?.roles, page => fetchPersonRoles(id, page), roleKey)
  const voiced = usePages(data?.voiced, page => fetchPersonVoiced(id, page), voicedKey)
  const p = data?.person
  usePageTitle(p?.name?.full ? `${p.name.full} · Alfheim` : 'Person · Alfheim')
  const about = useMemo(() => parseDescription(p?.description), [p?.description])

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
  const works = roles.items.map(({ media, roles: parts }) => ({ ...source.toItem(media), detail: parts.join(', ') || 'Credit' }))

  return (
    <ProfileView view={view} onBack={onBack}>
      {(voiced.items.length > 0 || voiced.hasNext) && (
        <ProfileSection look={look} title="Characters voiced" rune="ᚨ" count={voiced.items.length} pages={voiced}>
          <ul className="nf-people">
            {voiced.items.map(({ character: ch, media, role }) => (
              <Person key={`${ch.id}-${media.id}`} look={look} p={{ to: characterTo(ch.id), image: ch.image?.large || ch.image?.medium, name: ch.name?.full, tag: ROLE_LABEL[role], sub: titleOf(media), subTo: infoTo(media.id) }} />
            ))}
          </ul>
        </ProfileSection>
      )}
      {(works.length > 0 || roles.hasNext || !voiced.items.length) && (
        <Works look={look} title="Anime works" rune="ᚾ" count={works.length} items={works} Card={TitleCard} pages={roles} empty={!works.length && !roles.hasNext && 'No anime roles are listed.'} />
      )}
    </ProfileView>
  )
}
