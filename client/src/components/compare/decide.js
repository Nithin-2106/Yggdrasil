// Which of two or three titles to start, and why (no React, no network).
// Titles are utils/compare's facts, `entries` your list in that realm.
// Everything said comes from those numbers: your ratings per genre, titles
// you rated whose fans like this one, the public score, and the time it takes.
import { tasteProfile } from '../../utils/recommend'
import { listed } from '../../utils/display'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { notStarted } from '../featureTheme'

const MIN_RATED = 3
const USUAL_SCORE = 7.2   // what an average title scores on AniList and TMDB
const CLOSE = 0.3         // points apart and it's nearly a tie
const HOUR = 60

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const one = x => (Math.round(x * 10) / 10).toFixed(1)

/** What matters most to you right now */
export const MOODS = [
  { key: 'taste', label: 'My taste' },
  { key: 'short', label: 'Something short' },
  { key: 'whole', label: 'A finished story' },
  { key: 'crowd', label: 'Loved by most' },
  { key: 'new', label: 'Something different' },
]

// ── Time ──
/** "45 min", "9 h" */
export function hours(minutes) {
  if (!minutes) return ''
  return minutes < 100 ? `${Math.round(minutes)} min` : `${Math.round(minutes / HOUR)} h`
}
/** How long that is at an hour a day: "one evening", "9 evenings", "5 weeks" */
export function pace(minutes) {
  if (!minutes) return ''
  if (minutes <= 110) return 'one evening'
  const days = Math.ceil(minutes / HOUR)
  if (days < 14) return `${days} evenings`
  if (days < 60) return `${Math.round(days / 7)} weeks`
  return days < 700 ? `${Math.round(days / 30)} months` : `${Math.round(days / 365)} years`
}

// ── Your list ──
const idOf = (e, realm) => (isTmdbRealm(realm) ? `${e.tmdbKind === 'movie' ? 'movie' : 'tv'}:${e.tmdbId}` : `tv:${e.anilistId}`)
export const keyOf = t => `${t.kind}:${t.id}`
/** Your list by "kind:id" */
export const indexList = (entries, realm) => new Map((entries || []).map(e => [idOf(e, realm), e]))
const ratingOf = e => (Number(e?.rating) > 0 ? Number(e.rating) : null)

/** Minutes you still have to go, from where you stopped */
function minutesLeft(t, entry) {
  if (!t.minutes) return null
  if (t.film || !entry || entry.status === 'Completed') return t.minutes
  // An entry that marks its season counts within it: the ones before are behind you
  const season = Number(entry.season?.current) || 0
  const before = season > 1 ? (t.add?.seasons || []).filter(s => s.season_number > 0 && s.season_number < season).reduce((n, s) => n + (s.episode_count || 0), 0) : 0
  const done = before + (Number((entry.episodes || entry.chapters)?.current) || 0)
  return Math.max(0, t.minutes - done * t.unitMinutes)
}

// ── Your taste ──
/** The score you'd likely give, or null with too few ratings to tell. */
export function expect(t, mine, realm) {
  const key = keyOf(t)
  const others = mine.filter(e => idOf(e, realm) !== key)
  const rated = others.filter(e => ratingOf(e) != null)
  if (rated.length < MIN_RATED) return null
  const { avg, affinity, dropped } = tasteProfile(others)
  const leans = t.genres.filter(g => affinity.has(g)).map(g => ({ genre: g, lean: affinity.get(g) }))
  const fans = new Set(t.fans)
  const alike = rated.filter(e => fans.has(idOf(e, realm))).sort((a, b) => ratingOf(b) - ratingOf(a))
  const crowd = t.score && t.trusted ? clamp((t.score - USUAL_SCORE) * 0.5, -1.2, 1) : 0
  const link = alike.length ? mean(alike.map(e => ratingOf(e) - avg)) * Math.min(1, 0.4 + alike.length * 0.2) * 0.6 : 0
  // A genre you give up on: at least two, and a good part of those you tried
  const off = t.genres.filter(g => (dropped.get(g) || 0) >= 2 && dropped.get(g) >= others.filter(e => e.genres?.includes(g)).length * 0.3)
  return {
    score: clamp(avg + mean(leans.map(l => l.lean)) * 0.9 + link + crowd - off.length * 0.25, 1, 10),
    liked: leans.filter(l => l.lean >= 0.15).sort((a, b) => b.lean - a.lean).map(l => l.genre),
    cool: leans.filter(l => l.lean <= -0.3).sort((a, b) => a.lean - b.lean).map(l => l.genre),
    dropped: off.map(g => ({ genre: g, times: dropped.get(g) })),
    alike,
  }
}

