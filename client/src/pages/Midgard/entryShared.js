// Helpers shared by the Info page and the add/edit entry modal.
// Kept out of the .jsx files so those only export components (fast refresh).
import { detectDramaType } from '../../utils/tmdbSearch'
import { C, STATUS_COLOR } from './theme'

export const API = '/api/media/drama'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Watching':      { color: STATUS_COLOR.Watching,         rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,        rune: 'ᚲ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,          rune: 'ᛞ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'], rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],       rune: 'ᛁ' },
}
export const STATUSES = Object.keys(STATUS_CONFIG)

// Editable in the modal so a mis-detected origin or format can be corrected
export const DRAMA_TYPES = [
  { key: 'Kdrama', label: 'Korean' },
  { key: 'Cdrama', label: 'Chinese' },
  { key: 'Jdrama', label: 'Japanese' },
]
export const FORMATS = ['Series', 'Movie', 'Special']

// Today as the date inputs store it ('YYYY-MM-DD', local calendar day)
export function todayInputDate() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Shared detection; the backend enum has no generic 'Drama', so fall back to Kdrama.
export function detectType(item) {
  const type = detectDramaType(item)
  return type === 'Drama' ? 'Kdrama' : type
}

export function myRatingColor(r) {
  if (!r) return C.textDim
  if (r >= 8) return C.gold
  if (r >= 6) return C.primary
  if (r >= 4) return C.aurora
  return C.red
}

// Episode progress for display. `hasTotal` is false when the total is
// unknown (null/0) — callers then show "EP n" / "n / ?" without a bar.
export function episodeProgress(episodes) {
  const current = Number(episodes?.current) || 0
  const total   = Number(episodes?.total) || 0
  const hasTotal = total > 0
  return {
    current,
    total: hasTotal ? total : null,
    hasTotal,
    show: hasTotal || current > 0,
    pct: hasTotal ? Math.min(100, (current / total) * 100) : null,
  }
}
