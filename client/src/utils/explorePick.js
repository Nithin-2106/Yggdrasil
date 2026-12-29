// The Dashboards' Explore rail: a handful of random titles drawn from a
// broad pool (each realm builds its own, see the Dashboard bundles). Plain
// functions only, shared by every realm.
//
// What a draw guarantees, in order of importance (each rule is relaxed only
// when the pool is too small to keep it):
//   1. no duplicates, and nothing still on screen from the last draw
//   2. one title per franchise ("Slime" and "Slime Season 3" never together)
//   3. nothing already in the reader's list, nor a sequel of something in it
//   4. no repeats on refresh until every title in the pool has been shown
// Better-rated titles are a little more likely, so the rail leans towards
// good picks while staying random.

export const EXPLORE_COUNT = 16 // drawn; the box shows as many as it has room for

const NUMBER_WORDS = 'second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|final|last|new|2nd|3rd|[4-9]th|1[0-9]th'

// A title reduced to its franchise: sequel, season, part and film markers,
// subtitles after ": " / " - " and punctuation go; what is left names the
// series. Returns '' for titles too short to compare safely.
export function franchiseKey(title) {
  let t = String(title || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  // A subtitle after ": " or " - " ("Attack on Titan: The Final Season")
  t = t.split(/\s*:\s+|\s+[-–—]\s+/)[0]
  t = t
    .replace(/\(\d{4}\)/g, ' ')
    .replace(new RegExp(`\\b(${NUMBER_WORDS})\\s+(season|part|cour|stage|series|chapter|arc)\\b`, 'g'), ' ')
    .replace(/\b(season|part|cour|stage|chapter|arc|vol(ume)?|book)\s*(\d+|[ivx]+)\b/g, ' ')
    .replace(/\b(the\s+)?(movie|film|ova|ona|specials?|recap|picture drama)\b/g, ' ')
    .replace(/\b(s\d+|\d+(st|nd|rd|th))\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // Trailing sequel numbers ("Haikyu!! 2", "Mob Psycho 100 II")
  const trailing = /\s+(\d+|ii|iii|iv|v|vi|vii|viii|ix|x)$/
  while (trailing.test(t)) t = t.replace(trailing, '')
  return t.length >= 3 ? t : ''
}

/** Every franchise key of a title's names (English, romaji, original …). */
export function franchiseKeys(...titles) {
  const keys = new Set()
  for (const title of titles) {
    const k = franchiseKey(title)
    if (k) keys.add(k)
  }
  return [...keys]
}

// Weighted random order (Efraimidis–Spirakis): each item gets
// rand^(1/weight), highest first. Weight 1 is plain shuffling.
function weightedOrder(items, weightOf, rng) {
  return items
    .map(item => {
      const w = Math.max(0.05, Number(weightOf(item)) || 1)
      return { item, k: Math.pow(Math.max(rng(), 1e-12), 1 / w) }
    })
    .sort((a, b) => b.k - a.k)
    .map(x => x.item)
}

/**
 * A weight from a 0–100 score: unscored titles 1, a 60 about 0.8, an 85
 * about 1.6. Keeps the draw random but leaning towards well-liked titles.
 */
export function scoreWeight(score100) {
  const s = Number(score100)
  if (!Number.isFinite(s) || s <= 0) return 1
  return Math.min(2, Math.max(0.5, 0.8 + (s - 60) / 30))
}

/**
 * Draws `count` titles from `pool`.
 *   exclude    ids already in the reader's list
 *   avoidKeys  franchise keys of the reader's list
 *   seen       ids shown since the pool was last exhausted
 *   current    ids on screen now (never repeated straight away)
 *   keysOf     item -> franchise keys
 *   weightOf   item -> weight (see scoreWeight)
 * Returns { items, seen }: the draw and the updated "seen" ids (a fresh
 * cycle starts once the unseen titles run out).
 */
export function pickExplore(pool, {
  count = EXPLORE_COUNT,
  exclude = new Set(),
  avoidKeys = new Set(),
  seen = new Set(),
  current = [],
  keysOf = () => [],
  weightOf = () => 1,
  rng = Math.random,
} = {}) {
  const ids = new Set()
  const unique = (pool || []).filter(item => {
    if (!item || item.id == null || ids.has(item.id)) return false
    ids.add(item.id)
    return true
  })
  const order = weightedOrder(unique, weightOf, rng)
  const keys = new Map(order.map(item => [item.id, keysOf(item) || []]))
  const now = new Set(current)
  const inList = item => exclude.has(item.id)
  const listFranchise = item => keys.get(item.id).some(k => avoidKeys.has(k))

  const picked = []
  const pickedIds = new Set()
  const pickedKeys = new Set()
  let freshCycle = false
  // Each pass keeps fewer rules; a later pass only fills what is left
  const passes = [
    { fresh: true,  list: false, listFranchise: false, sameFranchise: false, onScreen: false },
    { fresh: true,  list: false, listFranchise: true,  sameFranchise: false, onScreen: false },
    { fresh: false, list: false, listFranchise: true,  sameFranchise: false, onScreen: false },
    { fresh: false, list: false, listFranchise: true,  sameFranchise: false, onScreen: true },
    { fresh: false, list: true,  listFranchise: true,  sameFranchise: false, onScreen: true },
    { fresh: false, list: true,  listFranchise: true,  sameFranchise: true,  onScreen: true },
  ]
  for (const pass of passes) {
    if (picked.length >= count) break
    if (!pass.fresh) freshCycle = true
    for (const item of order) {
      if (picked.length >= count) break
      if (pickedIds.has(item.id)) continue
      if (pass.fresh && seen.has(item.id)) continue
      if (!pass.onScreen && now.has(item.id)) continue
      if (!pass.list && inList(item)) continue
      if (!pass.listFranchise && listFranchise(item)) continue
      const k = keys.get(item.id)
      if (!pass.sameFranchise && k.some(x => pickedKeys.has(x))) continue
      picked.push(item)
      pickedIds.add(item.id)
      k.forEach(x => pickedKeys.add(x))
    }
  }

  // Once the unseen titles ran out, the next cycle starts with this draw
  const nextSeen = freshCycle ? new Set(pickedIds) : new Set([...seen, ...pickedIds])
  // Ids no longer in the pool are forgotten
  for (const id of nextSeen) if (!ids.has(id)) nextSeen.delete(id)
  return { items: picked, seen: nextSeen }
}

// ── Memory ────────────────────────────────────────────────────────────────────
// The draw on show (and what has been seen) is kept for the browser tab, so
// coming back to the Dashboard shows the same titles; only the refresh
// button draws again.
const memory = new Map()

export function readExploreMemory(key) {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (raw) {
      const saved = JSON.parse(raw)
      if (Array.isArray(saved?.ids)) return { ids: saved.ids, seen: Array.isArray(saved.seen) ? saved.seen : [] }
    }
  } catch { /* storage blocked: fall back to this page's memory */ }
  return memory.get(key) || null
}

export function writeExploreMemory(key, ids, seen) {
  const value = { ids: [...ids], seen: [...seen] }
  memory.set(key, value)
  try { window.sessionStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ }
}

/**
 * The remembered draw, when every title of it is still in the pool (a pool
 * rebuilt without them starts afresh), else null. `opts` are pickExplore's:
 * titles that have joined the reader's list since (or a sequel of one) are
 * swapped, in place, for fresh picks; the rest stay where they were.
 */
export function recallExplore(saved, pool, count = EXPLORE_COUNT, opts = {}) {
  if (!saved?.ids?.length || saved.ids.length > count) return null
  const byId = new Map((pool || []).map(item => [item.id, item]))
  const items = saved.ids.map(id => byId.get(id))
  if (items.some(item => !item)) return null
  const seen = new Set((saved.seen || []).filter(id => byId.has(id)))
  items.forEach(item => seen.add(item.id))

  const { exclude = new Set(), avoidKeys = new Set(), keysOf = () => [] } = opts
  const stale = item => exclude.has(item.id) || (keysOf(item) || []).some(k => avoidKeys.has(k))
  if (!items.some(stale)) return { items, seen }

  const kept = items.filter(item => !stale(item))
  const keptIds = new Set(kept.map(item => item.id))
  // Fill from the rest of the pool, away from the kept titles' franchises
  const fill = pickExplore((pool || []).filter(item => !keptIds.has(item?.id)), {
    ...opts,
    count: items.length - kept.length,
    avoidKeys: new Set([...avoidKeys, ...kept.flatMap(item => keysOf(item) || [])]),
    seen,
    current: items.map(item => item.id),
  })
  const extra = [...fill.items]
  const next = items.map(item => (stale(item) ? extra.shift() : item)).filter(Boolean)
  return { items: next, seen: new Set([...fill.seen, ...keptIds]) }
}

// The Dashboard tells ten trending titles in full (the slides, which need a
// wide picture, and the box after them), all from the first of the list: the
// others are kept without their words and banner
const TOLD = 20
export const tellFirst = list => list.map((m, i) => (i < TOLD ? m : { ...m, bannerImage: undefined, description: undefined }))
