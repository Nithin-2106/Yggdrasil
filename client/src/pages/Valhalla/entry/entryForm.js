// client/src/pages/Valhalla/entry/entryForm.js
// The entry form's rules, kept apart from React so they can be tested:
// what a fresh form holds, what a status change fills in, and what stops
// a save.
import { getCover } from '../../../utils/anilistSearch'
import { STATUS_CONFIG } from '../entryStatus'

// Fields the reader edits in the form. If "Add" turns out to be a duplicate,
// any of these they changed are kept on top of the stored entry.
export const EDITABLE = ['status', 'rating', 'chapters', 'rereadCount', 'dateStarted', 'dateCompleted', 'review', 'platforms', 'customTags']
export const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export const STATUSES = Object.keys(STATUS_CONFIG)

// Today in the form's own date format (YYYY-MM-DD, local day)
export function todayYMD() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Chapters read may be a half chapter (45.5); anything else is refused,
// matching the server's rule.
export const isWholeOrHalf = n => Number.isFinite(n) && n >= 0 && Number.isInteger(n * 2)

/** The first problem that stops a save, or '' when the fields are fine. */
export function formError(form) {
  if (!form.title?.trim()) return 'Title is required'
  const cur = form.chapters?.current, tot = form.chapters?.total
  if (cur != null && !isWholeOrHalf(cur)) return 'Progress must be a whole or half number, like 45 or 45.5'
  if (tot != null && !(Number.isInteger(tot) && tot >= 0)) return 'Total chapters must be a whole number'
  if (cur != null && tot != null && cur > tot) return 'Chapters read can’t be more than the total'
  if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
    return 'Completion date is before the start date'
  }
  return ''
}

// Completed maxes out the chapter count and dates the finish (and the
// start, if missing) as today; Reading dates the start as today. Dates
// the reader already set are never overwritten. The re-read count is left
// alone: finishing a title once isn't a re-read.
// `auto` is what this filled in by itself, updated in place: picking another
// status takes it back out, unless the reader changed it since.
export function withStatus(f, newStatus, today = todayYMD(), auto = {}) {
  const next = { ...f, status: newStatus }
  for (const k of ['dateStarted', 'dateCompleted']) {
    if (auto[k] && next[k] === auto[k]) next[k] = null
    delete auto[k]
  }
  if (auto.chapters && next.chapters?.current === auto.chapters.filled) {
    next.chapters = { ...next.chapters, current: auto.chapters.before }
  }
  delete auto.chapters
  const fill = k => { if (!next[k]) { next[k] = today; auto[k] = today } }
  if (newStatus === 'Completed') {
    const total = next.chapters?.total
    if (total && next.chapters.current !== total) {
      auto.chapters = { before: next.chapters.current ?? 0, filled: total }
      next.chapters = { ...next.chapters, current: total }
    }
    fill('dateCompleted')
    fill('dateStarted')
  }
  if (newStatus === 'Reading') fill('dateStarted')
  return next
}

/** A new entry: Plan to Read, nothing read yet. */
export function buildDefaultForm(mangaData, { title, cover, type, format, year }) {
  return {
    anilistId:    mangaData?.id ?? null,
    title,
    coverImage:   cover,
    status:       'Plan to Read',
    type, format,
    rating:       null,
    chapters:     { current: 0, total: mangaData?.chapters || null },
    year,
    genres:       mangaData?.genres || [],
    review:       '',
    rereadCount:  0,
    dateStarted:  null,
    dateCompleted:null,
    platforms:    [],
    customTags:   [],
  }
}

// For an existing entry, a fresh AniList total replaces the stored one
// (which may be missing or out of date) and is saved on the next Update.
// Skipped when the reader is already past it, so the form never opens
// in an invalid state.
export function buildInitialForm(from, mangaData, defaults) {
  if (!from) return buildDefaultForm(mangaData, defaults)
  const stored = from.chapters || {}
  const chapters = { current: stored.current ?? 0, total: stored.total ?? null }
  const fresh = Number(mangaData?.chapters)
  if (fresh > 0 && (chapters.current || 0) <= fresh) chapters.total = fresh
  // An empty or AniList cover is refreshed from current data (AniList
  // sometimes replaces cover files); a custom cover is left alone.
  const freshCover = mangaData ? getCover(mangaData) : ''
  const keepCover = !freshCover || (from.coverImage && !/^https:\/\/s4\.anilist\.co\//.test(from.coverImage))
  return { ...from, chapters, ...(keepCover ? {} : { coverImage: freshCover }) }
}
