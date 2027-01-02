// Everything a person or a character is in, as rows for the tables on their
// page. A realm makes a row (a "work") of each title:
//
//   { key, id, title, to, year, length, score, fame, group, roles, thumb, poster, part }
//   length  episodes or chapters      score  the site's, '8.4' or null
//   fame    how well known it is      group  which table, one of GROUPS
//   roles   [{ name, kind, to, face }]
//   thumb   a small cover, poster: <img> props of a larger one
//   part    what the realm's list needs to find or add it
export const GROUPS = {
  Series: 'ᛖ', Films: 'ᚠ', Specials: 'ᛃ', 'Voice roles': 'ᚢ', 'Story and art': 'ᚨ', Story: 'ᚱ', Art: 'ᛒ',
  'One-shots': 'ᛃ', Novels: 'ᚱ', 'Shows and appearances': 'ᚷ', 'Behind the camera': 'ᚲ', 'Crew and music': 'ᚷ', Other: 'ᛃ',
}
const ORDER = Object.keys(GROUPS)

/** [[group, works]], in the order every realm shows them. */
export function grouped(works) {
  const byGroup = new Map()
  for (const w of works) {
    if (!byGroup.has(w.group)) byGroup.set(w.group, [])
    byGroup.get(w.group).push(w)
  }
  return [...byGroup].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
}

/** One of each title: it can stand in two tables (voiced it and sang its theme). */
const titlesOf = works => [...new Map(works.map(w => [`${w.part.tmdbKind || ''}${w.id}`, w])).values()]

/** The best known, most famous first. */
export const bestKnown = works => titlesOf([...works].sort((a, b) => b.fame - a.fame))

// Undated titles are still to come, so they are the newest. null: no value,
// which comes last whichever way it is sorted
const VALUE = {
  year: w => w.year || 9999,
  title: w => w.title.toLowerCase(),
  length: w => w.length || null,
  score: w => Number(w.score) || null,
  mine: (w, entry) => entry?.rating || null,
}
const NEWEST = { key: 'year', dir: -1 }

/** sort: { key, dir } or null (newest first); find(work) is your entry for it. */
export function sorted(works, sort, find) {
  const { key, dir } = sort || NEWEST
  return works
    .map(w => { const entry = find(w); return { w, v: VALUE[key](w, entry), on: key === 'mine' && !!entry } })
    .sort((a, b) => (a.v === null) - (b.v === null) || b.on - a.on || (a.v < b.v ? -dir : a.v > b.v ? dir : 0) || b.w.fame - a.w.fame)
    .map(({ w }) => w)
}

/** What pressing a heading sorts by next: it, then the other way, then newest first again. */
export function nextSort(sort, key) {
  const first = key === 'title' ? 1 : -1
  if (sort?.key !== key) return { key, dir: first }
  return sort.dir === first ? { key, dir: -first } : null
}

/** { titles, from, to, mine: how many are on your list, average: of those you scored, or 0 } */
export function tally(works, find) {
  const titles = titlesOf(works), years = titles.map(w => w.year).filter(Boolean)
  const entries = titles.map(find).filter(Boolean), rated = entries.map(e => Number(e.rating)).filter(Boolean)
  return {
    titles: titles.length,
    from: years.length ? Math.min(...years) : null,
    to: years.length ? Math.max(...years) : null,
    mine: entries.length,
    average: rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length * 10) / 10 : 0,
  }
}
