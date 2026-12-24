// The Search page's choices, URL and filtering, shared by every realm (no
// React or network here). Every realm has the same fields in the same order;
// only what Type and Genre offer is its own.
import { REALM_META } from '../featureTheme'

const FIRST_YEAR = 1950
const any = label => ({ value: '', label })

export const STATUS = [any('Any status'), { value: 'running', label: 'Still running' }, { value: 'finished', label: 'Finished' }, { value: 'upcoming', label: 'Not out yet' }]
export const SCORES = [any('Any score'), ...[9, 8, 7, 6, 5].map(n => ({ value: String(n), label: `${n} and up` }))]
export const FAME = [any('Any'), { value: 'known', label: 'Well known' }, { value: 'gem', label: 'Hidden gems', hint: 'Loved, but few know them' }]
export const MINE = [any('Everything'), { value: 'new', label: 'Not in my list' }, { value: 'mine', label: 'In my list' }]
export const SORTS = [
  { value: '',        label: 'Best match' },
  { value: 'popular', label: 'Most popular' },
  { value: 'rated',   label: 'Highest rated' },
  { value: 'newest',  label: 'Newest first' },
  { value: 'az',      label: 'Title, A to Z' },
]
export const years = (now = new Date().getFullYear()) => {
  const out = []
  for (let y = now + 2; y >= FIRST_YEAR; y--) out.push({ value: String(y), label: String(y) })
  return out
}

const oneOf = (list, v) => (list.some(o => o.value === v) ? v : '')
const yearOf = v => (/^(19|20)\d\d$/.test(v || '') ? v : '')
const typesOf = source => source.typeGroups.flatMap(g => g.options)

/** What the URL asks for; anything the page doesn't offer falls back. */
export function readSearch(params, source) {
  // Older links: ?kind=movie (films) and ?type=Manhwa
  const asked = (params.get('type') || (params.get('kind') === 'movie' ? 'films' : 'all')).toLowerCase()
  const type = typesOf(source).some(o => o.value === asked) ? asked : 'all'
  const offered = new Set(source.genresFor(type).map(g => g.value))
  return {
    q: (params.get('q') || '').trim(),
    type,
    genres: (params.get('genre') || '').split(',').filter(g => offered.has(g)),
    status: oneOf(STATUS, params.get('status')),
    from: yearOf(params.get('from')),
    to: yearOf(params.get('to')),
    score: oneOf(SCORES, params.get('score')),
    fame: oneOf(FAME, params.get('fame')),
    mine: oneOf(MINE, params.get('mine')),
    sort: oneOf(SORTS, params.get('sort')),
    view: params.get('view') || '',
  }
}

export const NO_FILTERS = { type: 'all', genres: [], status: '', from: '', to: '', score: '', fame: '', mine: '' }

/** The params with `patch` applied; default values are left out. */
export function withSearch(params, patch) {
  const next = new URLSearchParams(params)
  next.delete('kind')
  for (const [k, v] of Object.entries(patch)) {
    const key = k === 'genres' ? 'genre' : k
    const value = Array.isArray(v) ? v.join(',') : v
    if (!value || (k === 'type' && value === 'all')) next.delete(key)
    else next.set(key, value)
  }
  return next
}

export const searchHref = (realm, q) => `${REALM_META[realm].path}?${new URLSearchParams({ page: 'Search', q })}`

/** How many advanced choices are made. */
export const countFilters = v => (v.type !== 'all') + v.genres.length + ['status', 'from', 'to', 'score', 'fame', 'mine'].filter(k => v[k]).length

/** [from, to], the right way round, open ends as null. */
export function yearSpan(v) {
  const from = v.from ? Number(v.from) : null, to = v.to ? Number(v.to) : null
  return from && to && from > to ? [to, from] : [from, to]
}

/**
 * Does a title pass the advanced choices? `ctx`: { source, statusOf(item) →
 * your list's status, runOf(item) → 'running' | 'finished' | 'upcoming' }.
 * `skipType` leaves Type out, for the counts beside each type.
 */
export function passes(item, v, { source, statusOf, runOf }, skipType = false) {
  if (!skipType && v.type !== 'all' && !source.isType(item, v.type)) return false
  if (v.genres.length && !v.genres.every(g => item.genres.includes(g))) return false
  if (v.status && runOf(item) !== v.status) return false
  const [from, to] = yearSpan(v)
  if ((from || to) && !item.year) return false
  if (from && Number(item.year) < from) return false
  if (to && Number(item.year) > to) return false
  if (v.score && !(item.rating >= Number(v.score))) return false
  if (v.fame && !source.isFame(item, v.fame)) return false
  if (v.mine && !!statusOf(item) !== (v.mine === 'mine')) return false
  return true
}

const BY = {
  popular: (a, b) => b.fame - a.fame,
  // Few votes make wild scores: titles hardly anyone rated go last
  rated: (a, b) => (b.trusted - a.trusted) || (b.rating || 0) - (a.rating || 0),
  newest: (a, b) => String(b.date || '').localeCompare(String(a.date || '')),
  az: (a, b) => a.title.localeCompare(b.title),
}
export const sortItems = (items, sort) => (BY[sort] ? [...items].sort(BY[sort]) : items)

/** "dune 2021" → { text: 'dune', year: 2021 }; a year in the title itself is tried too. */
export function splitYear(q, now = new Date().getFullYear()) {
  const m = /^(.*\S)\s+\(?((?:19|20)\d\d)\)?$/.exec(q)
  return m && Number(m[2]) <= now + 2 ? { text: m[1], year: Number(m[2]) } : { text: q, year: null }
}

/** People and characters nobody has a picture of are too obscure to list. */
export const hasPortrait = url => !!url && !/\/default\.(jpe?g|png)/i.test(url)

/** What the page opens on: people only when they are clearly who was meant. */
export function openingView({ titles, characters, people, bestTitle, bestPerson }) {
  const others = people.length ? 'people' : characters.length ? 'characters' : ''
  if (!titles.length) return others || 'titles'
  return others && bestPerson.score >= 860 && bestTitle < 640 ? bestPerson.view : 'titles'
}
