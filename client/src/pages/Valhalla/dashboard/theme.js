// Valhalla's look for the shared Dashboard components (components/dashboard)
import { C, FONT, RANK_COLOR } from '../theme'
import { Filigree, RuneStone, ShieldEmblem, KnotRule } from '../ornaments'

export const VAL_DASH = {
  C, FONT, RANK_COLOR,
  Filigree, RuneStone, KnotRule, Emblem: ShieldEmblem,
  prefix:       'val',
  glass:        '16,11,8',
  panel:        ['38,26,19', '26,18,14'],
  shade:        '12,8,6',
  overlay:      'rgba(7,4,3,0.88)',
  searchEnd:    '#E8803C',
  statMemory:   'val-stat-',
  // How far each rail was scrolled, for this tab, so Back from an Info page
  // lands on the same posters
  railMemory:   'val:rail:',
}
