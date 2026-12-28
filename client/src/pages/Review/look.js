// Year in Review's own colours and corners, for the pieces it shares with the
// realms' pages (components/info): a clear winter night and firelight.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'

export const C = {
  bg: '#0f131a', surface: '#1f2732', surfaceHover: '#2c3644', input: '#141a22',
  primary: '#a8d8ea', primarySoft: 'rgba(168,216,234,.12)', gold: '#e6c486', goldSoft: 'rgba(230,196,134,.14)',
  red: '#ff9d9d', text: '#eff3f6', textMuted: '#bcc7d1', textDim: '#92a0ad',
}
// a snow crystal's arm
const Filigree = makeCorners(() => '<path d="M1 18V1H18M1 1L14 14M8 3V8H3M12 6V12H6"/><circle cx="15.500" cy="15.500" r="1.200"/>')
export const LOOK = { C, Filigree }
export const VARS = themeVars(C)
