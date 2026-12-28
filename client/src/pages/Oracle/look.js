// The Oracle's own colours and carvings, for the pieces it shares with the
// realms' pages (components/info): blue stone and pale gold.
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'
import Eye from './Eye'

export const C = {
  bg: '#070b1c', surface: '#111839', surfaceHover: '#1b2450', input: '#0b1029',
  primary: '#a9c1ff', primarySoft: 'rgba(169,193,255,.12)', gold: '#e8c785', goldSoft: 'rgba(232,199,133,.14)',
  red: '#ff9aa3', text: '#f1f3fc', textMuted: '#bcc5e4', textDim: '#919cc6',
}
const Filigree = makeCorners(() => '<path d="M1 17V1H17M1 1L10 10M5 12C5 8 8 5 12 5"/><circle cx="11.500" cy="11.500" r="1.500"/>')
export const LOOK = { C, Emblem: Eye, Filigree }
export const VARS = themeVars(C)
