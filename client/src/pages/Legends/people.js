// The people themselves, from TMDB: who they are, their photos and every film
// and series they acted in. Kept small, and on this device with the rest of
// your offline copy (signing out wipes it), so the page opens at once.
import { useEffect, useMemo, useRef, useState } from 'react'
import { idbGet, idbSet } from '../../utils/offlineStore'
import { userId as signedInId } from '../../utils/offline'
import { TMDB_REALMS, TMDB_RULES, inRealm } from '../../utils/tmdbRules'
import { regionOf } from '../../utils/legends'
import { tmdbGet } from '../TmdbRealm/tmdb'
import { tmdbImg } from '../TmdbRealm/entryShared'

const DAY = 24 * 60 * 60 * 1000
const FRESH = 3 * DAY, KEEP = 200, MOST_TITLES = 150, MOST_PHOTOS = 14, AT_ONCE = 4
const storeKey = uid => `u:${uid}:legends:people:v1`

// Talk shows, news, reality and documentaries: they are themselves there
const NOT_ACTING = new Set([10767, 10763, 10764, 99])
const SELF = /\b(self|himself|herself|themselves|themself)\b|\b(uncredited|archive|footage)\b/i
const VARIETY = /夜|音乐|音樂|晚会|晚會|스페셜|요약|\b(awards|festival|gala)\b/i
const SCRIPT = { Korean: /[가-힣]/, Chinese: /[\u4e00-\u9fff]/, Japanese: /[\u3040-\u30ff\u4e00-\u9fff]/ }

/** TMDB's person → { id, name, aka, gender, born, died, from, photo, photos, region, titles }, best known title first. */
export function slimPerson(d) {
  const by = new Map()
  for (const c of d.combined_credits?.cast || []) {
    const film = c.media_type === 'movie'
    if (c.id == null || c.adult || (!film && c.media_type !== 'tv')) continue
    const role = (c.character || '').trim(), name = c.name || c.title || ''
    if (SELF.test(role) || (c.genre_ids || []).some(g => NOT_ACTING.has(g)) || VARIETY.test(`${name} ${c.original_name || c.original_title || ''}`)) continue
    const k = `${film ? 'movie' : 'tv'}:${c.id}`, was = by.get(k)
    if (was) { was.ep = (was.ep || 0) + (c.episode_count || 0); if (!was.role) was.role = role; continue }
    const votes = c.vote_count || 0, score = c.vote_average || 0
    by.set(k, {
      k, id: c.id, film, t: name, d: c.first_air_date || c.release_date || '', p: c.poster_path || '', o: c.original_language || '', c: c.origin_country || [], g: c.genre_ids || [],
      role, ep: c.episode_count || 0, n: c.order ?? 0,
      s: votes >= 8 ? Math.round(score * 10) / 10 : 0,
      // A few votes say little: pulled toward the middle
      w: (votes * score + 40 * 6.8) / (votes + 40),
      v: votes, f: votes * .2 + (c.popularity || 0),
    })
  }
  // A glimpse in one episode, a guest voice, or far down a film's credits isn't their title
  const titles = [...by.values()].filter(t => (t.film ? t.n <= 20 : t.ep !== 1 && (t.ep >= 5 || !t.g.includes(16)))).sort((a, b) => b.f - a.f).slice(0, MOST_TITLES)
  const region = regionOf(titles.map(t => t.o)), photos = (d.images?.profiles || []).map(p => p.file_path).filter(Boolean).slice(0, MOST_PHOTOS)
  return {
    id: d.id, name: d.name || 'Unknown', gender: d.gender || 0, born: d.birthday || '', died: d.deathday || '', from: d.place_of_birth || '',
    aka: SCRIPT[region] ? (d.also_known_as || []).find(n => SCRIPT[region].test(n)) || '' : '',
    photo: d.profile_path || photos[0] || '', photos: [...new Set([d.profile_path, ...photos].filter(Boolean))], region, titles,
  }
}