/** 0 (everything in it is familiar) to 1 (hardly any of it is) */
function novelty(t, mine) {
  if (!t.genres.length || !mine.length) return 0
  const seen = g => mine.filter(e => (e.genres || []).includes(g)).length / mine.length
  return 1 - Math.min(1, mean(t.genres.map(seen)) * 2)
}

// ── The choice ──
function weigh(c, mood, allSeen) {
  const { t, entry, taste, left } = c
  const base = taste?.score ?? (t.score ? (t.trusted ? t.score : t.score - 0.5) : 6)
  let v = {
    taste: base,
    short: base * 0.2 - Math.log2((left ?? 60 * HOUR) / HOUR + 0.5) * 2,
    whole: base * 0.5 + (t.state === 'finished' ? 4 : 0),
    crowd: (t.score || 5) - (t.trusted ? 0 : 1) + Math.log10(1 + t.followers) * 0.05,
    new: base * 0.4 + c.novelty * 8,
  }[mood]
  if (t.state === 'upcoming') v -= 30
  if (entry?.status === 'Completed' && !allSeen) v -= 20
  if (left === 0) v -= 20 // caught up: nothing of it to see yet
  if (['Dropped', 'Not Interested'].includes(entry?.status)) v -= 10
  if (c.missing) v -= mood === 'taste' ? 1.2 : 3
  return v
}

const names = es => es.slice(0, 2).map(e => `${e.title} (${ratingOf(e)})`)

function reasons(c, all, read) {
  const { t, entry, taste, left } = c
  const good = [], bad = []
  const rivals = all.filter(o => o !== c)
  if (entry?.status === 'Completed') bad.push(`You’ve already finished it${ratingOf(entry) ? ` and gave it ${ratingOf(entry)}` : ''}`)
  if (entry?.status === 'Dropped') bad.push('You dropped it before')
  if (entry?.status === 'Not Interested') bad.push('You marked it as not interested')
  if (t.state === 'upcoming') bad.push('It isn’t out yet')
  if (c.missing) bad.push(`It continues ${t.before.title}, which you haven’t finished`)
  const loved = (taste?.alike || []).filter(e => ratingOf(e) >= 8)
  if (loved.length) good.push(`People who like ${listed(names(loved))} like this too`)
  if (taste?.liked.length) good.push(`You score ${listed(taste.liked.slice(0, 3))} above your average`)
  if (rivals.length && t.score && t.trusted && rivals.every(o => (o.t.score || 0) + 0.15 < t.score)) good.push(`Best public score of the ${all.length === 2 ? 'two' : 'three'}: ${one(t.score)}`)
  if (rivals.length && left && rivals.every(o => !o.left || o.left > left * 1.25)) good.push(`The quickest: ${hours(left)}, ${pace(left)} at an hour a day`)
  if (left === 0) bad.push('You’re all caught up with it')
  if (entry && left && left < t.minutes && entry.status !== 'Completed') good.push(`You’ve already started, with ${hours(left)} to go`)
  if (t.state === 'finished' && !t.film && rivals.some(o => o.t.state !== 'finished')) good.push('The whole story is out')
  if (c.novelty >= 0.75) good.push(`Not your usual: you rarely ${read} ${listed(t.genres.slice(0, 2))}`)
  if (taste?.dropped.length) bad.push(`You’ve dropped or turned away ${taste.dropped[0].times} ${taste.dropped[0].genre} titles`)
  else if (taste?.cool.length) bad.push(`You tend to score ${listed(taste.cool.slice(0, 2))} lower`)
  if (t.state === 'running') bad.push('The story isn’t finished yet')
  if (t.state === 'stopped') bad.push('It stopped, perhaps without an ending')
  if (left > 60 * HOUR) bad.push(`A long one: about ${hours(left)}`)
  if (t.score && t.trusted && t.score < 6.5) bad.push(`A low public score: ${one(t.score)}`)
  if (!good.length && t.score) good.push(`Others give it ${one(t.score)}`)
  return { good: good.slice(0, 4), bad: bad.slice(0, 3) }
}

