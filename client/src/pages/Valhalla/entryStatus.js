// Status runes/colours and rating colours shared by the Info page and the
// entry form.
import { C, STATUS_COLOR } from './theme'
import { ratingColor } from '../../utils/display'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Reading':      { color: STATUS_COLOR.Reading,         rune: 'ᚹ' },
  'Completed':    { color: STATUS_COLOR.Completed,       rune: 'ᚲ' },
  'Dropped':      { color: STATUS_COLOR.Dropped,         rune: 'ᛞ' },
  'Plan to Read': { color: STATUS_COLOR['Plan to Read'], rune: 'ᛈ' },
  'On Hold':      { color: STATUS_COLOR['On Hold'],      rune: 'ᛁ' },
}

// The one /10 scale every realm uses for the reader's own score
export function myRatingColor(r) {
  if (!r) return C.textDim
  return ratingColor(r) || C.textDim
}
