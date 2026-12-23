// Jotunheim palette: the giants' winter. Violet polar night, silver frost,
// glacier ice and a rose of far-off dawn. Keys match the other realms'
// themes so they all share the same components ("gold" is the realm's
// ornament metal: silver here).

export const C = {
  bg:            '#0A0812',
  surface:       '#161325',
  surfaceHover:  '#211C36',
  input:         '#110E1D',
  primary:       '#B59BFF', // polar-night violet
  primarySoft:   'rgba(181,155,255,0.13)',
  aurora:        '#F29AC8', // rose of the far dawn
  auroraSoft:    'rgba(242,154,200,0.14)',
  crystal:       '#93DDF2', // glacier ice
  green:         '#9FDDB4', // winter pine
  greenSoft:     'rgba(159,221,180,0.12)',
  gold:          '#CDD6F0', // silver frost
  goldSoft:      'rgba(205,214,240,0.13)',
  red:           '#FF6680',
  redSoft:       'rgba(255,102,128,0.12)',
  silver:        '#97A2BE',
  text:          '#F3F1FA',
  textMuted:     '#B3AEC8',
  textDim:       '#8580A0',
  borderPrimary: 'rgba(181,155,255,0.18)',
  borderAurora:  'rgba(242,154,200,0.22)',
  borderGold:    'rgba(205,214,240,0.26)',
  veil:          'rgba(11,8,20,0.86)', // dark glass behind badges on posters
  goldEnd:       '#A3AFD6', // where silver buttons shade to
  goldDeep:      '#8D97C2',
  sheen:         '#E9E1FF', // the gleam across page titles
  // Surfaces used see-through, as rgb triplets
  rgb: {
    raised: '33,28,54', panel: '22,19,37', glass: '15,12,26', shade: '11,8,20', deep: '6,4,13',
    crystal: '147,221,242', gold: '205,214,240',
  },
}

export const STATUS_COLOR = {
  'Watching':      C.primary,
  // Lamplight, as in the other realms: silver would look like "All"
  'Completed':     '#EBCB86',
  'Plan to Watch': C.crystal,
  'On Hold':       C.silver,
  'Dropped':       C.red,
}

export const RANK_COLOR = ['#F4F6FF', '#CDD6F0', '#9C8FD6']