// "Pick this instead if you want …": only where it really beats the choice
function instead(c, best) {
  const out = []
  if (c.t.state === 'upcoming') return 'you can wait for it to come out'
  if (c.left && best.left && c.left < best.left * 0.75) out.push(`you want something shorter (${hours(c.left)} instead of ${hours(best.left)})`)
  if (c.t.state === 'finished' && best.t.state === 'running') out.push('you want the whole story now')
  if (c.t.score && best.t.score && c.t.trusted && c.t.score - best.t.score >= 0.2) out.push(`you trust the crowd (${one(c.t.score)} against ${one(best.t.score)})`)
  const own = c.t.genres.filter(g => !best.t.genres.includes(g))
  const liked = own.filter(g => c.taste?.liked.includes(g))
  if (own.length) out.push(`you’re in the mood for ${listed((liked.length ? liked : own).slice(0, 2))}`)
  if (!out.length && c.left && best.left && c.left > best.left * 1.5) out.push('you want something to stay with longer')
  return out.slice(0, 2).join(', or ') || 'it simply calls to you more: they’re very alike'
}

/**
 * Weighs the titles. Resolves { cards, best, close, personal }:
 *   cards   in the order given: { t, entry, left, taste, score, good, bad, instead }
 *   best    the card to start with, or null with fewer than two to choose from
 *   close   the runner-up is nearly as good
 *   seen    you've finished them all already
 *   personal  your own ratings had a say
 */
export function decide(titles, { realm, entries = [], mood = 'taste' }) {
  const list = indexList(entries, realm), mine = entries || []
  const cards = titles.filter(t => t && !t.error).map(t => {
    const entry = list.get(keyOf(t)) || null
    const before = t.before && list.get(keyOf(t.before))
    return {
      t, entry, left: minutesLeft(t, entry), taste: expect(t, mine, realm), novelty: novelty(t, mine),
      // Someone who has started it knows what came before
      missing: !!t.before && before?.status !== 'Completed' && (!entry || notStarted(entry.status)),
    }
  })
  const allSeen = cards.every(c => c.entry?.status === 'Completed')
  cards.forEach(c => {
    c.value = weigh(c, mood, allSeen)
    c.score = c.taste ? Math.round(c.taste.score * 10) / 10 : null
    Object.assign(c, reasons(c, cards, realm === 'manga' ? 'read' : 'watch'))
  })
  const order = [...cards].sort((a, b) => b.value - a.value)
  const best = cards.length > 1 ? order[0] : null
  if (best) cards.forEach(c => { if (c !== best) c.instead = instead(c, best) })
  return { cards, best, seen: allSeen, close: !!best && best.value - order[1].value < CLOSE, personal: cards.some(c => c.taste) }
}

// ── Side by side ──
const STATES = { finished: 'Finished', running: 'Still running', stopped: 'Stopped', upcoming: 'Not out yet' }
const day = ms => new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const count = (n, word) => (n ? `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}` : '')
const short = n => (n >= 1e6 ? `${one(n / 1e6)}M` : n >= 1e4 ? `${Math.round(n / 1000)}K` : n.toLocaleString('en'))

/**
 * The table: { rows, same }. rows are where the titles differ:
 * { key, label, cells: [{ text, sub, tags, best }] }; `same` says what they share.
 */
