/**
 * The query string in the address bar right now, to build a change on. The
 * router renders URL updates a moment after they're made, so params taken
 * from the last render can miss a change made just before (a column click
 * right after typing a filter) and writing them back would undo it.
 * `rendered` is used where there's no address bar.
 */
export function paramsNow(rendered) {
  const inBrowser = typeof window !== 'undefined' && window.location
  return new URLSearchParams(inBrowser ? window.location.search : rendered)
}
