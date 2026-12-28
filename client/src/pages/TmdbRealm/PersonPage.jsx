// An actor or director: who they are and all their work, series and films,
// with the part they had in each. Credits aren't limited to the realm (an
// actor may also have worked abroad); adult titles are dropped.
// ?page=Person&id=<TMDB person id>
import { useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { withCache } from '../../utils/apiCache'
import { tmdbPosterProps } from '../../utils/display'
import ProfileView from '../../components/profile/ProfileView'
import { InfoLost, InfoSkeleton } from '../../components/info/InfoStates'
import { useProfile } from '../../components/profile/useProfile'
import { useWorkList } from '../../components/profile/useWorkList'
import EntryModal from './EntryModal'
import { tmdbImg } from './entryShared'
import { useMyList } from './myListStore'
import { creditWorks } from './personCredits'
import { useRealm } from './realmContext'
import { tmdbGet, ageFrom, formatDay, HOUR } from './tmdb'
import { useRealmList } from './useRealmList'

const GENDER = { 1: 'Female', 2: 'Male', 3: 'Non-binary' }
const JOB = { Acting: 'Actor', Directing: 'Director', Writing: 'Writer', Production: 'Producer', Editing: 'Editor' }
const MOST_PHOTOS = 12

const fetchPerson = id =>
  withCache(`tmdb:person:${id}`, HOUR, async () => {
    const d = await tmdbGet(`person/${id}`, { append_to_response: 'combined_credits,images' })
    if (!d?.id) throw new Error(`Failed to load person/${id}`)
    return d
  }).catch(err => {
    if (/HTTP 404/.test(err.message)) return null
    throw err
  })

function factsOf(d) {
  const age = ageFrom(d.birthday, d.deathday)
  return [
    { label: 'Occupation', value: d.known_for_department },
    { label: 'Birthday', value: formatDay(d.birthday) },
    { label: 'Died', value: formatDay(d.deathday) },
    { label: 'Age', value: age != null && String(age) },
    { label: 'Born in', value: d.place_of_birth },
    { label: 'Gender', value: GENDER[d.gender] },
  ]
}

const coversOf = path => ({ thumb: path ? tmdbImg(path, 'w92') : null, poster: tmdbPosterProps(path, '150px') })

export default function PersonPage({ id }) {
  const { look, name, path, source, isOurs, STATUS_CONFIG } = useRealm()
  const { status, data, retry } = useProfile(id, fetchPerson)
  const { resolve } = useMyList()
  const list = useWorkList(useRealmList(), 'Plan to Watch')
  usePageTitle(data?.name ? `${data.name} · ${name}` : `Person · ${name}`)
  const works = useMemo(() => creditWorks(data, source.toItem, coversOf, isOurs), [data, source, isOurs])
  const photos = useMemo(() => {
    const paths = (data?.images?.profiles || []).map(p => p.file_path).filter(Boolean).slice(0, MOST_PHOTOS)
    return paths.length > 1 ? paths.map(p => ({ thumb: tmdbImg(p, 'w185'), large: tmdbImg(p, 'h632') })) : []
  }, [data])

  if (status === 'loading') return <InfoSkeleton look={look} what="person" />
  if (status !== 'ready') return <InfoLost look={look} what="person" path={path} valid={status === 'error'} onRetry={retry} />

  // Its pasted-in unbreakable spaces would split words at the line's end
  const bio = (data.biography || '').replace(/\u00a0/g, ' ').trim()
  const portrait = data.profile_path || data.images?.profiles?.[0]?.file_path
  const view = {
    look, person: true, works, photos, unit: 'Eps', none: 'No series or films are listed.',
    name: data.name, others: data.also_known_as || [],
    meta: [JOB[data.known_for_department] || data.known_for_department, data.place_of_birth?.split(',')[0].trim()],
    photo: portrait && tmdbImg(portrait, 'w500'),
    facts: factsOf(data),
    about: { tokens: bio ? [{ t: 'text', v: bio }] : [], length: bio.length },
  }
  const form = (entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />
  return <ProfileView view={view} list={{ ...list, STATUS_CONFIG, form }} />
}
