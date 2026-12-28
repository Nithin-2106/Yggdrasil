// Saves made one after another (the Story map, the + buttons) wait in line: every press shows at once and is
// sent in turn, so quick presses in a row all count. If one can't be saved,
// those behind it are let go and your list shows what was really kept.
const FAILED = 'That couldn’t be saved. Check your connection and try again.'

/** tell(note) hears how a run of presses ended: { text, undo?, bad? } or null. */
export function createSaveLine() {
  let tail = Promise.resolve(), waiting = 0, failed = false, note = null
  const names = new Set()  // one of each named job at a time
  const kept = new Map()   // entry id → what the server has, and how to show it

  function add(name, work, tell) {
    if (name && names.has(name)) return
    names.add(name)
    waiting++
    tail = tail.then(async () => {
      try { if (!failed) note = await work() || null }
      catch (err) { failed = true; note = { text: err?.response?.data?.message || FAILED, bad: true } }
      names.delete(name)
      if (--waiting) return
      kept.forEach(({ entry, list }) => list.show(entry))
      kept.clear()
      const last = note
      failed = false
      note = null
      tell(last)
    })
  }
  return {
    add,
    /** Changes an entry; `done` is the note to show once it is saved. */
    edit(list, entry, patch, done, tell) {
      const next = { ...entry, ...patch }
      if (!kept.has(entry._id)) kept.set(entry._id, { entry, list })
      list.show(next)
      add('', async () => {
        kept.set(entry._id, { entry: await list.save(entry, patch) || next, list })
        return done
      }, tell)
    },
  }
}
