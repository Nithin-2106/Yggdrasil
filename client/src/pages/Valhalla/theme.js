// Valhalla palette: Odin's hall of the chosen at dusk. Smoke-dark timber,
// hearth-fire ember, shield gold, valkyrie steel and raven sheen. Every
// Valhalla page imports this one palette instead of keeping its own copy.
// Keys match Alfheim's theme so both realms share the same components.

export const C = {
  bg:            '#0C0806',
  surface:       '#1A120E',
  surfaceHover:  '#261A13',
  input:         '#120C09',
  primary:       '#FF9F5A', // hearth-fire ember
  primarySoft:   'rgba(255,159,90,0.12)',
  aurora:        '#9DB8E6', // valkyrie steel
  auroraSoft:    'rgba(157,184,230,0.14)',
  crystal:       '#C7A6FF', // raven-wing sheen
  green:         '#B9D98A', // mead-hall herbs
  greenSoft:     'rgba(185,217,138,0.12)',
  gold:          '#F5CF78', // shield gold
  goldSoft:      'rgba(245,207,120,0.14)',
  red:           '#FF6B7A', // blood oath
  redSoft:       'rgba(255,107,122,0.12)',
  silver:        '#C9BFB4',
  text:          '#F6EFE8',
  textMuted:     '#C2B3A6',
  textDim:       '#8C7B6E',
  borderPrimary: 'rgba(255,159,90,0.2)',
  borderAurora:  'rgba(157,184,230,0.22)',
  borderGold:    'rgba(245,207,120,0.28)',
  veil:          'rgba(12,8,6,0.86)', // dark glass behind badges on posters
}

// Manga formats as the rest of Valhalla names them
export const TYPE_COLOR = {
  Manga:  C.gold,
  Manhwa: C.primary,
  Manhua: C.crystal,
}

export const STATUS_COLOR = {
  'Reading':      C.primary,
  'Completed':    C.gold,
  'Plan to Read': C.aurora,
  'On Hold':      C.crystal,
  'Dropped':      C.red,
}

export const RANK_COLOR = ['#FFE3A0', '#F5CF78', '#D99A5C']

export const FONT = {
  display: '"Cinzel", Georgia, serif',
  deco:    '"Cinzel Decorative", "Cinzel", Georgia, serif',
  story:   '"Cormorant Garamond", Georgia, serif',
}
