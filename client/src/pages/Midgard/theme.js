// Midgard palette: the world of mortals by night, ringed by the sea and the
// world serpent. Deep fjord slate, Bifröst sea-blue, serpent coral, sea-foam
// and lamplight amber. Keys match the other realms' themes so they all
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
  goldEnd:       '#D9A856', // where gold buttons shade to
  goldDeep:      '#D39A55',
  sheen:         '#D8F2FF', // the gleam across page titles
  // Surfaces used see-through, as rgb triplets
  rgb: {
    raised: '21,35,46', panel: '14,24,32', glass: '9,16,21', shade: '6,12,16', deep: '3,7,10',
    crystal: '143,227,208', gold: '238,199,114',
  },
}

export const STATUS_COLOR = {
  'Watching':      C.primary,
  'Completed':     C.gold,
  'Plan to Watch': C.crystal,
  'On Hold':       C.silver,
  'Dropped':       C.red,
}

export const RANK_COLOR = ['#FFE6A6', '#EEC772', '#D39A55']
