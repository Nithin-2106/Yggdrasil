// Shared by the Info page and the entry modal (kept out of the .jsx files so
// those only export components).
import { C, STATUS_COLOR } from './theme'
import { ratingColor } from '../../utils/display'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Watching':      { color: STATUS_COLOR.Watching,        rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,       rune: 'ᚲ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,         rune: 'ᛞ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'], rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],      rune: 'ᛁ' },
}
export const STATUSES = Object.keys(STATUS_CONFIG)

// The app-wide rating scale (utils/display), dim when there's no rating
export function myRatingColor(r) {
  if (!r) return C.textDim
  return ratingColor(r) || C.textDim
}

// Episode progress for display. `total` is only trusted when positive; with an
// unknown total but some episodes watched, there is still progress to show,
// just no percentage.
export function episodeProgress(episodes) {
  const current = Number(episodes?.current) || 0
  const total   = Number(episodes?.total) || 0
  if (total > 0) return { current, total, pct: Math.min(100, (current / total) * 100) }
  if (current > 0) return { current, total: null, pct: null }
  return null
}
