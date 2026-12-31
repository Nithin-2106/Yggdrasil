// client/src/pages/Alfheim/entry/entryForm.js
// The entry form's pure rules: the starting form, what a status change
// fills in, and the checks run before saving (no React here)
import { getCover } from '../../../utils/anilistAnimeSearch'
import { normaliseTag } from '../../../utils/tags'

export const API = '/api/media/anime'

export const DISCARD_PROMPT = 'Discard your unsaved changes?'

export const todayString = () => {
  // Local calendar date, in the YYYY-MM-DD form the date inputs store
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// The initial form is built once. For an existing entry a fresh, positive
// AniList episode count replaces the stored (possibly null or stale) total;
// it is applied BEFORE the snapshot so it alone doesn't count as an edit,
// and it is written back on the next Update.
// fallback: { title, cover, format, year } for a new entry
export function buildForm(entry, animeData, { title, cover, format, year }) {
  if (entry) {
    // Tags always load as a clean array, so the form edits (and saves) the
    // ones already there instead of starting from nothing
    let out = { ...entry, customTags: Array.isArray(entry.customTags) ? entry.customTags.map(normaliseTag).filter(Boolean) : [] }
    const freshTotal = Number(animeData?.episodes)
    // Skip it if you're already past it, or the form would open failing its own check.
    if (freshTotal > 0 && (entry.episodes?.current ?? 0) <= freshTotal) {
      out = { ...out, episodes: { ...(entry.episodes || {}), current: entry.episodes?.current ?? 0, total: freshTotal } }
    }
    // An empty or AniList cover is refreshed from current data (AniList
    // sometimes replaces cover files); a custom cover is left alone.
    const freshCover = animeData ? getCover(animeData) : ''
    if (freshCover && freshCover !== entry.coverImage && (!entry.coverImage || /^https:\/\/s4\.anilist\.co\//.test(entry.coverImage))) {
      out = { ...out, coverImage: freshCover }
    }
    return out
  }
  return {
    anilistId:    animeData?.id ?? null,
    title,
    coverImage:   cover,
    status:       'Plan to Watch',
    format,
    rating:       null,
    episodes:     { current: 0, total: animeData?.episodes || null },
    year,
    genres:       animeData?.genres || [],
    review:       '',
    rewatchCount: 0,
    dateStarted:  null,
    dateCompleted:null,
    platforms:    [],
    customTags:   [],
  }
}

// Completed maxes out the episode count and fills in today as the
// completion (and, if empty, start) date; Watching fills in the start date.
// Dates the user set are never overwritten, and the rewatch count is left
// alone: only the user changes it.
// auto: what this form filled in by itself (not typed by the user), updated
// in place. Switching to another status takes it back out, so trying a
// status on doesn't leave stray dates or episodes behind.
export function applyStatus(form, newStatus, auto, today) {
  if (newStatus === form.status) return form
  const next  = { ...form, status: newStatus }
  for (const k of ['dateStarted', 'dateCompleted']) {
    if (auto[k] && next[k] === auto[k]) next[k] = null
    delete auto[k]
  }
  if (auto.episodes && next.episodes?.current === auto.episodes.filled) {
    next.episodes = { ...next.episodes, current: auto.episodes.before }
  }
  delete auto.episodes
  const fill = k => { if (!next[k]) { next[k] = today; auto[k] = today } }
  if (newStatus === 'Completed') {
    const total = next.episodes?.total
    if (total && next.episodes.current !== total) {
      auto.episodes = { before: next.episodes.current ?? 0, filled: total }
      next.episodes = { ...next.episodes, current: total }
    }
    fill('dateStarted')
    fill('dateCompleted')
  } else if (newStatus === 'Watching') {
    fill('dateStarted')
  }
  return next
}

// The fields the user edits in the form
const EDITABLE = ['status', 'rating', 'episodes', 'rewatchCount', 'dateStarted', 'dateCompleted', 'review', 'platforms', 'customTags']

// What was changed in a form (`from` its starting values), on top of the
// entry the list turned out to have already
export function keepEdits(form, from, stored) {
  const kept = EDITABLE.filter(k => JSON.stringify(form[k] ?? null) !== JSON.stringify(from[k] ?? null))
  return { form: { ...stored, ...Object.fromEntries(kept.map(k => [k, form[k]])) }, any: kept.length > 0 }
}

// The first problem with the form's own fields, or '' when there is none
export function formFieldError(form) {
  if (!form.title?.trim()) return 'Title is required'
  const cur = form.episodes?.current, tot = form.episodes?.total
  if ([cur, tot].some(n => n != null && (!Number.isInteger(n) || n < 0))) return 'Episodes must be whole numbers'
  if (cur != null && tot != null && cur > tot) return 'Episodes watched can’t be more than the total'
  if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
    return 'Completion date is before the start date'
  }
  return ''
}
