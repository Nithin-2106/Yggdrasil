// The Profile's own colours and corners, for the pieces it shares with the
// realms' pages (components/info): dark timber and torchlight.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'

export const C = {
  bg: '#0e0f15', surface: '#201f28', surfaceHover: '#302e39', input: '#14141b',
  primary: '#ffcf8f', primarySoft: 'rgba(255,207,143,.12)', gold: '#e3bc7c', goldSoft: 'rgba(227,188,124,.14)',
  red: '#ff9d9d', text: '#f4eee2', textMuted: '#c9c1b4', textDim: '#9c9488',
}
// the rim of a round shield
const Filigree = makeCorners(() => '<path d="M1 18V1H18M1 15A14 14 0 0 0 15 1M1 9A8 8 0 0 0 9 1"/><circle cx="9.600" cy="9.600" r="1.300"/>')
export const LOOK = { C, Filigree }
export const VARS = themeVars(C)
