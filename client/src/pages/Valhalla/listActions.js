// List changes made outside the entry form: the quick status menu, quick
// add, and Undo after a delete. Each keeps the shared list cache in step,
// so every page that shows the entry updates at once.
import axios from 'axios'
import { getTitle, getYear, getCover, detectMangaType, detectMangaFormat } from '../../utils/anilistSearch'
import { upsertCachedEntry, refreshMangaList, resolveEntryId } from './listCache'
import { announce } from './realmToast'

const API = '/api/media/manga'

export const STATUSES = ['Reading', 'Completed', 'Plan to Read', 'On Hold', 'Dropped']

function todayYMD() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// The same side effects the entry form applies when the status changes:
// Completed maxes out the chapters and dates the finish (and the start, if
// missing); Reading dates the start. Dates already set are kept.
function statusChanges(entry, status) {
  const changes = { status }
  const today = todayYMD()
  if (status === 'Completed') {
    const total = Number(entry.chapters?.total)
    if (total > 0) changes.chapters = { ...entry.chapters, current: total }
    if (!entry.dateCompleted) changes.dateCompleted = today
    if (!entry.dateStarted)   changes.dateStarted   = today
  }
  if (status === 'Reading' && !entry.dateStarted) changes.dateStarted = today
  return changes
}

/**
 * Sets an entry's status straight away (optimistically) and saves it; on
 * failure the old entry comes back and a message says so. Resolves true
 * when saved.
 */
export async function setEntryStatus(entry, status) {
  if (!entry?._id || entry.status === status) return true
  const changes = statusChanges(entry, status)
  upsertCachedEntry({ ...entry, ...changes })
  // An entry added offline may have its real id by now
  let id = entry._id
  try {
    id = await resolveEntryId(entry)
    const res = await axios.put(`${API}/${id}`, changes)
    if (res?.data?._id) upsertCachedEntry(res.data)
    return true
  } catch (err) {
    console.error('Quick status error:', err)
    upsertCachedEntry(id === entry._id ? entry : { ...entry, _id: id })
    announce(err.response?.data?.message || `Couldn’t change “${entry.title}” to ${status}. Try again.`)
    return false
  }
}

/** The list entry a new AniList title starts as. */
export function entryFromMedia(media, status) {
  return {
    title:      getTitle(media),
    anilistId:  media.id,
    coverImage: getCover(media),
    status,
    type:       detectMangaType(media),
    format:     detectMangaFormat(media),
    year:       getYear(media),
    genres:     media.genres || [],
    chapters:   { current: 0, total: media.chapters || null },
    ...(status === 'Reading' ? { dateStarted: todayYMD() } : {}),
  }
}

/**
 * Adds an AniList title to the list. A 409 (already there, from another
 * tab or device) reloads the list so the badge shows the stored entry.
 */
export async function addFromMedia(media, status, user) {
  const payload = entryFromMedia(media, status)
  try {
    const res = await axios.post(API, payload)
    if (res?.data?._id) upsertCachedEntry(res.data)
    else await refreshMangaList(user)
    announce(`Added “${payload.title}” as ${status}`)
    return true
  } catch (err) {
    if (err.response?.status === 409) {
      await refreshMangaList(user).catch(() => {})
      announce(`“${payload.title}” is already in your list`)
      return true
    }
    console.error('Quick add error:', err)
    announce(err.response?.data?.message || `Couldn’t add “${payload.title}”. Try again.`)
    return false
  }
}

// Server-owned fields never go back in a POST. createdAt does, so the
// entry keeps its place in the "Added" order.
const SERVER_FIELDS = ['_id', 'id', 'userId', 'updatedAt', '__v', 'pendingSync']

/** Re-creates a deleted entry from its old data (Undo). Throws on failure. */
export async function restoreEntry(entry) {
  const body = { ...entry }
  SERVER_FIELDS.forEach(k => delete body[k])
  try {
    const res = await axios.post(API, body)
    if (res?.data?._id) upsertCachedEntry(res.data)
  } catch (err) {
    // Already back (restored elsewhere): nothing left to undo
    if (err.response?.status !== 409) throw err
  }
}

/** Shows "Removed “X” — Undo" for an entry just deleted. */
export function announceRemoved(entry) {
  if (!entry) return
  announce(`Removed “${entry.title || 'entry'}” from your list`, () => restoreEntry(entry))
}
