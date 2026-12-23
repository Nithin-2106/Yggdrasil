// Which realm the shared TMDB pages are showing (Midgard or Jotunheim): its
// colours, ornaments, words, rules and loaders. RealmApp provides it; every
// page and piece reads it with useRealm() (see createRealm.js).
import { createContext, useContext } from 'react'

export const RealmContext = createContext(null)
export const useRealm = () => useContext(RealmContext)
