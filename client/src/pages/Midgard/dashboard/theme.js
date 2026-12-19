// Midgard's look for the shared Dashboard components (components/dashboard)
import { C, FONT, RANK_COLOR } from '../theme'
import { Filigree, RuneStone, SerpentEmblem, KnotRule } from '../ornaments'

export const MID_DASH = {
  C, FONT, RANK_COLOR,
  Filigree, RuneStone, KnotRule, Emblem: SerpentEmblem,
  prefix:       'mid',
  glass:        '9,16,21',
  panel:        ['21,35,46', '14,24,32'],
  shade:        '6,12,16',
  overlay:      'rgba(3,7,10,0.88)',
  searchEnd:    '#3B9EDB',
  statMemory:   'mid-stat-',
  statSkeleton: { w: [28, 40], radius: 6 },
  railMemory:   null,
  headerWrapCompact: false,
}
