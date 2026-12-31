// The pages, each in a file of its own that is fetched when it's needed, or
// ahead of time with preload().
import { createElement, lazy, useState } from 'react'

const loaders = {
  alfheim: () => import('../pages/Alfheim/Alfheim'),
  valhalla: () => import('../pages/Valhalla/Valhalla'),
  midgard: () => import('../pages/Midgard/Midgard'),
  jotunheim: () => import('../pages/Jotunheim/Jotunheim'),
  profile: () => import('../pages/Profile/ProfilePage'),
  analytics: () => import('../pages/Analytics/AnalyticsPage'),
  oracle: () => import('../pages/Oracle/OraclePage'),
  legends: () => import('../pages/Legends/LegendsPage'),
  account: () => import('../pages/Account/AccountPage'),
  u: () => import('../pages/Account/PublicProfile'),
  review: () => import('../pages/Review/YearReview'),
  chronicle: () => import('../pages/Chronicle/ChroniclePage'),
  helheim: () => import('../pages/Helheim/Helheim'),
  lost: () => import('../pages/NotFound'),
}
const here = {} // the ones that have arrived

let extras = 0
/** Fetches a file nobody is waiting for yet: failing, it doesn't reload the app (see main.jsx). */
export async function extra(get) {
  extras++
  try { return await get() } finally { extras-- }
}
export const wantsExtra = () => extras > 0

const load = name => loaders[name]().then(m => { here[name] = m.default; return m })

/** Fetches the page a path leads to. Resolves when it's here, or couldn't come. */
export const preload = path => {
  const name = path.split('/')[1]
  return Object.hasOwn(loaders, name) ? extra(() => load(name)).then(() => {}, () => {}) : Promise.resolve()
}

/** A page as a component. One that is here already is drawn at once, with no loading screen. */
export function page(name) {
  const Later = lazy(() => load(name))
  return function Page() {
    // Settled once: changing over later would start the page afresh
    const [Shown] = useState(() => here[name] || Later)
    return createElement(Shown)
  }
}
