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
  // Valhalla's stat cards show dashes while the list loads, not this
  statSkeleton: { w: [30, 46], radius: 8 },
  // How far each rail was scrolled, for this tab, so Back from an Info page
  // lands on the same posters
  railMemory:   'val:rail:',
  // "Trending Manhwa & Manhua" is too long for one line on a phone
  headerWrapCompact: true,
}
