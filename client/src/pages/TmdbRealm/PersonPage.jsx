// An actor or director: who they are, the titles they're known for and all
// their work, series and films, with the part they had in each. Credits aren't
// limited to the realm (an actor may also have worked abroad); adult titles
// are dropped. ?page=Person&id=<TMDB person id>
import { useMemo, useState } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { withCache } from '../../utils/apiCache'
import ProfileView from '../../components/profile/ProfileView'
import { ProfileLost, ProfileSkeleton } from '../../components/profile/ProfileStates'
import Works from '../../components/profile/Works'
import { useProfile } from '../../components/profile/useProfile'
import { tmdbImg } from './entryShared'
import { tmdbGet, ageFrom, formatDay, HOUR } from './tmdb'
import { buildCredits, byYearDesc, knownFor, partIn } from './personCredits'
import { useRealm } from './realmContext'
import TitleCard from './TitleCard'

const STEP = 24
const GENDER = { 1: 'Female', 2: 'Male', 3: 'Non-binary' }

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
    { label: 'Place of birth', value: d.place_of_birth },
    { label: 'Gender', value: GENDER[d.gender] },
  ].filter(f => f.value)
}

function photosOf(d) {
  const paths = (d.images?.profiles || []).map(p => p.file_path).filter(Boolean).slice(0, 12)
  if (!paths.length && d.profile_path) paths.push(d.profile_path)
  return paths.map(path => ({ src: tmdbImg(path, 'w500'), small: tmdbImg(path, 'w185') }))
}

export default function PersonPage({ id, onBack }) {
  const { look, name, words, source } = useRealm()
  const { status, data, retry } = useProfile(id, fetchPerson)
  const [kind, setKind] = useState('all')
  const [limit, setLimit] = useState(STEP)
  usePageTitle(data?.name ? `${data.name} · ${name}` : `Person · ${name}`)

  const [best, all] = useMemo(() => {
    const credits = buildCredits(data)
    const toItem = r => ({
      ...source.toItem(r.item, r.kind),
      type: r.kind === 'movie' ? words.film : 'Series',
      // A handful of votes says nothing
      score: r.item.vote_count >= 5 && r.item.vote_average > 0 ? r.item.vote_average.toFixed(1) : null,
      detail: partIn(r),
    })
    return [knownFor(credits).map(toItem), credits.sort(byYearDesc).map(toItem)]
  }, [data, source, words])

  if (status === 'loading') return <ProfileSkeleton C={look.C} onBack={onBack} />
  if (status !== 'ready') return <ProfileLost C={look.C} Emblem={look.Emblem} what="person" failed={status === 'error'} onRetry={retry} onBack={onBack} />

  // Its pasted-in unbreakable spaces would split words at the line's end
  const bio = (data.biography || '').replace(/\u00a0/g, ' ').trim()
  const view = {
    look,
    photos: photosOf(data),
    name: data.name, others: data.also_known_as || [],
    facts: factsOf(data),
    about: { tokens: bio ? [{ t: 'text', v: bio }] : [], length: bio.length },
  }
  const of = k => (k === 'all' ? all : all.filter(i => i.kind === k))
  const shown = of(kind)
  const options = [['all', 'All'], ['tv', 'Series'], ['movie', words.Films]]
    .map(([value, label]) => ({ value, label, count: of(value).length }))
    .filter(o => o.value === 'all' || o.count)

  return (
    <ProfileView view={view} onBack={onBack}>
      {best.length > 0 && <Works row look={look} title="Known for" rune="ᚹ" items={best} Card={TitleCard} />}
      <Works
        look={look} title="All works" rune="ᚾ" count={all.length} items={shown.slice(0, limit)} Card={TitleCard}
        filters={options.length > 2 && { label: 'Show their', value: kind, onChange: k => { setKind(k); setLimit(STEP) }, options }}
        pages={{ hasNext: shown.length > limit, more: () => setLimit(l => l + STEP) }}
        empty={!all.length && 'No series or films are listed.'}
      />
    </ProfileView>
  )
}
