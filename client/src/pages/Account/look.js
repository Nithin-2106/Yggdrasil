// Account's own colours and corners, for the pieces it shares with the realms'
// pages (components/info): soot and iron, warmed by the forge.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'

export const C = {
  bg: '#120d0c', surface: '#251c19', surfaceHover: '#352822', input: '#150f0e',
  primary: '#ffb27a', primarySoft: 'rgba(255,178,122,.12)', gold: '#e2b679', goldSoft: 'rgba(226,182,121,.14)',
  red: '#ff9d9d', text: '#f6ede4', textMuted: '#cfbfb2', textDim: '#a5958a',
}
// an iron strap, nailed down
const Filigree = makeCorners(() => '<path d="M1 18V1H18M1 13H7L13 7V1"/><circle cx="4.800" cy="4.800" r="1.500"/>')
export const LOOK = { C, Filigree }
export const VARS = themeVars(C)
