// The "Include 18+ titles" choice, remembered on this device. Search sets
// it; every other Valhalla title search (the Top 10 picker) reads it too.
const ADULT_KEY = 'val:search:includeAdult'

export function readAdultPref() {
  try { return window.localStorage.getItem(ADULT_KEY) === '1' } catch { return false }
}

export function writeAdultPref(on) {
  try { window.localStorage.setItem(ADULT_KEY, on ? '1' : '0') } catch { /* storage blocked */ }
}
