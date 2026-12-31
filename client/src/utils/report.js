// Error reports (Sentry). It is large and seldom needed, so it is fetched after
// the page is up, or at the first error; what goes wrong before is sent then.
import { extra } from './pages'

const dsn = import.meta.env.VITE_SENTRY_DSN
let sentry = null
const load = () => (sentry ||= extra(() => import('./sentry')).then(S => {
  // error-only, no perf tracing: free-tier friendly
  // Nothing about Helheim is sent
  const there = () => window.location.pathname.startsWith('/helheim')
  S.init({ dsn, environment: import.meta.env.MODE, tracesSampleRate: 0, beforeSend: e => (there() ? null : e), beforeBreadcrumb: b => (there() ? null : b) })
  return S
}).catch(err => { sentry = null; throw err }))

export function reportError(error, context) {
  if (dsn) load().then(S => S.captureException(error, context)).catch(() => { /* offline */ })
}

export function installReports() {
  if (!dsn) return
  const early = e => { const err = e.error || e.reason; if (err) reportError(err) }
  const listen = on => { for (const type of ['error', 'unhandledrejection']) window[on ? 'addEventListener' : 'removeEventListener'](type, early) }
  listen(true)
  // From here on Sentry listens for itself
  const start = () => load().then(() => listen(false)).catch(() => { /* offline */ })
  window.addEventListener('load', () => setTimeout(start, 5000), { once: true })
}