/** A title as TMDB lists it, for quick add and the realms' rules */
export const asItem = t => ({ id: t.id, [t.film ? 'title' : 'name']: t.t, [t.film ? 'release_date' : 'first_air_date']: t.d, poster_path: t.p, original_language: t.o, origin_country: t.c, genre_ids: t.g })
/** The realm a title belongs in, or null */
export const realmOf = t => { const item = asItem(t); return TMDB_REALMS.find(k => inRealm(TMDB_RULES[k], item)) || null }

export const photoUrl = path => tmdbImg(path, 'w500')

const loadPerson = async id => {
  const d = await tmdbGet(`person/${id}`, { append_to_response: 'combined_credits,images' })
  if (!d?.id) throw new Error(`Failed to load person/${id}`)
  return slimPerson(d)
}

/** Everyone in `ids`, the first ones first: { people: Map, failed: Set, retry }. */
export function usePeople(uid, ids) {
  const [state, setState] = useState({ uid: null, kept: {}, failed: new Set() })
  const want = useRef([]), work = useRef(null)
  const list = ids.join()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!uid) return undefined
    const job = { live: true, kept: null, asked: new Set(), failed: new Set(), busy: 0, unsaved: false }
    work.current = job
    const show = () => { if (job.live) setState({ uid, kept: { ...job.kept }, failed: new Set(job.failed) }) }
    const save = () => {
      job.unsaved = false
      if (signedInId() !== uid) return // signed out meanwhile: nothing is written back
      const newest = Object.entries(job.kept).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP)
      idbSet(storeKey(uid), Object.fromEntries(newest)).catch(() => { /* storage full or blocked */ })
    }
    job.run = () => {
      if (!job.kept) return
      const next = () => want.current.find(i => !job.asked.has(i) && !(Date.now() - job.kept[i]?.at < FRESH))
      const one = async () => {
        for (let i = next(); i != null && job.live; i = next()) {
          job.asked.add(i)
          try { job.kept[i] = { at: Date.now(), v: await loadPerson(i) }; job.unsaved = true }
          catch { if (!job.kept[i]) job.failed.add(i) }
          show()
        }
        if (--job.busy === 0 && job.live) save()
      }
      while (job.busy < AT_ONCE && next() != null) { job.busy++; one() }
    }
    idbGet(storeKey(uid)).catch(() => null).then(stored => {
      if (!job.live) return
      job.kept = stored && typeof stored === 'object' ? { ...stored } : {}
      show(); job.run()
    })
    return () => { job.live = false; if (job.unsaved) save() } // leaving early keeps who is here
  }, [uid, attempt])

  useEffect(() => { want.current = list ? list.split(',').map(Number) : []; work.current?.run?.() }, [list, uid, attempt])

  const { kept, failed } = state.uid === uid ? state : { kept: {}, failed: new Set() }
  const people = useMemo(() => new Map(Object.entries(kept).map(([i, r]) => [Number(i), r.v])), [kept])
  return { people, failed, retry: () => setAttempt(n => n + 1) }
}

/** People by name; the ones who belong in this list first. */
export async function searchPeople(q, key) {
  const { results = [] } = await tmdbGet('search/person', { query: q.trim() })
  const [region, who] = key.split('-')
  const fits = p => {
    const languages = (p.known_for || []).map(k => k.original_language)
    return (p.gender ? (p.gender === 1 ? 'f' : 'm') === who : true) && (!languages.length || regionOf(languages) === region)
  }
  const seen = new Set()
  return results
    .filter(p => p?.id && !p.adult && (p.known_for_department || 'Acting') === 'Acting' && !seen.has(p.id) && seen.add(p.id))
    .map((p, i) => ({ id: p.id, name: p.name, photo: p.profile_path ? photoUrl(p.profile_path) : '', fits: fits(p), i }))
    .sort((a, b) => b.fits - a.fits || !!b.photo - !!a.photo || a.i - b.i)
}