export function differences(cards, realm) {
  const manga = realm === 'manga', tmdb = isTmdbRealm(realm)
  const shared = cards.length > 1 ? cards[0].t.genres.filter(g => cards.every(c => c.t.genres.includes(g))) : []
  // The winner of a row is marked only when there is one
  const top = (value, low = false) => {
    const vs = cards.map(value)
    if (vs.filter(v => v != null).length < 2) return () => false
    const target = (low ? Math.min : Math.max)(...vs.filter(v => v != null))
    return c => value(c) === target && vs.filter(v => v === target).length === 1
  }
  const quickest = top(c => c.left || null, true), liked = top(c => c.score), scored = top(c => (c.t.trusted && c.t.score) || null), known = top(c => c.t.followers || null)
  const rough = c => (c.t.rough ? 'About ' : '')
  const rows = [
    ['foryou', 'You’d likely give it', c => ({ text: c.score ? one(c.score) : '', best: liked(c) })],
    ['time', cards.some(c => c.left < c.t.minutes) ? 'Time left' : manga ? 'Time to read' : 'Time to watch', c => ({ text: c.left ? `${rough(c)}${hours(c.left)}` : c.t.state === 'upcoming' ? '' : c.left === 0 ? 'Nothing left' : 'Unknown', sub: c.left ? `${pace(c.left)} at an hour a day` : '', best: quickest(c) })],
    ['length', 'Length', c => ({ text: c.t.film ? hours(c.t.minutes) : count(c.t.units, manga ? 'chapter' : 'episode'), sub: [count(c.t.seasons, 'season'), count(c.t.volumes, 'volume'), !manga && !c.t.film && c.t.units ? `${c.t.unitMinutes} min each` : ''].filter(Boolean).join(', ') })],
    ['state', 'Is it finished?', c => ({ text: STATES[c.t.state] || '', sub: c.t.nextAt > Date.now() ? `Next episode ${day(c.t.nextAt)}` : '' })],
    ['score', tmdb ? 'TMDB score' : 'AniList score', c => ({ text: c.t.score ? one(c.t.score) : '', sub: c.t.score && !c.t.trusted ? 'From few votes' : '', best: scored(c) })],
    ['followers', tmdb ? 'Votes' : manga ? 'Readers' : 'Viewers', c => ({ text: c.t.followers ? short(c.t.followers) : '', best: known(c) })],
    ['genres', 'Genres', c => ({ tags: c.t.genres.map(g => ({ text: g, shared: shared.includes(g), liked: !!c.taste?.liked.includes(g) })) })],
    ['themes', 'Themes', c => ({ tags: c.t.themes.map(g => ({ text: g })) })],
    ['makers', manga ? 'Author' : 'Made by', c => ({ text: listed(c.t.makers) })],
    ['years', 'Years', c => ({ text: c.t.years })],
    ['format', 'Type', c => ({ text: c.t.format })],
    ['source', 'Based on', c => ({ text: c.t.source })],
    ['country', 'From', c => ({ text: c.t.country })],
  ].map(([key, label, cell]) => ({ key, label, cells: cards.map(cell) }))
  const words = cell => cell.text || (cell.tags || []).map(t => t.text).sort().join('|')
  const filled = rows.filter(r => r.cells.some(words))
  const alike = r => cards.length > 1 && !r.cells[0].tags && r.cells.every(c => c.text === r.cells[0].text && c.sub === r.cells[0].sub)
  return { rows: filled.filter(r => !alike(r)), same: filled.filter(alike).map(r => {
    const { text } = r.cells[0], name = r.label.replace(/^You/, 'you')
    if (['format', 'country', 'years', 'length'].includes(r.key)) return text
    if (r.key === 'state') return text.toLowerCase()
    if (r.key === 'source') return `based on ${text === 'Original story' ? 'nothing else' : `a ${text.toLowerCase()}`}`
    if (r.key === 'makers') return `made by ${text}`
    return /^(AniList|TMDB)/.test(name) ? `${name} ${text}` : `${name.toLowerCase()} ${text}`
  }) }
}

/** Titles you planned, the ones most to your taste first (then the newest added). */
export function fromPlan(entries, { realm, plan, taken = [] }) {
  const skip = new Set(taken.map(keyOf))
  const { affinity, dropped } = tasteProfile(entries || [])
  const fit = e => mean((e.genres || []).map(g => (affinity.get(g) || 0) - ((dropped.get(g) || 0) >= 2 ? 0.4 : 0)))
  return (entries || [])
    .filter(e => e.status === plan && !/undefined|null/.test(idOf(e, realm)) && !skip.has(idOf(e, realm)))
    .map(e => ({ e, fit: fit(e), at: new Date(e.createdAt || 0).getTime() }))
    .sort((a, b) => b.fit - a.fit || b.at - a.at)
    .map(({ e }) => { const [kind, id] = idOf(e, realm).split(':'); return { id, kind, title: e.title, cover: e.coverImage } })
}
