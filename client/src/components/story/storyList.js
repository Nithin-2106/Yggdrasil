// The Story map's hand on a realm's list: find a part's entry, change it, add
// one, take one out. A realm passes how its own shared list does each, so
// every other page of the realm shows the change at once.
import axios from 'axios'

/**
 * find(part) → its entry or null      upsert(entry), remove(id): the shared list
 * payload(part) → a new entry's data  idOf(entry): its real id (may be a promise)
 * reload(): fetch the list again
 */
export function storyList({ api, find, payload, upsert, remove, idOf = e => e._id, reload, ...state }) {
  return {
    ...state, find, show: upsert,
    /** Saves a change; resolves the entry as the server has it. */
    async save(entry, patch) {
      const { data } = await axios.put(`${api}/${await idOf(entry)}`, patch)
      return data?._id ? data : null
    },
    /** Resolves the new entry; null when it was in the list after all. */
    async create(part, patch) {
      try {
        const { data } = await axios.post(api, { ...payload(part), ...patch })
        if (data?._id) { upsert(data); return data }
      } catch (err) {
        if (err.response?.status !== 409) throw err
      }
      await reload()
      return null
    },
    async drop(entry) {
      const id = await idOf(entry)
      await axios.delete(`${api}/${id}`)
      remove(id)
    },
  }
}
