// The facts AniList knows about a character or a person, in the order every
// realm shows them. Those its description opens with ("Height: 176cm") follow.
import { shortDate } from '../../utils/releaseDates'

function yearsActive([from, to] = [], death) {
  if (!from) return null
  const end = to || death?.year || 'present'
  return end === from ? String(from) : `${from} – ${end}`
}

const extra = (facts, known) => {
  const had = new Set(known.map(f => f.label.toLowerCase()))
  return facts.filter(f => !had.has(f.label.toLowerCase().replace('hometown', 'home town')))
}
const together = (known, told) => {
  const shown = known.filter(f => f.value)
  return [...shown, ...extra(told, shown)]
}

export const characterFacts = (c, told = []) => together([
  { label: 'Gender', value: c.gender },
  { label: 'Age', value: c.age },
  { label: 'Birthday', value: shortDate(c.dateOfBirth) },
  { label: 'Blood type', value: c.bloodType },
], told)

export const personFacts = (p, told = []) => together([
  { label: 'Occupation', value: (p.primaryOccupations || []).join(', ') },
  { label: 'Years active', value: yearsActive(p.yearsActive || [], p.dateOfDeath) },
  { label: 'Birthday', value: shortDate(p.dateOfBirth) },
  { label: 'Died', value: shortDate(p.dateOfDeath) },
  { label: 'Age', value: p.age ? String(p.age) : null },
  { label: 'Home town', value: p.homeTown },
  { label: 'Gender', value: p.gender },
  { label: 'Blood type', value: p.bloodType },
  { label: 'Language', value: p.languageV2 },
], told)
