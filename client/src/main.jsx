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