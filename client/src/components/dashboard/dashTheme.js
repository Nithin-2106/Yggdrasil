// The three realm Dashboards share one blueprint (components in this
// folder); each realm hands its look to them through this context: its
// palette, fonts and ornaments plus a few realm tones (see
// pages/<Realm>/dashboard/theme.js). Shared components never import a
// realm's files.
//
// A theme holds:
//   C, FONT, RANK_COLOR                the realm's palette and fonts
//   Filigree, RuneStone, KnotRule      the realm's ornaments
//   Emblem                             glyph for posters without art
//   prefix                             CSS prefix: `${prefix}-section`,
//                                      `${prefix}-top10`, `${prefix}-rise`
//   glass                              "r,g,b" of the dark glass behind
//                                      rail arrows and Top 10 buttons
//   panel                              ["r,g,b" light, "r,g,b" dark] of
//                                      the stat cards and empty slots
//   shade                              "r,g,b" of the shade over posters
//   overlay                            the Top 10 picker's backdrop
//   searchEnd                          end colour of its Search button
//   statMemory                         Counter memory key prefix
//   statSkeleton                       { w: [compact, full], radius }
//   railMemory                         sessionStorage prefix for rail
//                                      scroll positions (null: none)
//   headerWrapCompact                  long section titles may wrap on phones
import { createContext, useContext } from 'react'

export const DashThemeContext = createContext(null)

export function useDashTheme() {
  const theme = useContext(DashThemeContext)
  if (!theme) throw new Error('Dashboard components need a DashThemeContext provider')
  return theme
}
