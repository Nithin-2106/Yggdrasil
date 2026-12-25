// What the Story map says and offers for each part, given your list (no React
// here): your place everywhere, the words under each isle, and the one thing
// to press on the board.

import { beginPatch, leftOf, nextUnit, placeOf, placeSeasons, progressOf, stepPatch } from './storyModel'

const UNIT = { manga: ['chapter', 'Read'], other: ['episode', 'Watched'] }
const unitOf = realm => UNIT[realm] || UNIT.other

/** Reads your list against the story: everything the map draws from. */
export function readVoyage(story, list) {
  // A show's seasons are one entry in your list
  const show = story.seasons ? list.find(story.parts[0][0]) : null
  const entryOf = part => (part.abroad ? null : story.seasons ? show : list.find(part))
  const places = story.seasons
    ? placeSeasons(story.parts.flat(), show).map(p => [p])
    : story.parts.map(versions => versions.map(p => placeOf(p, entryOf(p))))
  const progress = progressOf(places)
  // The seasons ahead aren't missing: the show is in your list
  if (show) { progress.missing = []; progress.passed = [] }
  const mine = new Map()
  story.parts.forEach((versions, i) => versions.forEach((p, k) => mine.set(p.key, { place: places[i][k], at: i })))
  story.side.forEach(p => mine.set(p.key, { place: p.abroad ? { s: '', at: 0, n: p.n } : placeOf(p, entryOf(p)), at: -1 }))
  const outSeasons = story.seasons ? Math.max(1, ...story.parts.flat().filter(p => p.out).map(p => p.season)) : null
  return { ...progress, places, mine, show, entryOf, outSeasons, left: leftOf(story.parts, places) }
}

/** The version of a stop to show first: the one you have, or the first. */
export const chosenOf = (versions, places) => versions[Math.max(0, places.findIndex(p => p.s))]

const progressWords = (part, place) => {
  const [unit] = unitOf(part.realm)
  if (place.n === 1 || !place.at) return ''
  return `${unit[0].toUpperCase()}${unit.slice(1)} ${place.at}${place.n ? ` of ${place.n}` : ''}`
}

/** The few words under an isle. */
export function shortWords(voyage, versions, i) {
  const places = voyage.places[i], state = voyage.states[i], k = Math.max(0, places.findIndex(p => p.s === state)), part = versions[k], place = places[k]
  if (state === 'f') return 'Finished'
  if (state === 'w') return [place.hold && 'On hold', progressWords(part, place)].filter(Boolean).join(' · ') || 'Up next'
  if (state === 'x') return 'You left here'
  if (voyage.passed.includes(i)) return 'You sailed past'
  if (state === 'p') return 'Planned'
  if (!part.out) return 'Not out yet'
  return versions.length > 1 ? 'Either one will do' : ''
}

/** Your place in one part, in words, for the board. */
export function longWords(voyage, part, signedIn) {
  if (part.kind && part.abroad) return ''
  const { place, at } = voyage.mine.get(part.key), [unit, verb] = unitOf(part.realm)
  const seen = place.at ? `${verb} ${place.at}${place.n ? ` of ${place.n}` : ` ${unit}${place.at === 1 ? '' : 's'}`}` : ''
  if (place.s === 'f') return 'Finished'
  if (place.s === 'w') return [seen || 'Up next', place.hold && 'on hold', caughtUp(part, place) && 'all caught up'].filter(Boolean).join(', ')
  if (place.s === 'x') return seen ? `${seen}, then dropped` : 'Dropped'
  if (!part.out) return place.s === 'p' ? 'In your plan, not out yet' : 'Not out yet'
  if (place.s === 'p') return 'In your plan'
  if (!signedIn) return ''
  if (at >= 0 && ['f', 'w'].includes(voyage.states[at])) return 'The same part, told another way'
  if (voyage.passed.includes(at)) return 'You skipped this one'
  return voyage.show ? 'Still ahead' : 'Not in your list'
}

const caughtUp = (part, place) => (part.avail != null && place.at >= part.avail) || (!!place.n && part.ongoing && place.at >= place.n)

/**
 * The one thing to do with a part: { label, patch, create } or null.
 * create: it isn't in your list yet; finishes: this ends the part.
 */
export function actionFor(voyage, part) {
  if (part.abroad) return null
  const { place, at } = voyage.mine.get(part.key), entry = voyage.entryOf(part), [unit, verb] = unitOf(part.realm)
  const seasons = voyage.outSeasons, create = !entry
  const single = part.season == null && (place.n === 1 || part.n === 1)
  const plan = create ? { label: voyage.outSeasons ? 'Plan this show' : 'Plan this', create, patch: {} } : null
  if (place.s === 'f' || !part.out) return place.s ? null : plan
  const whole = () => ({ label: `${verb} it`, create, finishes: true, patch: beginPatch(part, entry, { whole: true }) })
  if (place.s === 'w') {
    if (single) return whole()
    if (caughtUp(part, place)) return null
    const ends = part.season == null || part.season === seasons
    const next = nextUnit(place)
    return { label: `${verb} ${unit} ${next}`, finishes: !!place.n && next >= place.n && !part.ongoing, patch: stepPatch(part, place, entry, { ends, seasons }) }
  }
  const mayStart = place.s || at === voyage.here
  if (single) return mayStart ? whole() : plan
  // The other version of a part you've been through needs no start
  if (!mayStart) return plan
  const label = place.s === 'x' ? 'Pick it up again' : part.season != null && at > 0 ? `Start season ${part.season}` : `Start ${verb === 'Read' ? 'reading' : 'watching'}`
  return { label, create, patch: beginPatch(part, entry, { seasons }) }
}

/** The line under the title. */
export function headline(story, voyage, signedIn) {
  const total = story.parts.length
  if (!signedIn) return `${total} ${total === 1 ? 'shore' : 'shores'} in this story.`
  if (voyage.done === total) return 'You’ve sailed the whole story.'
  const here = chosenOf(story.parts[voyage.here], voyage.places[voyage.here])
  const where = voyage.passed.length ? `You sailed past ${story.parts[voyage.passed[0]][0].label}.`
    : voyage.states[voyage.here] === 'w' ? `Now at ${here.label}.` : `Next is ${here.label}.`
  return `${voyage.done} of ${total} shores reached. ${where}`
}

/** "Plan the 3 parts you’re missing", or '' when there are none. */
export function planAllWords(story, voyage) {
  const n = voyage.missing.length
  if (!n) return ''
  if (story.seasons) return 'Plan this show'
  if (n === story.parts.length) return n === 1 ? '' : `Plan all ${n} parts`
  return n === 1 ? 'Plan the part you’re missing' : `Plan the ${n} parts you’re missing`
}

