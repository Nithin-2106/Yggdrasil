// What the parts of the Account page share: where they ask, how they say what
// went wrong, and the copies the site keeps.
import { useEffect, useState } from 'react'
import axios from 'axios'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { announceListChange } from '../../utils/quickAdd'
import { reloadSmartLists } from '../../utils/smartLists'
import { forgetLegendIds } from '../../utils/legends'
import { forgetMdl } from '../../utils/ratings'
import { flushOutbox, getOfflineStatus } from '../../utils/offline'

export const API = '/api/account'

/** An error as a sentence: the server's own words, or why it couldn't be asked. */
export const fail = (err, fallback) =>
  !err?.response ? (err?.message && !/Network|timeout/i.test(err.message) ? err.message : 'Couldn’t reach the server. Check your connection and try again.')
    : err.response.data?.message || fallback

export const titles = n => `${n.toLocaleString()} ${n === 1 ? 'title' : 'titles'}`
export const day = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const REALM_OF = Object.fromEntries(REALM_KEYS.map(k => [k, `${REALM_META[k].name} (${REALM_META[k].sub.toLowerCase()})`]))

// Changes made offline must reach the server first: they belong in the copy
export async function sendUnsaved() {
  await flushOutbox()
  if (getOfflineStatus().pending) throw new Error('Some changes made offline aren’t saved yet. Connect to the internet and try again.')
}

/** Puts a copy ({ id }) or a file ({ file }) back, then refreshes every list. Resolves to a sentence. */
export async function bringBack(what, mode) {
  await sendUnsaved()
  const { data } = await axios.post(`${API}/restore`, { ...what, mode })
  REALM_KEYS.forEach(announceListChange)
  reloadSmartLists(); forgetLegendIds(); forgetMdl()
  const unread = data.invalid ? ` ${titles(data.invalid)} couldn’t be read.` : ''
  if (mode === 'replace') return `Done. Everything is as it was, with ${titles(data.added)}.${unread}`
  return `Done. ${data.added ? `${titles(data.added)} brought back` : 'No titles were missing'}${data.kept ? `, ${data.kept.toLocaleString()} already there` : ''}.${unread}`
}

/** The copies the site keeps, and whether each month's is emailed: { data: { copies, email }, error, load, saveNow, setEmail }. */
export function useCopies(userId) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = () => axios.get(`${API}/backups`)
    .then(r => { setData(r.data); setError('') })
    .catch(err => setError(fail(err, 'Couldn’t load your copies.')))
  useEffect(() => { if (userId) load() }, [userId])
  const saveNow = async () => {
    await sendUnsaved()
    await axios.post(`${API}/backup-now`)
    await load()
    return 'A copy of everything is saved.'
  }
  const setEmail = async on => {
    const { data: r } = await axios.put(`${API}/backup-email`, { on })
    setData(d => ({ ...d, email: r.email }))
    return r.email ? 'You’ll get each month’s copy by email. The first comes within a day or so.' : 'The monthly email is off.'
  }
  return { data, error, load, saveNow, setEmail }
}
