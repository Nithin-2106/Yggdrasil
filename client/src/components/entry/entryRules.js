// The add/edit form's rules, the same in every realm and kept apart from
// React so they can be tested: what a status change fills in, what stops a
// save, and what is kept when a title turns out to be in the list already.
// `count` is what a realm counts progress in: 'episodes' or 'chapters'.
import { normaliseTag } from '../../utils/tags'

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// Completed maxes out the count and fills in today as the finish (and, if
// empty, the start); Watching or Reading fills in the start. Dates already
// set are never overwritten, and the times watched or read are left alone:
// finishing a title once isn't a repeat.
// auto: what this filled in by itself (not typed by the user), updated in
// place. Picking another status takes it back out, so trying a status on
// doesn't leave stray dates or progress behind.
export function applyStatus(form, status, auto, today, count = 'episodes') {
  if (status === form.status) return form
  const next = { ...form, status }
  const set = current => { next[count] = { ...next[count], current } }
  for (const k of ['dateStarted', 'dateCompleted']) {
    if (auto[k] && next[k] === auto[k]) next[k] = null
    delete auto[k]
  }
  if (auto.count) {
    const { before, filled, season } = auto.count
    const now = next[count]?.current
    if ((next.season?.current ?? null) !== season) {
      // Another season was picked since: none of it is watched yet
      if (now === next[count]?.total) set(0)
    } else if (now === filled) set(before)
    delete auto.count
  }
  const fill = k => { if (!next[k]) { next[k] = today; auto[k] = today } }
  if (status === 'Completed') {
    const total = next[count]?.total
    if (total && next[count].current !== total) {
      auto.count = { before: next[count].current ?? 0, filled: total, season: next.season?.current ?? null }
      set(total)
    }
    fill('dateStarted')
    fill('dateCompleted')
  } else if (status === 'Watching' || status === 'Reading') fill('dateStarted')
  return next
}

// The fields the user edits in the form
const EDITABLE = [
  'type', 'format', 'coverImage', 'status', 'rating', 'season', 'episodes', 'chapters', 'rewatchCount', 'rereadCount',
  'dateStarted', 'dateCompleted', 'review', 'platforms', 'customTags',
]

// What was changed in a form (`from`: its starting values), on top of the
// entry the list turned out to have already
export function keepEdits(form, from, stored) {
  const kept = EDITABLE.filter(k => !same(form[k], from[k]))
  // A count belongs to its season
  if (kept.includes('episodes') && !kept.includes('season') && !same(form.season?.current, stored.season?.current)) kept.push('season')
  return { form: { ...stored, ...Object.fromEntries(kept.map(k => [k, form[k]])) }, any: kept.length > 0 }
}

const isWhole = n => Number.isInteger(n) && n >= 0
// Chapters read may be a half chapter (45.5), as the server allows
const isWholeOrHalf = n => n >= 0 && Number.isInteger(n * 2)

/** The first problem that stops a save, or '' when the form is fine. */
export function formError(form, { count = 'episodes', platName = '', platUrl = '' } = {}) {
  if (!form.title?.trim()) return 'Title is required'
  const { current, total } = form[count] || {}
  if (count === 'chapters') {
    if (current != null && !isWholeOrHalf(current)) return 'Progress must be a whole or half number, like 45 or 45.5'
    if (total != null && !isWhole(total)) return 'Total chapters must be a whole number'
  } else if ([current, total].some(n => n != null && !isWhole(n))) return 'Episodes must be whole numbers'
  // (a total of 0 means it isn't known)
  if (total > 0 && current > total) return `${count === 'chapters' ? 'Chapters read' : 'Episodes watched'} can’t be more than the total`
  if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) return 'Completion date is before the start date'
  if (!platName.trim() && platUrl.trim()) return 'Give the platform a name, or clear its URL'
  return ''
}

const cleanTags = tags => (Array.isArray(tags) ? tags.map(normaliseTag).filter(Boolean) : [])

/**
 * The form's starting values for an AniList title. `facts` is what the realm
 * reads from it: { title, cover, year, format, type? }.
 * For an entry already in the list, AniList's total replaces the stored one,
 * which may be missing or out of date (it is saved with the next change).
 * Not when you're already past it, or the form would open failing its own
 * check. An empty or AniList cover is refreshed too, as AniList sometimes
 * replaces the files; your own cover is left alone.
 */
export function anilistForm(entry, media, facts, count) {
  const chapters = count === 'chapters'
  if (entry) {
    const stored = entry[count] || {}, fresh = Number(media?.[count])
    const current = stored.current ?? 0
    const cover = media && facts.cover && (!entry.coverImage || /^https:\/\/s4\.anilist\.co\//.test(entry.coverImage)) ? facts.cover : entry.coverImage
    return {
      ...entry, coverImage: cover, customTags: cleanTags(entry.customTags),
      [count]: { ...stored, current, total: fresh > 0 && current <= fresh ? fresh : stored.total ?? null },
    }
  }
  const { title, cover, year, format, type } = facts
  return {
    anilistId: media?.id ?? null,
    title,
    coverImage: cover,
    status: chapters ? 'Plan to Read' : 'Plan to Watch',
    ...(type ? { type } : {}),
    format,
    rating: null,
    [count]: { current: 0, total: media?.[count] || null },
    year,
    genres: media?.genres || [],
    review: '',
    [chapters ? 'rereadCount' : 'rewatchCount']: 0,
    dateStarted: null,
    dateCompleted: null,
    platforms: [],
    customTags: [],
  }
}
