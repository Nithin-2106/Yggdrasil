import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (were loaded from Google Fonts)
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/cinzel-decorative/400.css'
import '@fontsource/cinzel-decorative/700.css'
import '@fontsource/cinzel-decorative/900.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import './index.css'
import App, { ready } from './App.jsx'
import { installOffline } from './utils/offline'
import { wantsExtra } from './utils/pages'
import { installReports } from './utils/report'

// Your lists stay readable offline, and changes made offline sync later.
installOffline()

// What older builds cached and nothing uses now: personal /api responses,
// which mustn't linger on a shared device, and pictures, which take up room.
if ('caches' in window) for (const old of ['yggdrasil-api-cache', 'yggdrasil-landing-art', 'yggdrasil-cover-images', 'yggdrasil-cover-images-v2']) caches.delete(old).catch(() => {})
// So did the last searches; they aren't remembered any more
try {
  for (const k of Object.keys(localStorage)) if (k.startsWith('ygg:recent-search:')) localStorage.removeItem(k)
} catch { /* storage blocked */ }

// What the last visit had no time to clear away
try {
  if (localStorage.getItem('ygg:sweep')) import('./pages/Helheim/traces').then(m => m.sweep()).catch(() => {})
} catch { /* storage blocked */ }

// After a deploy, a tab that was already open still runs the old app, whose
// page files no longer exist on the server — opening a realm then fails and
// the screen went blank. Vite raises this event when such a file can't be
// loaded: reload once to pick up the new version. The timestamp guard stops
// a reload loop if the file is genuinely broken.
const RELOAD_KEY = 'ygg:chunk-reload'
window.addEventListener('vite:preloadError', (event) => {
  if (wantsExtra()) return // asked for early: it is tried again when it's needed
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
  if (Date.now() - last < 15000) return // already tried; let the error screen show
  event.preventDefault()
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
})

// A poster from AniList or TMDB that fails (a brief CDN error, a dropped
// connection) gets one more try a moment later. If that fails too, the
// broken-image icon is hidden so the card's own dark box shows instead.
// Covers' own onError fallbacks run first; this only acts after them.
const COVER_HOST = /^https:\/\/(s4\.anilist\.co|image\.tmdb\.org)\//
document.addEventListener('error', (e) => {
  const img = e.target
  if (!(img instanceof HTMLImageElement) || !COVER_HOST.test(img.src)) return
  const base = img.src.replace(/[?&]r=1$/, '')
  if (img.dataset.coverFor !== base) { delete img.dataset.coverRetry; img.dataset.coverFor = base }
  if (img.dataset.coverRetry === 'done') { img.style.opacity = '0'; return }
  if (img.dataset.coverRetry) return
  img.dataset.coverRetry = 'pending'
  setTimeout(() => {
    if (!img.isConnected || (img.complete && img.naturalWidth > 0)) return
    img.dataset.coverRetry = 'done'
    const url = new URL(img.src)
    url.searchParams.set('r', '1')
    img.src = url.href
  }, 1500)
}, true)
// A new src (React reusing the element for another title) starts fresh.
document.addEventListener('load', (e) => {
  const img = e.target
  if (img instanceof HTMLImageElement && img.dataset.coverRetry) {
    delete img.dataset.coverRetry
    img.style.opacity = ''
  }
}, true)

installReports()

// The page asked for is on its way already; shown before it's here, the app
// would put up its loading screen and hold that for a moment
const root = createRoot(document.getElementById('root'))
Promise.race([ready, new Promise(r => setTimeout(r, 600))]).then(() => root.render(
  <StrictMode>
    <App />
  </StrictMode>,
))