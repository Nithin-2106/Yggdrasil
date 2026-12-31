// Helheim palette: ash and river-ice, with bone for its ornament metal. Keys
// match the other realms' themes, so they all share the same components.
import { makeCorners } from '../../components/corners'

export const C = {
  bg:            '#07090B',
  surface:       '#11171B',
  surfaceHover:  '#1B252B',
  input:         '#0C1114',
  primary:       '#A9DFE8', // river ice
  primarySoft:   'rgba(169,223,232,0.13)',
  aurora:        '#B9B4DA',
  crystal:       '#86AEBE',
  gold:          '#D3C9B4', // bone
  goldSoft:      'rgba(211,201,180,0.13)',
  red:           '#EE8C8C',
  redSoft:       'rgba(238,140,140,0.12)',
  silver:        '#94A3A9',
  text:          '#EEF3F3',
  textMuted:     '#AEBCC0',
  textDim:       '#82949A',
  borderPrimary: 'rgba(169,223,232,0.18)',
  borderGold:    'rgba(211,201,180,0.27)',
  veil:          'rgba(6,9,11,0.88)',
  goldEnd:       '#A89C83',
  sheen:         '#DDF6FA',
  rgb: { raised: '27,37,43', panel: '17,23,27', glass: '9,13,16', shade: '6,9,11', deep: '3,5,6' },
}
export const TYPES = [
  { key: 'Series', label: 'Series', color: '#8FB6DB' },
  { key: 'Movie', label: 'Movie', color: '#E9B97C' },
  { key: 'Special', label: 'Special', color: C.aurora },
]
export const STATUS_COLOR = {
  'Watching': C.primary, 'Completed': '#E9B97C', 'Plan to Watch': C.aurora, 'On Hold': C.crystal, 'Dropped': C.red, 'Undecided': '#D6A6C2', 'Not Interested': '#98A3A7',
}
export const RANK_COLOR = ['#F4EFE2', '#D3C9B4', '#A9A08C']

// Hel's face: one half living, one half bone
export function HelFace({ size = 18, color = C.gold, strokeWidth = 1.6, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0, ...style }} fill="none" stroke={color} strokeWidth={strokeWidth * 1.15} strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 3C12 3 6 11 6 21c0 7 3 11 6 14l5 9h7" /><path d="M12 22c3-3 6-3 8 0M13 17c3-2 5-2 7-1M24 14v15h-3M18 36c2 1 4 1 6 1" />
      <path d="M24 3c12 0 18 8 18 18 0 6-2 9-4 11l-1 6-4 1v5h-9z" fill={color} fillOpacity=".2" /><path d="M29 19c5-2 8 0 8 3s-3 5-6 4-4-5-2-7z" fill={color} /><path d="M24 25l3 5h-3M27 37v5M31 36v6" />
    </svg>
  )
}
export const Filigree = makeCorners(c => `<g stroke-linecap="round"><path d="M2 23V9C2 5 5 2 9 2h14"/><path d="M2 14c5 0 6-3 6-6M14 2c0 4-2 6-6 6M8 8l6 6" opacity=".75"/><circle cx="15" cy="15" r="1.5" fill="${c}" stroke="none"/></g>`)
