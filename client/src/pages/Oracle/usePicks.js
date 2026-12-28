// What the Oracle suggests: picks for every realm, what you hid, and what you
// added from here.
import { useEffect, useMemo, useState } from 'react'
import { recommendAniList, recommendTmdb } from '../../utils/recommend'
import { TMDB_REALMS } from '../../utils/tmdbRules'
import { addToPlan } from '../../utils/quickAdd'
import { tmdbPosterProps } from '../../utils/display'
import { REALM_KEYS, filmWord, infoHref } from '../../components/featureTheme'

const HIDDEN_KEY = 'ygg:fy-hidden:'

const readHidden = uid => {
  try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY + uid) || '[]')) } catch { return new Set() }
}
const writeHidden = (uid, set) => {
  try { localStorage.setItem(HIDDEN_KEY + uid, JSON.stringify([...set].slice(-500))) } catch { /* storage full */ }
}

function fromAniList(realm, c) {
  const { item } = c
  const length = realm === 'manga' ? item.chapters && `${item.chapters}\u00a0chapters` : item.episodes > 1 && `${item.episodes}\u00a0episodes`
  return {
    key: `${realm}:${item.id}`, realm, item, title: item.title, cover: item.cover || item.thumb, href: infoHref(realm, item.id),
    year: item.year, length: length || (realm === 'anime' && item.format === 'MOVIE' ? 'Film' : ''), score: item.score, from: c.seedTitle, others: (c.seeds || 1) - 1,
    reason: c.reason, seedCover: c.seedCover, seedRealm: c.seedRealm,
  }
}
function fromTmdb(c) {
  const { item, realm } = c
  const poster = tmdbPosterProps(item.poster_path, '300px')
  return {
    key: `${realm}:${c.key}`, realm, item, kind: item.kind, title: item.name || item.title || item.original_name || 'Untitled',
    cover: poster.src, srcSet: poster.srcSet, href: infoHref(realm, item.id, item.kind),
    year: String(item.first_air_date || item.release_date || '').slice(0, 4), length: item.kind === 'movie' ? filmWord(realm) : 'Series', score: item.vote_average,
    from: c.seedTitle, others: c.seeds - 1,
  }
}

const fromRealm = tv => tv && { cards: tv.items.map(fromTmdb), seeds: tv.seeds, failed: tv.failed }

const NONE = { anime: [], manga: [], cross: [], seeds: { anime: 0, manga: 0 }, failed: true }

const PATIENCE = 8000

/** Picks for `lists`, per realm: null while they load. `late`: some are taking long. */
function usePicks(lists, uid) {
  const [found, setFound] = useState({ lists: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    const hidden = readHidden(uid)
    const set = patch => { if (live) setFound(f => ({ ...(f.lists === lists && f.attempt === attempt ? f : {}), lists, attempt, ...patch })) }
    recommendAniList(lists, hidden).catch(() => NONE).then(al => set({ al }))
    for (const r of TMDB_REALMS) {
      recommendTmdb(r, lists[r], hidden).catch(() => ({ items: [], seeds: 0, failed: true })).then(tv => set({ [r]: tv }))
    }
    const timer = setTimeout(() => set({ late: true }), PATIENCE)
    return () => { live = false; clearTimeout(timer) }
  }, [lists, uid, attempt])
  const { al, drama, screen, late } = found.lists === lists && found.attempt === attempt ? found : {}
  return useMemo(() => ({
    late,
    retry: () => setAttempt(n => n + 1),
    anime: al && { cards: al.anime.map(c => fromAniList('anime', c)), seeds: al.seeds.anime, failed: al.failed && !al.anime.length },
    manga: al && { cards: al.manga.map(c => fromAniList('manga', c)), seeds: al.seeds.manga, failed: al.failed && !al.manga.length },
    drama: fromRealm(drama),
    screen: fromRealm(screen),
    cross: al ? al.cross.map(c => fromAniList(c.realm, c)) : [],
  }), [al, drama, screen, late])
}

/** Everything the page needs to show picks for `realm` ('all' or one). */
export function useOracle(lists, uid, realm, undo) {
  const picks = usePicks(lists, uid)
  const [hidden, setHidden] = useState(() => readHidden(uid))
  const [added, setAdded] = useState({}) // key -> 'busy' | 'ok' | what went wrong

  const keep = change => setHidden(was => {
    const next = new Set(was)
    change(next)
    writeHidden(uid, next)
    return next
  })
  const hide = c => {
    keep(s => s.add(c.key))
    undo.show(`“${c.title}” won’t be suggested again`, () => keep(s => s.delete(c.key)))
  }
  const add = async c => {
    setAdded(a => ({ ...a, [c.key]: 'busy' }))
    try {
      await addToPlan(c.realm, c.item, { kind: c.kind })
      setAdded(a => ({ ...a, [c.key]: 'ok' }))
    } catch (err) {
      setAdded(a => ({ ...a, [c.key]: err.message || 'Couldn’t add it' }))
    }
  }

  const here = realm === 'all' ? REALM_KEYS : [realm]
  const coming = here.filter(r => !picks[r])
  const open = r => (picks[r]?.cards || []).filter(c => !hidden.has(c.key))
  // Each realm's best, then each one's second, and so on
  const lined = coming.length && !picks.late ? [] : Array.from({ length: 12 }, (_, i) => here.map(r => open(r)[i])).flat().filter(Boolean)
  // At most two from the same story: long franchises have a dozen
  const told = {}
  const cross = picks.cross
    .filter(c => !hidden.has(c.key) && (realm === 'all' || c.realm === realm || c.seedRealm === realm))
    .filter(c => { told[c.from] = (told[c.from] || 0) + 1; return told[c.from] <= 2 })
  return {
    lined, cross, waiting: coming.length > 0 && !lined.length, retry: picks.retry,
    failed: here.filter(r => picks[r]?.failed),
    seeded: here.some(r => picks[r]?.seeds),
    act: { added, onAdd: add, onHide: hide },
  }
}
