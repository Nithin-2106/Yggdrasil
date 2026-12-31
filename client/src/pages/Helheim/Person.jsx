// Someone from a title's cast: who they are and their films and series
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import ProfileView from '../../components/profile/ProfileView'
import { useProfile } from '../../components/profile/useProfile'
import { useWorkList } from '../../components/profile/useWorkList'
import { tmdbPosterProps } from '../../utils/display'
import { Uncached, withCache } from '../../utils/apiCache'
import EntryModal from '../TmdbRealm/EntryModal'
import { tmdbImg } from '../TmdbRealm/entryShared'
import { useMyList } from '../TmdbRealm/myListStore'
import { creditWorks } from '../TmdbRealm/personCredits'
import { HOUR, ageFrom, formatDay, tmdbGet } from '../TmdbRealm/tmdb'
import { useRealmList } from '../TmdbRealm/useRealmList'
import { itemKey, itemKind } from '../../utils/tmdbRules'
import { mustStayOut } from './guard'
import { helheim } from './realm'
import { isKnown, learn, mayShow } from './source'

const { look, path, source, STATUS_CONFIG } = helheim
const LOOKS = 150 // the best known of someone's titles; each one's keywords are read first
async function allowed(credits) {
  const open = list => (list || []).filter(c => !c.adult && !mustStayOut(c))
  const cast = open(credits?.cast), crew = open(credits?.crew)
  const titles = [...new Map([...cast, ...crew].map(c => [itemKey(c), c])).values()].sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0)).slice(0, LOOKS)
  await learn(titles.map(c => ({ kind: itemKind(c), id: c.id })))
  const may = c => mayShow(itemKind(c), c.id)
  return { credits: { cast: cast.filter(may), crew: crew.filter(may) }, whole: titles.every(c => isKnown(itemKind(c), c.id)) }
}
const fetchPerson = id => withCache(`hel:person:${id}`, HOUR, async () => {
  const d = await tmdbGet(`person/${id}`, { append_to_response: 'combined_credits,images' })
  if (!d?.id) throw new Error(`Failed to load person/${id}`)
  const { credits, whole } = await allowed(d.combined_credits), found = { ...d, combined_credits: credits }
  if (!whole) throw new Uncached(found) // some couldn't be told: asked again next time
  return found
}).catch(err => { if (err.status === 404) return null; throw err })
const covers = cover => ({ thumb: cover ? tmdbImg(cover, 'w92') : null, poster: tmdbPosterProps(cover, '150px') })

export default function Person({ id }) {
  usePageTitle(null)
  const { status, data, retry } = useProfile(id, fetchPerson)
  const { resolve } = useMyList()
  const list = useWorkList(useRealmList())
  const works = useMemo(() => creditWorks(data, source.toItem, covers), [data])
  if (status === 'loading') return <InfoSkeleton look={look} what="person" />
  if (status !== 'ready') return <InfoLost look={look} what="person" path={path} valid={status === 'error'} onRetry={retry} />
  const bio = (data.biography || '').replace(/\u00a0/g, ' ').trim(), age = ageFrom(data.birthday, data.deathday)
  const view = {
    look, person: true, works, photos: [], unit: 'Eps', none: 'No series or films are listed.',
    name: data.name, others: data.also_known_as || [], meta: [data.known_for_department, data.place_of_birth?.split(',')[0].trim()],
    photo: data.profile_path && tmdbImg(data.profile_path, 'w500'),
    facts: [
      { label: 'Occupation', value: data.known_for_department }, { label: 'Birthday', value: formatDay(data.birthday) }, { label: 'Died', value: formatDay(data.deathday) },
      { label: 'Age', value: age != null && String(age) }, { label: 'Born in', value: data.place_of_birth },
    ],
    about: { tokens: bio ? [{ t: 'text', v: bio }] : [], length: bio.length },
  }
  const form = (entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />
  return <ProfileView view={view} list={{ ...list, STATUS_CONFIG, form }} />
}
