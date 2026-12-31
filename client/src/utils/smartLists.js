// Smart lists: saved filters shown as extra choices in My List. The rules are
// checked here, in the browser, against the realm's list; the set of lists
// is stored on the account (GET/PUT /api/account/smart-lists).
import { useEffect, useState } from 'react'
import axios from 'axios'
import { hasTag } from './tags'

export const EMPTY_RULES = {
  statuses: [], tags: [], tagMode: 'any', genres: [], formats: [],
  minRating: null, maxRating: null, unrated: false,
  yearFrom: null, yearTo: null, minLength: null, maxLength: null,
  unfinished: false, addedWithinDays: null,
}

const progressOf = e => e?.episodes?.current ?? e?.chapters?.current ?? 0
const totalOf = e => e?.episodes?.total ?? e?.chapters?.total ?? null
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v))

/** True when an entry passes every rule that is set. */
export function matchesRules(entry, rawRules, now = Date.now()) {
  const r = { ...EMPTY_RULES, ...(rawRules || {}) }
  if (r.statuses?.length && !r.statuses.includes(entry.status)) return false
  if (r.formats?.length && !r.formats.includes(entry.format) && !r.formats.includes(entry.type)) return false
  if (r.genres?.length) {
    const g = new Set((entry.genres || []).map(x => String(x).toLowerCase()))
    if (!r.genres.every(x => g.has(String(x).toLowerCase()))) return false
  }
  if (r.tags?.length) {
    const ok = r.tagMode === 'all' ? r.tags.every(t => hasTag(entry, t)) : r.tags.some(t => hasTag(entry, t))
    if (!ok) return false
  }
  const rating = typeof entry.rating === 'number' ? entry.rating : null
  if (r.unrated) {
    if (rating !== null) return false
  } else {
    if (num(r.minRating) !== null && (rating === null || rating < num(r.minRating))) return false
    if (num(r.maxRating) !== null && (rating === null || rating > num(r.maxRating))) return false
  }
  const year = num(entry.year)
  if (num(r.yearFrom) !== null && (year === null || year < num(r.yearFrom))) return false
  if (num(r.yearTo) !== null && (year === null || year > num(r.yearTo))) return false
  const total = totalOf(entry)
  if (num(r.minLength) !== null && (total === null || total < num(r.minLength))) return false
  if (num(r.maxLength) !== null && (total === null || total > num(r.maxLength))) return false
  if (r.unfinished && entry.status === 'Completed') return false
  if (r.unfinished && total !== null && progressOf(entry) >= total && total > 0) return false
  if (num(r.addedWithinDays) !== null) {
    const added = new Date(entry.createdAt).getTime()
    if (Number.isNaN(added) || now - added > num(r.addedWithinDays) * 86400000) return false
  }
  return true
}

/** A short plain-English summary of the rules: "Plan to Watch · 8+ · ≤13 eps". */
export function describeRules(rawRules, unit = 'eps') {
  const r = { ...EMPTY_RULES, ...(rawRules || {}) }
  const parts = []
  if (r.statuses?.length) parts.push(r.statuses.join(' or '))
  if (r.formats?.length) parts.push(r.formats.join(' or '))
  if (r.unfinished) parts.push('unfinished')
  if (r.unrated) parts.push('unrated')
  else if (num(r.minRating) !== null && num(r.maxRating) !== null) parts.push(`rated ${r.minRating}–${r.maxRating}`)
  else if (num(r.minRating) !== null) parts.push(`rated ${r.minRating}+`)
  else if (num(r.maxRating) !== null) parts.push(`rated ≤${r.maxRating}`)
  if (num(r.minLength) !== null && num(r.maxLength) !== null) parts.push(`${r.minLength}–${r.maxLength} ${unit}`)
  else if (num(r.maxLength) !== null) parts.push(`≤${r.maxLength} ${unit}`)
  else if (num(r.minLength) !== null) parts.push(`${r.minLength}+ ${unit}`)
  if (r.genres?.length) parts.push(r.genres.join(' + '))
  if (r.tags?.length) parts.push(r.tags.map(t => `#${t}`).join(r.tagMode === 'all' ? ' + ' : ' or '))
  if (num(r.yearFrom) !== null && num(r.yearTo) !== null) parts.push(`${r.yearFrom}–${r.yearTo}`)
  else if (num(r.yearFrom) !== null) parts.push(`from ${r.yearFrom}`)
  else if (num(r.yearTo) !== null) parts.push(`until ${r.yearTo}`)
  if (num(r.addedWithinDays) !== null) parts.push(`added in the last ${r.addedWithinDays} days`)
  return parts.join(' · ') || 'Everything'
}

