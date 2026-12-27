// A person (voice actor or staff member): who they are, everyone they voiced
// and their other anime credits. ?page=Person&id=<AniList staff id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileView from '../../components/profile/ProfileView'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import { together, usePages, useProfile } from '../../components/profile/useProfile'
import { parseDescription } from '../../components/profile/anilistText'
import { anilistWork, personView, roleName } from '../../components/profile/anilistView'
import { look } from './look'
import { source } from './catalogue'
import { fetchPerson, fetchPersonRoles, fetchPersonVoiced } from './alfheimExtraQueries'
import { titleOf } from './extrasUtil'
import { BusyNote } from './feedback'
import { characterTo, infoTo } from './infoLink'
import { useProfileList } from './useProfileList'

const roleKey = i => i.media.id
const voicedKey = i => `${i.character.id}-${i.media.id}`

const workOf = (media, more) => anilistWork('anime', media, source.toItem(media), { ...more, length: media.episodes })

/** A title once, with everyone they voiced in it */
function voiceWorks(voiced) {
  const byId = new Map()
  for (const { character: ch, media, role } of voiced) {
    const part = { name: ch.name?.full, kind: roleName(role), to: characterTo(ch.id), face: ch.image?.medium }
    const had = byId.get(media.id)
    if (had) had.roles.push(part)
    else byId.set(media.id, workOf(media, { group: 'Voice roles', roles: [part] }))
  }
  return [...byId.values()]
}

/** A character once, however many seasons they were voiced in */
function charactersOf(voiced) {
  const byId = new Map()
  for (const { character: ch, media, role } of voiced) {
    const had = byId.get(ch.id) || { ch, media, count: 0, main: false }
    byId.set(ch.id, { ...had, count: had.count + 1, main: had.main || role === 'MAIN' })
  }
  return [...byId.values()].map(({ ch, media, count, main }) => ({
    key: ch.id, image: ch.image?.large || ch.image?.medium, name: ch.name?.full, to: characterTo(ch.id), main,
    sub: `${titleOf(media)}${count > 1 ? ` +${count - 1} more` : ''}`, subTo: infoTo(media.id), subLabel: titleOf(media),
  }))
}

export default function PersonPage({ id }) {
  const { status, data, retry } = useProfile(id, fetchPerson)
  const roles = usePages(id, data?.roles, fetchPersonRoles, roleKey)
  const voiced = usePages(id, data?.voiced, fetchPersonVoiced, voicedKey)
  const list = useProfileList()
  const p = data?.person
  usePageTitle(p?.name?.full ? `${p.name.full} · Alfheim` : 'Person · Alfheim')
  const about = useMemo(() => parseDescription(p?.description), [p?.description])
  const works = useMemo(() => [
    ...voiceWorks(voiced.items),
    ...roles.items.map(({ media, roles: parts }) => workOf(media, { group: 'Crew and music', roles: [{ name: parts.join(', ') || 'Credit' }] })),
  ], [voiced.items, roles.items])
  const characters = useMemo(() => charactersOf(voiced.items), [voiced.items])

  if (status === 'loading') return <InfoSkeleton look={look} what="person" note={<BusyNote style={{ marginBottom: 18 }} />} />
  if (status !== 'ready') return <InfoLost look={look} what="person" path="/alfheim" valid={status === 'error'} onRetry={retry} />

  const view = {
    ...personView(p, about),
    look, works, unit: 'Eps', none: 'No anime roles are listed.',
    people: { title: 'Characters', rune: 'ᛗ', items: characters },
    rest: together(voiced, roles),
  }
  return <ProfileView view={view} list={list} />
}
