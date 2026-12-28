// The MangaUpdates ledger's dates and its "hidden for this title" memory
const MU_HIDDEN_KEY = 'val:mu:hidden'
export function readHiddenLedgers() {
  try {
    const ids = JSON.parse(window.localStorage.getItem(MU_HIDDEN_KEY) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch { return [] }
}
export function setLedgerHidden(id, hidden) {
  try {
    const rest = readHiddenLedgers().filter(x => x !== id)
    window.localStorage.setItem(MU_HIDDEN_KEY, JSON.stringify(hidden ? [...rest, id] : rest))
  } catch { /* storage blocked */ }
}
export function ledgerDate(ymd) {
  if (!ymd) return null
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
