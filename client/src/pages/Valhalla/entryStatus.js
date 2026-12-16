// Status runes/colours and rating colours shared by the Info page and the
// entry form.
import { C, STATUS_COLOR } from './theme'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Reading':      { color: STATUS_COLOR.Reading,         rune: 'ᚹ' },
  'Completed':    { color: STATUS_COLOR.Completed,       rune: 'ᚲ' },
  'Dropped':      { color: STATUS_COLOR.Dropped,         rune: 'ᛞ' },
  'Plan to Read': { color: STATUS_COLOR['Plan to Read'], rune: 'ᛈ' },
  'On Hold':      { color: STATUS_COLOR['On Hold'],      rune: 'ᛁ' },
}

export function myRatingColor(r) {
  if (!r) return C.textDim
  if (r >= 8) return C.gold
  if (r >= 6) return C.primary
  if (r >= 4) return C.aurora
  return C.red
}
