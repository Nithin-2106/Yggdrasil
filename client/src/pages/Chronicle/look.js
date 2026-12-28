// The Chronicle's own colours and corners, for the pieces it shares with the
// realms' pages (components/info): old oak and firelight.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'

export const C = {
  bg: '#120d0c', surface: '#271b15', surfaceHover: '#35261d', input: '#1a120e',
  primary: '#ffc27a', primarySoft: 'rgba(255,194,122,.12)', gold: '#e6b870', goldSoft: 'rgba(230,184,112,.14)',
  red: '#ff9d95', text: '#f8eedf', textMuted: '#d6c4ab', textDim: '#a9957c',
}
// a coiled wyrm in each corner
const Filigree = makeCorners(() => '<path d="M1 18V1H18M5 14C5 8 8 5 14 5M5 14a3 3 0 1 0 3-3M14 5a3 3 0 1 1-3 3"/>')
export const LOOK = { C, Filigree }
export const VARS = themeVars(C)
