// Analytics' own colours and corners, for the pieces it shares with the realms'
// pages (components/info): weathered stone in the last light of the day.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'

export const C = {
  bg: '#131217', surface: '#231e29', surfaceHover: '#332b3a', input: '#18151d',
  primary: '#ffb184', primarySoft: 'rgba(255,177,132,.12)', gold: '#e6bd84', goldSoft: 'rgba(230,189,132,.14)',
  red: '#ff9d9d', text: '#f6eff0', textMuted: '#cdbfc8', textDim: '#a3949f',
}
// a standing stone's stepped edge
const Filigree = makeCorners(() => '<path d="M1 18V1H18M5 17V11H9V8H12V5H17"/><circle cx="5.500" cy="5.500" r="1.400"/>')
export const LOOK = { C, Filigree }
export const VARS = themeVars(C)
