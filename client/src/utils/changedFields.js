// What an entry form saves: only the fields that differ from the entry it
// opened with. Sent whole, a form opened on one device would put back what
// another has changed since: progress, status, dates.

// Blank is blank however it is written, and a day is a day with or without its hour
function plain(v) {
  if (v == null || v === '') return null
  if (typeof v === 'string') return /^\d{4}-\d\d-\d\dT/.test(v) ? v.slice(0, 10) : v
  if (Array.isArray(v)) return v.length ? v.map(plain) : null
  if (typeof v === 'object') {
    const kept = Object.entries(v).filter(([k, x]) => k !== '_id' && plain(x) !== null).sort(([a], [b]) => (a < b ? -1 : 1))
    return kept.length ? kept.map(([k, x]) => [k, plain(x)]) : null
  }
  return v
}

/** The fields of `form` that `stored` (the entry as it was read) doesn't have so already. */
export const changedFields = (form, stored) => Object.fromEntries(
  Object.entries(form).filter(([k, v]) => JSON.stringify(plain(v)) !== JSON.stringify(plain(stored[k]))))
