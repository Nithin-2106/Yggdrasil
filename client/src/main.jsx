import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
// Self-hosted fonts (were loaded from Google Fonts)
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/cinzel-decorative/400.css'
import '@fontsource/cinzel-decorative/700.css'
import '@fontsource/cinzel-decorative/900.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import './index.css'
import App from './App.jsx'

// Older builds cached personal /api responses for offline use. Drop that
// cache so no one's list data lingers on a shared device.
if ('caches' in window) caches.delete('yggdrasil-api-cache').catch(() => {})

// After a deploy, a tab that was already open still runs the old app, whose
// page files no longer exist on the server — opening a realm then fails and
// the screen went blank. Vite raises this event when such a file can't be
// loaded: reload once to pick up the new version. The timestamp guard stops
// a reload loop if the file is genuinely broken.
const RELOAD_KEY = 'ygg:chunk-reload'
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
  if (Date.now() - last < 15000) return // already tried; let the error screen show
  event.preventDefault()
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
})

const dsn = import.meta.env.VITE_SENTRY_DSN
if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0, // error-only, no perf tracing — free-tier friendly
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)