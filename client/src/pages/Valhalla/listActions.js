// Undo after a delete. It keeps the shared list cache in step, so every page
// that shows the entry updates at once.
import axios from 'axios'
import { upsertCachedEntry } from './listCache'
import { announce } from './realmToast'
import { isOfflineId } from '../../utils/offline'
import { announceListChange } from '../../utils/quickAdd'

const API = '/api/media/manga'

// Server-owned fields never go back in a POST. createdAt does, so the
// entry keeps its place in the "Added" order (one that never reached the
// server is simply added).
const SERVER_FIELDS = ['_id', 'id', 'userId', 'updatedAt', '__v', 'pendingSync']

/** Re-creates a deleted entry from its old data (Undo). Throws on failure. */
async function restoreEntry(entry) {
  const body = { ...entry }
  SERVER_FIELDS.forEach(k => delete body[k])
  if (isOfflineId(entry._id)) delete body.createdAt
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
