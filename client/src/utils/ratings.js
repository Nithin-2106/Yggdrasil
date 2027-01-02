// The other ratings of a title: IMDb (Alfheim, Midgard and Jotunheim) and
// Rotten Tomatoes from the server, and the MyDramaList ones you typed in (see api/_lib/ratings.js)
import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { withCache, Uncached } from './apiCache'

/** → { state: 'ok' | 'off' | 'down', imdb: { score, votes } | null, rt: 0–100 | null } */
export const fetchRatings = (kind, id) => withCache(`ratings:${kind}:${id}`, 6 * 60 * 60 * 1000, async () => {
  const { data } = await axios.get('/api/account/ratings', { params: { kind, id } })
  if (data.state !== 'ok') throw new Uncached(data)
  return data
})

/** IMDb's ratings of many titles: { state, imdb: { 'tv:1': 8.6 }, left: how many still to look up } */
export const fetchImdb = titles => axios.get('/api/account/imdb', { params: { titles: titles.join(',') } }).then(r => r.data)

const short = digits => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: digits })
const SMALL = short(1), LARGE = short(0)
/** 1 → '1 vote', 8,400 → '8.4K votes', 45,210 → '45K votes' */
export const votesText = n => `${(n < 10000 || (n >= 1e6 && n < 1e7) ? SMALL : LARGE).format(n)} ${n === 1 ? 'vote' : 'votes'}`

/** '8.6' or '8,6' → 8.6; null when it isn't a rating from 1 to 10 */
export function readScore(text) {
  const t = text.trim().replace(',', '.'), n = Number(t)
  return /^\d{1,2}(\.\d)?$/.test(t) && n >= 1 && n <= 10 ? n : null
}
/** '45210', '45,210', '45k' or '1.2m' → a number; 0 when left empty, null when unreadable */
export function readVotes(text) {
  const t = text.trim().toLowerCase()
  if (!t) return 0
  const unit = /^(\d{1,4}(?:[.,]\d+)?)\s*([km])$/.exec(t)
  const n = unit ? Math.round(parseFloat(unit[1].replace(',', '.')) * (unit[2] === 'k' ? 1e3 : 1e6)) : /^\d+$|^\d{1,3}([ ,.]\d{2,3})+$/.test(t) ? Number(t.replace(/\D/g, '')) : NaN
  return n <= 99_999_999 ? n : null
}

// ── Yours from MyDramaList ──────────────────────────────────────────────────
const URL = '/api/account/mdl'
const KEEP = 10 * 60 * 1000 // another device may have added some
let known = null // { uid, at, all: Promise<{ 'tv:1': { score, votes } }> }
/** All of yours, as the server has them: { 'tv:1': { score, votes } } */
export const loadMdl = uid => {
  if (known?.uid !== uid || Date.now() - known.at > KEEP) {
    const mine = known = { uid, at: Date.now(), all: axios.get(URL).then(r => r.data || {}) }
    mine.all.catch(() => { if (known === mine) known = null })
  }
  return known.all
}
export const forgetMdl = () => { known = null }
if (typeof window !== 'undefined') for (const ev of ['ygg:account-changed', 'online']) window.addEventListener(ev, forgetMdl)

/**
 * The one of a title: { state: 'loading' | 'ready' | 'failed', rating: { score, votes } | null,
 * save(rating | null), retry }. Nothing is asked for while `uid` is null.
 */
export function useMdl(uid, title) {
  const [got, setGot] = useState({ uid: null }), [tries, setTries] = useState(0)
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    loadMdl(uid).then(all => { if (live) setGot({ uid, all }) }, () => { if (live) setGot({ uid, failed: true }) })
    return () => { live = false }
  }, [uid, tries])
  const save = useCallback(async rating => {
    const { data } = await axios.put(URL, { title, score: rating?.score ?? null, votes: rating?.votes || 0 })
    known = { uid, at: Date.now(), all: Promise.resolve(data) }
    setGot({ uid, all: data })
  }, [uid, title])
  const mine = uid && got.uid === uid ? got : {}
  return {
    state: mine.all ? 'ready' : mine.failed ? 'failed' : 'loading', rating: mine.all?.[title] || null, save,
    retry: () => { setGot({ uid: null }); setTries(n => n + 1) },
  }
}
