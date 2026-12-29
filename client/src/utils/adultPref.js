// 18+ titles in every search: the Search page, the bar above, the Top 10
// picker and Compare. Search is where it is chosen. "Including" is what
// everyone starts with; "No 18+" is remembered on this device, and "Only 18+"
// lasts as long as that search. The Dashboard and the Archive never offer them.
const KEY = 'ygg:search:adult'

export const ADULT = [{ value: 'with', label: 'Including 18+' }, { value: 'no', label: 'No 18+' }, { value: 'only', label: 'Only 18+' }]

export function readAdult() {
  try { return window.localStorage.getItem(KEY) === 'no' ? 'no' : 'with' } catch { return 'with' }
}

export function keepAdult(choice) {
  try { window.localStorage.setItem(KEY, choice) } catch { /* storage blocked */ }
}
