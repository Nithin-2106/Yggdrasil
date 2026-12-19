// Alfheim's look for the shared Dashboard components (components/dashboard)
import { C, FONT, RANK_COLOR } from '../theme'
import { Filigree, RuneStone, ElvenStar, KnotRule } from '../ornaments'

export const ALF_DASH = {
  C, FONT, RANK_COLOR,
  Filigree, RuneStone, KnotRule, Emblem: ElvenStar,
  prefix:       'alf',
  glass:        '9,14,28',
  panel:        ['21,32,57', '14,21,38'],
  shade:        '7,11,22',
  overlay:      'rgba(4,6,14,0.88)',
  searchEnd:    '#5FD3AA',
  statMemory:   'alf-stat-',
  statSkeleton: { w: [30, 46], radius: 8 },
  railMemory:   null,
  headerWrapCompact: false,
}
