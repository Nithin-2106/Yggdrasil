// My List's filters that live in the URL, the same in every realm.

// ── Types (?types=Manga,Manhwa) ──────────────────────────────────────────────
// Left out while every type shows; "none" when nothing is chosen
export const readTypes = (param, all) => (param == null ? all : all.filter(t => param.split(',').includes(t)))
/** The URL value after one type is switched on or off (null: all shown). */
export function toggleTypeParam(type, selected, all) {
  const next = all.filter(t => (t === type ? !selected.includes(t) : selected.includes(t)))
  return next.length === all.length ? null : next.join(',') || 'none'
}

// ── This Week's "See all" ────────────────────────────────────────────────────
// The section covers titles you're watching or plan to: one ?status= for both
export const WEEK_STATUSES = ['Watching', 'Plan to Watch']
const WEEK_PARAM = WEEK_STATUSES.join(',')
export const isWeekParam = param => param === WEEK_PARAM
export const WEEK_LABEL = WEEK_STATUSES.join(' + ')
export const weekListPath = realm => `/${realm}?${new URLSearchParams({ page: 'My List', status: WEEK_PARAM })}`
