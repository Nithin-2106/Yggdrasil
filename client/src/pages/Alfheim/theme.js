// Alfheim palette: the realm of the light elves at twilight. Deep indigo
// night, aurora jade, Freyr's sun-gold and lilac aurora. Every Alfheim page
// imports this one palette instead of keeping its own copy.

export const C = {
  bg:            '#070B16',
  surface:       '#0E1526',
  surfaceHover:  '#152039',
  input:         '#0A1120',
  primary:       '#7DF2C4', // aurora jade
  primarySoft:   'rgba(125,242,196,0.12)',
  aurora:        '#B9A6FF', // lilac aurora
  auroraSoft:    'rgba(185,166,255,0.14)',
  crystal:       '#9AD8FF', // ice light
  green:         '#C3F08A', // spring leaf
  greenSoft:     'rgba(195,240,138,0.12)',
  gold:          '#F2CF7E', // Freyr's sunlight
  goldSoft:      'rgba(242,207,126,0.14)',
  red:           '#FF8A9A', // rose
  redSoft:       'rgba(255,138,154,0.12)',
  silver:        '#B8C4D6',
  text:          '#EEF3F8',
  textMuted:     '#A9B8CC',
  textDim:       '#74839C',
  borderPrimary: 'rgba(125,242,196,0.18)',
  borderAurora:  'rgba(185,166,255,0.2)',
  borderGold:    'rgba(242,207,126,0.28)',
  veil:          'rgba(7,11,22,0.86)', // dark glass behind badges on posters
}

export const FORMAT_COLOR = {
  Series:  C.primary,
  Movie:   C.gold,
  OVA:     C.aurora,
  Special: C.crystal,
}

export const STATUS_COLOR = {
  'Watching':      C.primary,
  'Completed':     C.gold,
  'Plan to Watch': C.aurora,
  'On Hold':       C.crystal,
  'Dropped':       C.red,
}

export const RANK_COLOR = ['#FFE7A3', '#F2CF7E', '#D9A85C']

export const FONT = {
  display: '"Cinzel", Georgia, serif',
  deco:    '"Cinzel Decorative", "Cinzel", Georgia, serif',
  story:   '"Cormorant Garamond", Georgia, serif',
}
