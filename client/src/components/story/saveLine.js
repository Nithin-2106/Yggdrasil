// Saves made one after another (your progress on the Info page) wait in line:
// every press shows at once and is sent in turn, so quick presses in a row all
// count. If one can't be saved, those behind it are let go and your list
// shows what was really kept.
const FAILED = 'That couldn’t be saved. Check your connection and try again.'

export function createSaveLine() {
  let tail = Promise.resolve(), waiting = 0, failed = false, note = null
  const kept = new Map() // entry id → what the server has, and how to show it
  return {
    /** Changes an entry. tell(words) hears how a run of presses ended: `done`, or what went wrong. */
    edit(list, entry, patch, done, tell) {
      const next = { ...entry, ...patch }
      if (!kept.has(entry._id)) kept.set(entry._id, { entry, list })
      list.show(next)
      waiting++
      tail = tail.then(async () => {
        try {
          if (!failed) {
            kept.set(entry._id, { entry: await list.save(entry, patch) || next, list })
            note = done
          }
        } catch (err) { failed = true; note = err?.response?.data?.message || FAILED }
        if (--waiting) return
        kept.forEach(k => k.list.show(k.entry))
        kept.clear()
        const last = note
        failed = false
        note = null
        tell(last)
      })
    },
  }
}
