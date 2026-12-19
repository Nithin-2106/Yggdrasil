// client/src/pages/Valhalla/browse/browseStore.js
import { BROWSE_TTL } from './browseQuery'

// ── Kept for the tab: loaded cards per view, and scroll per history entry ──
const SAVE_KEY   = 'val:browse:v2'
const SAVE_VIEWS = 4
const SAVE_MAX   = 300

export function readSaved() {
  try { return JSON.parse(window.sessionStorage.getItem(SAVE_KEY) || '{}') || {} } catch { return {} }
}
function writeSaved(data) {
  try { window.sessionStorage.setItem(SAVE_KEY, JSON.stringify(data)) } catch { /* full or blocked */ }
}
export function savedView(key) {
  const v = readSaved().views?.[key]
  if (!v || !Array.isArray(v.items) || !v.items.length || Date.now() - v.at > BROWSE_TTL) return null
  return v
}
export function saveView(key, view) {
  const data = readSaved()
  const views = { ...(data.views || {}) }
  delete views[key]
  views[key] = { items: view.items.slice(0, SAVE_MAX), nextPage: view.nextPage, ended: view.ended, at: Date.now() }
  const keys = Object.keys(views)
  keys.slice(0, Math.max(0, keys.length - SAVE_VIEWS)).forEach(k => delete views[k])
  writeSaved({ ...data, views })
}
export function saveScroll(locKey, y) {
  const data = readSaved()
  const scroll = { ...(data.scroll || {}), [locKey]: y }
  const keys = Object.keys(scroll)
  keys.slice(0, Math.max(0, keys.length - 20)).forEach(k => delete scroll[k])
  writeSaved({ ...data, scroll })
}

/** A view's starting state: what was loaded before, or nothing yet. */
export function startView(key) {
  const saved = savedView(key)
  return saved
    ? { key, items: saved.items, nextPage: saved.nextPage, ended: saved.ended, status: 'idle', restored: true }
    : { key, items: [], nextPage: 1, ended: false, status: 'loading', restored: false }
}
