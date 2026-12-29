// The shared feature panels (tags, smart lists, gaps) take a realm's palette `C` and turn it into CSS variables, so
// one component looks native in every realm.
import { isTmdbRealm } from '../utils/tmdbRules'

// Used on pages outside the realms (gold and jade).
export const WORLD_THEME = {
  bg: '#05090b', surface: '#0c1416', surfaceHover: '#132024', input: '#081012',
  primary: '#9ff5dc', primarySoft: 'rgba(159,245,220,0.12)',
  gold: '#f3c969', goldSoft: 'rgba(243,201,105,0.14)',
  red: '#ff7a86', redSoft: 'rgba(255,122,134,0.12)',
  text: '#eef3f1', textMuted: '#a7b8b4', textDim: '#71837f',
  borderPrimary: 'rgba(159,245,220,0.2)', borderGold: 'rgba(201,168,76,0.32)',
}

export function themeVars(C = WORLD_THEME) {
  const t = { ...WORLD_THEME, ...C }
  return {
    '--yf-bg': t.bg,
    '--yf-surface': t.surface,
    '--yf-surface-2': t.surfaceHover,
    '--yf-input': t.input,
    '--yf-accent': t.primary,
    '--yf-accent-soft': t.primarySoft,
    '--yf-gold': t.gold,
    '--yf-gold-soft': t.goldSoft,
    '--yf-red': t.red,
    '--yf-red-soft': t.redSoft,
    '--yf-text': t.text,
    '--yf-muted': t.textMuted,
    '--yf-dim': t.textDim,
    '--yf-line': t.borderPrimary,
    '--yf-line-gold': t.borderGold,
  }
}

// Info page links per realm, shared by the cross-realm pages.
export const REALM_META = {
  anime: { name: 'Alfheim', sub: 'Anime', rune: 'ᚨ', accent: '#7DF2C4', path: '/alfheim', idKey: 'anilistId', plan: 'Plan to Watch', active: 'Watching', unit: 'episodes', short: 'eps' },
  manga: { name: 'Valhalla', sub: 'Manga', rune: 'ᛏ', accent: '#F3C969', path: '/valhalla', idKey: 'anilistId', plan: 'Plan to Read', active: 'Reading', unit: 'chapters', short: 'ch' },
  drama: { name: 'Midgard', sub: 'Dramas', rune: 'ᛗ', accent: '#5CC8FF', path: '/midgard', idKey: 'tmdbId', plan: 'Plan to Watch', active: 'Watching', unit: 'episodes', short: 'eps', film: 'Film' },
  screen: { name: 'Jotunheim', sub: 'Series & movies', rune: 'ᚦ', accent: '#B59BFF', path: '/jotunheim', idKey: 'tmdbId', plan: 'Plan to Watch', active: 'Watching', unit: 'episodes', short: 'eps', film: 'Movie' },
}
export const REALM_KEYS = Object.keys(REALM_META)

// ── Statuses ────────────────────────────────────────────────────────────────
/** A realm's statuses in the order they are shown, each with its rune. On Hold is Isa: ice, frozen in place. */
export const statusRunes = realm => ({
  [REALM_META[realm].active]: 'ᚹ', Completed: 'ᚲ', [REALM_META[realm].plan]: 'ᛈ', 'On Hold': 'ᛁ', Dropped: 'ᛞ', Undecided: 'ᚢ', 'Not Interested': 'ᚾ',
})
/** The same as { status: { color, rune } }. */
export const statusConfig = (realm, colors) => Object.fromEntries(Object.entries(statusRunes(realm)).map(([status, rune]) => [status, { color: colors[status], rune }]))
/** A status of a title you haven't begun. */
export const notStarted = status => /^(Plan|Undecided|Not )/.test(status || '')

/** A status where there is little room: 'Plan to Watch' → 'Planned'. */
export const shortStatus = status => (status?.startsWith('Plan') ? 'Planned' : status)
/** What a realm calls a film on its cards. */
export const filmWord = realm => REALM_META[realm]?.film || 'Film'

/** The Info page for a list entry or a raw id: `/alfheim?page=Info&id=1`. */
export function infoHref(realm, id, kind) {
  const m = REALM_META[realm]
  if (!m || id == null || id === '') return null
  return `${m.path}?page=Info&id=${encodeURIComponent(id)}${isTmdbRealm(realm) && kind === 'movie' ? '&kind=movie' : ''}`
}
/** The Story map of a title: `/alfheim?page=Story&id=1`. */
export const storyHref = (realm, id, kind) => infoHref(realm, id, kind)?.replace('page=Info', 'page=Story') ?? null
export function entryHref(realm, entry) {
  const m = REALM_META[realm]
  return m ? infoHref(realm, entry?.[m.idKey], entry?.tmdbKind) : null
}
