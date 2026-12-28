// Shared by the Info page and the entry modal (kept out of the .jsx files so
// those only export components).
import { STATUS_COLOR } from './theme'

// Runes per status. On Hold uses Isa (ice: frozen in place).
export const STATUS_CONFIG = {
  'Watching':      { color: STATUS_COLOR.Watching,        rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,       rune: 'ᚲ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,         rune: 'ᛞ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'], rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],      rune: 'ᛁ' },
}

