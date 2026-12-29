// My List's filters that live in the URL, the same in every realm.
import { REALM_META } from '../components/featureTheme'

// ── Types (?types=Manga,Manhwa) ──────────────────────────────────────────────
// Left out while every type shows; "none" when nothing is chosen
export const readTypes = (param, all) => (param == null ? all : all.filter(t => param.split(',').includes(t)))
/** The URL value after one type is switched on or off (null: all shown). */
export function toggleTypeParam(type, selected, all) {
  const next = all.filter(t => (t === type ? !selected.includes(t) : selected.includes(t)))
  return next.length === all.length ? null : next.join(',') || 'none'
}

// ── This Week's "See all" ────────────────────────────────────────────────────
// The section covers titles you're on or plan to be: one ?status= for both
export const weekStatuses = realm => [REALM_META[realm].active, REALM_META[realm].plan]
export const isWeekParam = (param, realm) => param === weekStatuses(realm).join(',')
export const weekListPath = realm => `${REALM_META[realm].path}?${new URLSearchParams({ page: 'My List', status: weekStatuses(realm).join(',') })}`
