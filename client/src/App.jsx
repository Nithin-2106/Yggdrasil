import { Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'
import StatusBar from './components/StatusBar'
import CommandBar from './components/CommandBar'
import PickForMe from './components/PickForMe'
import HoverPreview from './components/HoverPreview'
import Yggdrasil from './pages/Yggdrasil/Yggdrasil'
import { page, preload } from './utils/pages'
import { shutHel } from './utils/hel'

const Alfheim = page('alfheim'), Valhalla = page('valhalla'), Midgard = page('midgard'), Jotunheim = page('jotunheim')
const ProfilePage = page('profile'), AnalyticsPage = page('analytics'), OraclePage = page('oracle'), LegendsPage = page('legends'), AccountPage = page('account')
const PublicProfile = page('u'), YearReview = page('review'), ChroniclePage = page('chronicle'), NotFound = page('lost'), Helheim = page('helheim')

/** Settles once the page this visit opens on is here (main.jsx). */
// eslint-disable-next-line react-refresh/only-export-components
export const ready = preload(window.location.pathname)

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

// Leaving Helheim, by any road, closes it
function HelWarden() {
  const { pathname } = useLocation()
  useEffect(() => { if (pathname !== '/helheim') shutHel() }, [pathname])
  return null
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
            <Route path="/legends"    element={<LegendsPage />} />
            <Route path="/account"    element={<AccountPage />} />
            <Route path="/review"     element={<YearReview />} />
            <Route path="/chronicle"  element={<ChroniclePage />} />
            {/* Saved links to the pages these two replaced */}
            <Route path="/history"    element={<Navigate to="/chronicle" replace />} />
            <Route path="/for-you"    element={<Navigate to="/oracle" replace />} />
            <Route path="/taste"      element={<Navigate to="/oracle" replace />} />
            <Route path="/u/:username" element={<PublicProfile />} />
            <Route path="/helheim"   element={<Helheim />} />
            <Route path="*"           element={<NotFound />} />
          </Routes>
        </Suspense>
        </RouteErrorBoundary>
        <HelWarden />
        <StatusBar />
        <CommandBar />
        <PickForMe />
        <HoverPreview />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App