// List changes made outside the entry form: quick add and Undo after a
// delete. Each keeps the shared list cache in step,
// so every page that shows the entry updates at once.
import axios from 'axios'
import { getTitle, getYear, getCover, detectMangaType, detectMangaFormat } from '../../utils/anilistSearch'
import { upsertCachedEntry, removeCachedEntry, refreshMangaList, resolveEntryId } from './listCache'
import { announce } from './realmToast'
import { announceListChange } from '../../utils/quickAdd'

const API = '/api/media/manga'

function todayYMD() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The list entry a new AniList title starts as. */
function entryFromMedia(media, status) {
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
    const saved = res?.data
    if (saved?._id) upsertCachedEntry(saved)
    else await refreshMangaList(user, { fresh: true })
    announce(`Added “${payload.title}” as ${status}`, saved?._id ? async () => {
      const id = await resolveEntryId(saved) // added offline and synced since
      await axios.delete(`${API}/${id}`)
      removeCachedEntry(id)
    } : undefined)
    return true
  } catch (err) {
    if (err.response?.status === 409) {
      await refreshMangaList(user, { fresh: true }).catch(() => {})
      announce(`“${payload.title}” was already in your list`)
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
async function restoreEntry(entry) {
  const body = { ...entry }
  SERVER_FIELDS.forEach(k => delete body[k])
  try {
    const res = await axios.post(API, body)
    if (res?.data?._id) upsertCachedEntry(res.data)
  } catch (err) {
    if (err.response?.status !== 409) throw err
    // Already back (restored elsewhere): nothing left to undo, only to show
    announceListChange('manga')
  }
}

/** Shows "Removed “X” — Undo" for an entry just deleted. */
export function announceRemoved(entry) {
  if (!entry) return
  announce(`Removed “${entry.title || 'entry'}” from your list`, () => restoreEntry(entry))
}
