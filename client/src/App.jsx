import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'
import StatusBar from './components/StatusBar'
import CommandBar from './components/CommandBar'
import PickForMe from './components/PickForMe'
import HoverPreview from './components/HoverPreview'
import Yggdrasil   from './pages/Yggdrasil/Yggdrasil'

// Code-split every realm + Profile — only the visited page's bundle
// loads. Initial bundle stays down to Yggdrasil (the hub) + shared chrome.
const Alfheim     = lazy(() => import('./pages/Alfheim/Alfheim'))
const Valhalla    = lazy(() => import('./pages/Valhalla/Valhalla'))
const Midgard     = lazy(() => import('./pages/Midgard/Midgard'))
const Jotunheim   = lazy(() => import('./pages/Jotunheim/Jotunheim'))
const ProfilePage = lazy(() => import('./pages/Profile/ProfilePage'))
const AnalyticsPage = lazy(() => import('./pages/Analytics/AnalyticsPage'))
const OraclePage = lazy(() => import('./pages/Oracle/OraclePage'))
const AccountPage = lazy(() => import('./pages/Account/AccountPage'))
const PublicProfile = lazy(() => import('./pages/Account/PublicProfile'))
const YearReview = lazy(() => import('./pages/Account/YearReview'))
const ChroniclePage = lazy(() => import('./pages/Chronicle/ChroniclePage'))

function RouteLoading() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#080D1A',
      color: '#8899B4',
    }}>
      <div style={{
        fontFamily: '"Cinzel", serif',
        fontSize: '12px',
        letterSpacing: 'min(0.35em, var(--ls-max))',
        textTransform: 'uppercase',
      }}>
        ᚱ Crossing the Bifrost…
      </div>
    </div>
  )
}

// Neutral palette for the app-wide crash screen (outside any realm).
const APP_COLORS = {
  bg: '#080D1A',
  primary: '#E9C46A',
  primarySoft: 'rgba(233,196,106,0.12)',
  borderPrimary: 'rgba(233,196,106,0.3)',
  surface: 'rgba(8,13,26,0.92)',
  text: '#EEF1F8',
  textMuted: '#8899B4',
  textDim: '#5B6A85',
}

function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#080D1A', color: '#8899B4', padding: 24, textAlign: 'center' }}>
      <div>
        <div style={{ fontFamily: '"Cinzel", serif', fontSize: 'max(13px, calc(var(--fs-min) * 1.5))', lineHeight: 1.5, letterSpacing: 'min(0.35em, var(--ls-max))', textTransform: 'uppercase', marginBottom: 18 }}>
          ᚾ No branch of the tree leads here
        </div>
        <a href="/" style={{ fontFamily: '"Cinzel", serif', fontSize: 'max(11px, calc(var(--fs-min) * 1.17))', letterSpacing: 'min(0.22em, var(--ls-max))', color: '#E9C46A', textDecoration: 'none', border: '1px solid rgba(233,196,106,0.35)', borderRadius: 999, padding: '14px 24px', display: 'inline-block' }}>
          RETURN TO YGGDRASIL
        </a>
      </div>
    </div>
  )
}

// The app-wide error screen clears itself when you move to another page
// (e.g. pressing Back), instead of staying up until a reload.
function RouteErrorBoundary({ children }) {
  const { pathname } = useLocation()
  return (
    <ErrorBoundary key={pathname} colors={APP_COLORS} returnLabel="Return to Yggdrasil" onReturnHome={() => { window.location.href = '/' }}>
      {children}
    </ErrorBoundary>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteErrorBoundary>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/"           element={<Yggdrasil />} />
            <Route path="/alfheim/*"  element={<Alfheim />} />
            <Route path="/valhalla/*" element={<Valhalla />} />
            <Route path="/midgard/*"  element={<Midgard />} />
            <Route path="/jotunheim/*" element={<Jotunheim />} />
            <Route path="/profile"    element={<ProfilePage />} />
            <Route path="/analytics"  element={<AnalyticsPage />} />
            <Route path="/oracle"     element={<OraclePage />} />
            <Route path="/account"    element={<AccountPage />} />
            <Route path="/review"     element={<YearReview />} />
            <Route path="/chronicle"  element={<ChroniclePage />} />
            {/* Saved links to the pages these two replaced */}
            <Route path="/history"    element={<Navigate to="/chronicle" replace />} />
            <Route path="/for-you"    element={<Navigate to="/oracle" replace />} />
            <Route path="/taste"      element={<Navigate to="/oracle" replace />} />
            <Route path="/u/:username" element={<PublicProfile />} />
            <Route path="*"           element={<NotFound />} />
          </Routes>
        </Suspense>
        </RouteErrorBoundary>
        <StatusBar />
        <CommandBar />
        <PickForMe />
        <HoverPreview />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App