export function newSmartListId() {
  return `sl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

// ── One shared store for the whole app ─────────────────────────────────────
let lists = null
let loading = null
let generation = 0 // moves on at sign-out, so late answers for the last account are dropped
const listeners = new Set()
const emit = () => listeners.forEach(fn => fn(lists))

function loadSmartLists(force = false) {
  if (lists && !force) return Promise.resolve(lists)
  if (loading && !force) return loading
  // A failed load rejects: it must not look like "no smart lists", or saving
  // would replace the whole set on the server.
  const gen = generation
  const load = axios.get('/api/account/smart-lists')
    .then(res => {
      if (gen !== generation) return []
      if (loading !== load && lists) return lists // a newer load answered, or is about to
      // The device's old copy will do to read, never to build a save on
      if (force && res.fromOfflineCopy) throw new Error('Offline')
      lists = Array.isArray(res.data?.lists) ? res.data.lists : []
      emit()
      return lists
    })
    .finally(() => { if (loading === load) loading = null })
  loading = load
  return load
}

/** Saves the whole set. Rejects with a readable message. */
async function saveSmartLists(next) {
  const before = lists
  const gen = generation
  lists = next
  emit()
  try {
    const res = await axios.put('/api/account/smart-lists', { lists: next })
    if (gen !== generation) return []
    lists = res.data?.lists || next
    emit()
    return lists
  } catch (err) {
    if (gen === generation) { lists = before; emit() }
    const offline = !err?.response
    throw new Error(offline ? 'You’re offline. Smart lists need a connection to save.' : (err.response?.data?.message || 'Couldn’t save the smart list.'), { cause: err })
  }
}

/** Applies a change to the newest set, loaded first: saving replaces it
 * whole, so one from earlier would undo changes made on another device. */
async function changeSmartLists(fn) {
  try { await loadSmartLists(true) } catch (err) {
    throw new Error('Couldn’t load your smart lists, so nothing was changed. Please try again.', { cause: err })
  }
  if (lists === null) throw new Error('You’re signed in to another account now, so nothing was changed.')
  return saveSmartLists(fn(lists))
}

/** Reads the set again if a page already has it (a backup was brought back). */
export function reloadSmartLists() { if (lists) loadSmartLists(true).catch(() => { lists = null }) }

/** Forget the cached set (sign-out). */
export function resetSmartLists() { generation++; lists = null; loading = null; emit() }

/** The signed-in user's smart lists for one realm, plus save helpers. */
export function useSmartLists(realm, enabled = true) {
  const [all, setAll] = useState(lists)
  // The load failed (offline, server error): callers can say so instead of
  // waiting forever. A later successful load clears it.
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    const fn = v => { setAll(v); if (v !== null) setFailed(false) }
    listeners.add(fn)
    setAll(lists) // in case a load finished between render and now
    const load = () => { if (enabled) loadSmartLists().catch(() => { if (alive) setFailed(true) }) }
    load()
    window.addEventListener('ygg:account-changed', load)
    return () => { alive = false; listeners.delete(fn); window.removeEventListener('ygg:account-changed', load) }
  }, [enabled])
  const mine = (all || []).filter(l => l.realm === realm)
  const upsert = list => changeSmartLists(cur => (cur.some(l => l.id === list.id)
    ? cur.map(l => (l.id === list.id ? list : l))
    : [...cur, list]))
  const remove = id => changeSmartLists(cur => cur.filter(l => l.id !== id))
  const retry = () => { setFailed(false); loadSmartLists().catch(() => setFailed(true)) }
  return { lists: mine, ready: all !== null, failed: all === null && failed, retry, upsert, remove }
}
