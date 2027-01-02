// What a site's rating would probably be from you, on a title you haven't
// scored: its rating less what that site usually gives above your own scores
// in this realm (pages/Oracle/siteScores.js). Worked out once the page is idle.
import { useEffect, useState } from 'react'
import axios from 'axios'
import { REALM_KEYS } from '../components/featureTheme'
import { deviceList } from './offline'

const idle = run => {
  if (window.requestIdleCallback) { const id = requestIdleCallback(run, { timeout: 2500 }); return () => cancelIdleCallback(id) }
  const id = setTimeout(run, 800)
  return () => clearTimeout(id)
}

async function read(uid, realm) {
  // (This device's copy is as new as the last look at the list)
  const mine = await deviceList(realm)
  const list = Array.isArray(mine) ? mine : (await axios.get(`/api/media/${realm}`)).data
  const { readLeanings } = await import('../pages/Oracle/crowdSources')
  return readLeanings(uid, (Array.isArray(list) ? list : []).map(e => ({ ...e, __type: realm })))
}

// One reading does for every page opened in the next few minutes, until something is saved
const KEEP = 5 * 60 * 1000
const kept = new Map() // 'uid:realm' → { at, all: Promise }
for (const ev of ['ygg:saved', 'ygg:list-changed', 'ygg:account-changed']) window.addEventListener(ev, () => kept.clear())
function readOnce(uid, realm) {
  const key = `${uid}:${realm}`, had = kept.get(key)
  if (had && Date.now() - had.at < KEEP) return had.all
  const mine = { at: Date.now(), all: read(uid, realm) }
  kept.set(key, mine)
  mine.all.catch(() => { if (kept.get(key) === mine) kept.delete(key) })
  return mine.all
}

/** → (site, score) => 8.1, or null while there is nothing to go by. Nothing is read while `uid` is null. */
export function useForYou(uid, realm) {
  const [got, setGot] = useState({ key: null })
  const key = uid && REALM_KEYS.includes(realm) ? `${uid}:${realm}` : null
  useEffect(() => {
    if (!key) return undefined
    let live = true
    const stop = idle(() => readOnce(uid, realm).then(r => { if (live) setGot({ key, ...r }) }, () => { /* the line just doesn't show */ }))
    return () => { live = false; stop() }
  }, [key, uid, realm])
  return (site, score) => {
    const off = got.key === key && key ? got.offs[site] : undefined
    return off === undefined || !(Number(score) > 0) ? null : got.forYou(Number(score), off)
  }
}
