// The key to the fifth door (api/_lib/gate.js). It lives in this variable and
// nowhere else, so a refresh, a closed tab or a closed app loses it.
import { useEffect, useSyncExternalStore } from 'react'
import axios from 'axios'

let key = null
const heard = new Set()
const keep = k => { if (key === k) return; key = k; heard.forEach(f => f()) }
const subscribe = f => { heard.add(f); return () => heard.delete(f) }
export const shutHel = () => keep(null)
export const helOpen = () => !!key
export const helKey = () => key
export const useHelOpen = () => useSyncExternalStore(subscribe, helOpen)
// Another account, or none
if (typeof window !== 'undefined') window.addEventListener('ygg:account-changed', () => { shutHel(); forgetCode() })

const URL = '/api/account/gate', TIMEOUT = { timeout: 20_000 }
const opens = ({ data }) => keep(data.key)
/** { set, wait }: is there a word yet, and the seconds until it can be said again */
export const askGate = () => axios.get(URL, TIMEOUT).then(r => r.data)
export const speakWord = word => axios.post(URL, { word }, TIMEOUT).then(opens)
export const chooseWord = word => axios.put(URL, { word }, TIMEOUT).then(opens)
// A code already in the mail is still good after the stone has closed
const CODE_MS = 10 * 60_000
let sentAt = 0
export const codeSent = () => Date.now() - sentAt < CODE_MS
export const forgotWord = () => axios.post(`${URL}-forgot`, {}, TIMEOUT).then(() => { sentAt = Date.now() })
export const forgetCode = () => { sentAt = 0 }
export const resetWord = (code, word) => axios.post(`${URL}-reset`, { code, word }, TIMEOUT).then(r => { forgetCode(); opens(r) })
/** Has the server confirm the key; one it no longer accepts is dropped. */
export const checkKey = () => axios.get(`${URL}-inside`, { ...TIMEOUT, headers: { 'X-Gate': key } })
  .catch(err => { if (err.response?.status === 403) shutHel() })

const AWAY_MS = 60_000
/** Calls `leave` when the page closes or has been out of sight for a minute. Returns how to stop. */
export function watchLeaving(leave) {
  let timer = 0, since = 0
  const look = () => {
    clearTimeout(timer)
    if (document.hidden) { since = Date.now(); timer = setTimeout(leave, AWAY_MS); return }
    // (a phone stops the clock of an app that is out of sight)
    if (since && Date.now() - since >= AWAY_MS) leave()
    since = 0
  }
  document.addEventListener('visibilitychange', look)
  window.addEventListener('pagehide', leave)
  return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', look); window.removeEventListener('pagehide', leave) }
}
export function useLeft(leave, on = true) {
  useEffect(() => (on ? watchLeaving(leave) : undefined), [leave, on])
}
