// Which AniList titles are already in the reader's list, read from the
// shared list cache (no request of its own).
import { useAuth } from '../../context/AuthContext'
import { useCached } from './listCache'

const indexCache = new WeakMap()
function indexList(entries) {
  let map = indexCache.get(entries)
  if (!map) {
    map = new Map()
    entries.forEach(e => { if (e.anilistId != null) map.set(Number(e.anilistId), e) })
    indexCache.set(entries, map)
  }
  return map
}

/**
 * The reader's entry for an AniList title, from the shared list cache:
 * `{ signedIn, ready, entry }`. `ready` is false until the list has loaded
 * (callers wait for it, so they never offer "Add" for a title
 * that is already in the list).
 */
export function useListEntry(anilistId) {
  const { user } = useAuth()
  const ready = useCached(user, list => !!list)
  const entry = useCached(user, list => (list && anilistId != null ? (indexList(list).get(Number(anilistId)) ?? null) : null))
  return { signedIn: !!user, ready, entry, user }
}

