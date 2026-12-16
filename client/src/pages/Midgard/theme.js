// Midgard palette: the world of mortals by night, ringed by the sea and the
// world serpent. Deep fjord slate, Bifröst sea-blue, serpent coral, sea-foam
// and lamplight amber. Every Midgard page imports this one palette instead
// of keeping its own copy. Keys match the other realms' themes so all three
// share the same components.

export const C = {
  bg:            '#060C10',
  surface:       '#0E1820',
  surfaceHover:  '#15232E',
  input:         '#0A141B',
  primary:       '#5CC8FF', // Bifröst sea-blue
  primarySoft:   'rgba(92,200,255,0.12)',
  aurora:        '#FF8A6E', // serpent coral
  auroraSoft:    'rgba(255,138,110,0.14)',
  crystal:       '#8FE3D0', // sea-foam
  green:         '#A8D98A', // fjord meadow
  greenSoft:     'rgba(168,217,138,0.12)',
  gold:          '#EEC772', // lamplight amber
  goldSoft:      'rgba(238,199,114,0.14)',
  red:           '#FF5D73', // storm red
  redSoft:       'rgba(255,93,115,0.12)',
  silver:        '#B7C3CC',
  text:          '#EEF4F7',
  textMuted:     '#A6B6C2',
  textDim:       '#738593',
  borderPrimary: 'rgba(92,200,255,0.18)',
  borderAurora:  'rgba(255,138,110,0.22)',
  borderGold:    'rgba(238,199,114,0.28)',
  veil:          'rgba(6,12,16,0.86)', // dark glass behind badges on posters
}

// Drama origins as the rest of Midgard names them
export const TYPE_COLOR = {
  Kdrama: C.primary,
  Cdrama: C.aurora,
  Jdrama: C.crystal,
  Drama:  C.primary,
}

export const STATUS_COLOR = {
  'Watching':      C.primary,
  'Completed':     C.gold,
  'Plan to Watch': C.crystal,
  'On Hold':       C.silver,
  'Dropped':       C.red,
}

export const RANK_COLOR = ['#FFE6A6', '#EEC772', '#D39A55']

export const FONT = {
  display: '"Cinzel", Georgia, serif',
  deco:    '"Cinzel Decorative", "Cinzel", Georgia, serif',
  story:   '"Cormorant Garamond", Georgia, serif',
}
