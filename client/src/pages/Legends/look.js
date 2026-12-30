// The hall of high seats: garnet, oak and brass
import { createContext, useContext } from 'react'
import { makeCorners } from '../../components/corners'
import { themeVars } from '../../components/featureTheme'
import { Throne } from '../../components/legends/Throne'

export const C = {
  bg: '#150a10', surface: '#2a1520', surfaceHover: '#3b1e2c', input: '#1a0c13',
  primary: '#ffc4b8', primarySoft: 'rgba(255,196,184,.12)', gold: '#e9c07f', goldSoft: 'rgba(233,192,127,.14)', aurora: '#d98fa4',
  red: '#ff9d9d', text: '#f8ece6', textMuted: '#d3bfba', textDim: '#ab938f', veil: 'rgba(16,6,11,.9)',
  borderPrimary: 'rgba(255,196,184,.22)', borderGold: 'rgba(233,192,127,.36)',
}
export const VARS = themeVars(C)
export const Filigree = makeCorners(() => '<path d="M1 18V1H18M1 13L13 1M5 18V9L9 5H18"/><circle cx="4.500" cy="4.500" r="1.100"/>')
export const LOOK = { C, Emblem: Throne, Filigree }

/** What every part of the page asks about someone, by their number: name, photo, title, about */
export const HallContext = createContext(null)
export const useHall = () => useContext(HallContext)
