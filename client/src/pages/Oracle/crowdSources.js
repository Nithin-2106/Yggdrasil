// Every site's ratings for the titles you scored: TMDB's and AniList's come
// with the credits (tasteCredits.js), IMDb's from our server, which looks up
// a few it doesn't know on each call, and MyDramaList's from your account.
import { useEffect, useState } from 'react'
import { fetchImdb, loadMdl } from '../../utils/ratings'
import { forYou, siteLeanings, titleKey } from './siteScores'
import { loadCrowd } from './tasteCredits'
import { ratingOf } from './tasteModel'

const PAGE = 100 // titles asked about at once
const MOST = 400
const ROUNDS = 25 // calls made while the server still has titles to look up

/** The titles to ask IMDb about, the ones you touched last first. */
function imdbTitles(entries, most = MOST) {
  const when = e => Date.parse(e.updatedAt || e.createdAt) || 0
  const keys = entries.filter(e => ratingOf(e) != null && titleKey(e)).sort((a, b) => when(b) - when(a)).map(titleKey)
  return [...new Set(keys)].slice(0, most)
}

const IDLE = { imdb: {}, mdl: {}, state: 'idle', done: 0, total: 0 }
/** { imdb, mdl, state: 'idle' | 'loading' | 'done' | 'more' (some left for next time) | 'off' | 'failed' | 'offline' (IMDb's), done, total, retry } */
export function useExtraRatings(uid, entries) {
  const [got, setGot] = useState({ uid: null }), [tries, setTries] = useState(0)
  useEffect(() => {
    if (!uid || !entries) return undefined
    let live = true
    const say = next => { if (live) setGot(was => ({ ...IDLE, ...(was.uid === uid && was), uid, ...next })) }
    if (entries.some(e => e.__type === 'drama' && ratingOf(e) != null)) loadMdl(uid).then(mdl => say({ mdl }), () => { /* without them */ })
    const titles = imdbTitles(entries)
    const run = async () => {
      if (!titles.length) return say({ state: 'done' })
      if (navigator.onLine === false) return say({ state: 'offline' })
      let imdb = {}, rounds = 0, failed = false, over = 0
      say({ state: 'loading', done: 0, total: titles.length })
      for (let i = 0; i < titles.length; i += PAGE) {
        const part = titles.slice(i, i + PAGE)
        let left = part.length
        // (Every part is asked about once, for what the server has already)
        for (let first = true; first || (left && rounds < ROUNDS); rounds++, first = false) {
          const r = await fetchImdb(part)
          if (!live) return undefined
          imdb = { ...imdb, ...r.imdb }; left = r.left
          if (r.state === 'off') return say({ imdb, state: 'off' })
          say({ imdb, done: i + part.length - left })
          if (r.state !== 'ok') { failed = true; break }
        }
        over += left
      }
      return say({ state: failed ? 'failed' : over ? 'more' : 'done', over })
    }
    run().catch(() => say({ state: 'failed' }))
    return () => { live = false }
  }, [uid, entries, tries])
  // Opened offline: asked once the connection is back
  const waiting = got.uid === uid && got.state === 'offline'
  useEffect(() => {
    if (!waiting) return undefined
    const again = () => setTries(n => n + 1)
    window.addEventListener('online', again, { once: true })
    return () => window.removeEventListener('online', again)
  }, [waiting])
  return { ...(got.uid === uid && uid ? got : IDLE), retry: () => setTries(n => n + 1) }
}

/** For an Info page: how far each site sits from your scores in one realm, { offs: { tmdb: 0.4 }, forYou }. */
export async function readLeanings(uid, entries) {
  const rated = entries.filter(e => ratingOf(e) != null), titles = imdbTitles(rated, PAGE)
  const none = { imdb: {} }
  const [credits, mdl, { imdb }] = await Promise.all([
    loadCrowd(uid, rated),
    rated.some(e => e.__type === 'drama') ? loadMdl(uid).catch(() => ({})) : {},
    titles.length ? fetchImdb(titles).catch(() => none) : none,
  ])
  return { offs: Object.fromEntries(siteLeanings(rated, credits, { imdb, mdl }).map(s => [s.site, s.off])), forYou }
}
