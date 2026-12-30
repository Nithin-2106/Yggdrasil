// Legends (/legends): your Top 10s of actresses and actors, by where they act.
// What other pages need of it: the lists' names, which one someone belongs
// in, who is in yours, and adding to them.
import { useEffect, useState } from 'react'
import axios from 'axios'

export const REGIONS = ['Korean', 'Chinese', 'Japanese', 'English']
export const WHO = [['f', 'Actresses'], ['m', 'Actors']]
export const LISTS = REGIONS.flatMap(r => WHO.map(([w]) => `${r}-${w}`))
/** 'Korean-f' → 'Korean actresses' */
export const listName = key => `${key.split('-')[0]} ${key.endsWith('f') ? 'actresses' : 'actors'}`

const BY_LANGUAGE = { ko: 'Korean', zh: 'Chinese', cn: 'Chinese', ja: 'Japanese' }
/** Where someone mostly acts, by the languages of what they are best known for, most known first. */
export function regionOf(languages) {
  const n = {}
  languages.slice(0, 12).forEach(l => { const r = BY_LANGUAGE[l] || 'English'; n[r] = (n[r] || 0) + 1 })
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'English'
}
/** TMDB: 1 is a woman, 2 a man */
export const listFor = (gender, languages) => `${regionOf(languages)}-${gender === 1 ? 'f' : 'm'}`

const URL = '/api/account/legends'
let known = null // { uid, ids: Promise }
export const forgetLegendIds = () => { known = null }
// Another account signed in
if (typeof window !== 'undefined') window.addEventListener('ygg:account-changed', forgetLegendIds)

/** One change; resolves everything as it is now (see api/_lib/legends.js). */
export async function changeLegends(body) {
  const { data } = await axios.put(URL, body)
  forgetLegendIds()
  return data
}
export const fetchLegends = () => axios.get(URL).then(r => r.data)

/** Who is in your lists: { person: { list, position } }, position missing on the bench. Empty until known. */
export function useLegendIds(user) {
  const uid = user ? String(user.id ?? user._id) : null
  const [state, setState] = useState({ uid: null, ids: {} })
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    if (known?.uid !== uid) {
      const mine = { uid, ids: axios.get(`${URL}?ids=1`).then(r => r.data || {}) }
      mine.ids.catch(() => { if (known === mine) known = null })
      known = mine
    }
    known.ids.then(ids => { if (live) setState({ uid, ids }) }, () => { /* no marks, then */ })
    return () => { live = false }
  }, [uid])
  return state.uid === uid ? state.ids : {}
}
