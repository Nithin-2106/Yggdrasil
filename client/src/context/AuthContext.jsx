import { isoDay } from '../utils/releaseDates'
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { clearOfflineData, flushOutbox } from '../utils/offline'
import { resetSmartLists } from '../utils/smartLists'

const AuthContext = createContext(null)
const TOKEN_KEY = 'mimir_token'
// Last known profile, so a network blip at startup doesn't make you look
// signed out. Cleared whenever the login ends.
const USER_KEY = 'ygg:user'
// Whose login ran out here, so only that person finds their searches again
const EXPIRED_USER_KEY = 'ygg:expired-user'
const idOf = u => String(u?.id ?? u?._id ?? '')

function readCachedUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null }
}
function rememberUser(u) {
  try { localStorage.setItem(USER_KEY, JSON.stringify(u)) } catch { /* storage full or blocked */ }
}
function forgetLogin() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}
// The login ran out by itself: keep what this person was doing for when
// they're back (see login)
function loginRanOut() {
  // (noted first: another tab tells this from a sign-out by it)
  const id = idOf(readCachedUser())
  if (id) localStorage.setItem(EXPIRED_USER_KEY, id)
  forgetLogin()
}

// What the person signed in was doing, kept on this device by the search
// fields, Pick for me, Compare, and the lookups made
// for titles in their lists
const ACTIVITY = ['ygg:recent-search:', 'ygg:pick:shown', 'ygg:compare:', 'val:latest-ch:', 'mid:tv-slim:']
function forgetActivity() {
  // The titles opened lately, as the service worker keeps them (vite.config.js)
  window.caches?.delete('yggdrasil-tmdb-cache').catch(() => { /* storage blocked */ })
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const store = window[name]
      for (const k of Object.keys(store)) if (ACTIVITY.some(p => k.startsWith(p))) store.removeItem(k)
    } catch { /* storage blocked */ }
  }
}

// Asks the server who the saved login belongs to and saves its answer. The
// server renews a login that's a day old, so regular use never runs into its
// one-year expiry. If the login changed meanwhile (signed out, or renewed by
// another tab), what's saved now is returned instead (null when signed out):
// writing this answer over it would undo that.
async function checkLogin() {
  const sentWith = localStorage.getItem(TOKEN_KEY)
  if (!sentWith) return null
  const { data } = await axios.get('/api/auth/me', { timeout: 10_000 })
  if (localStorage.getItem(TOKEN_KEY) !== sentWith) return readCachedUser()
  const { token, ...profile } = data
  if (token) localStorage.setItem(TOKEN_KEY, token)
  rememberUser(profile)
  return profile
}

// Attach the saved token to every same-origin /api request at send time.
// This used to be an axios default set during render once `user` loaded,
// so requests fired on a hard reload (before /api/auth/me resolved) went
// out without a token, got a 401 and showed empty lists. Reading the token
// per request also keeps it off any cross-origin call made with axios.
axios.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY)
  const url = config.url || ''
  if (token && url.startsWith('/api/') && !config.headers?.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
    // Past rankings are kept by your day, not the server's
    if (/legends|top10|restore/.test(url)) config.headers['X-Day'] = isoDay()
  }
  return config
})

const EXPIRED_KEY = 'ygg:session-expired'
// Requests where a 401 means "wrong password", not "your session ended".
const AUTH_FORMS = /^\/api\/auth\/(login|register)/

export function AuthProvider({ children }) {
  // You are taken to be who you were last time while the server is asked, so
  // your lists don't wait for its answer; a rejected login signs you out
  const [user, setUser]       = useState(() => (localStorage.getItem(TOKEN_KEY) ? readCachedUser() : null))
  // Keeps the same object when nothing changed (a renewed token), so the
  // app doesn't re-render, or lists load again, for nothing
  const show = useCallback(next => setUser(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next)), [])
  // true while checking a saved token whose owner isn't known here
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY) && !readCachedUser())
  // Set when the server rejected a saved login mid-session (token expired or
  // revoked). The sign-in page uses it to explain why you were signed out.
  // Kept in sessionStorage so the notice survives a reload of the tab.
  const [sessionExpired, setSessionExpiredState] = useState(() => sessionStorage.getItem(EXPIRED_KEY) === '1')
  const setSessionExpired = useCallback(value => {
    if (value) sessionStorage.setItem(EXPIRED_KEY, '1')
    else sessionStorage.removeItem(EXPIRED_KEY)
    setSessionExpiredState(value)
  }, [])

  const expireSession = useCallback(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    loginRanOut()
    setUser(null)
    setSessionExpired(true)
  }, [setSessionExpired])

  // Any 401 on a request signed with the current login means that login is
  // no longer valid. Before this, an expired token left you looking signed
  // in while every list came back empty and every save failed. A late reply
  // to a request sent with an older token (before signing in again, here or
  // in another tab) says nothing about the current login, so it's ignored.
  useEffect(() => {
    const id = axios.interceptors.response.use(
      res => res,
      err => {
        const url = err.config?.url || ''
        const sentWith = err.config?.headers?.Authorization
        const current = localStorage.getItem(TOKEN_KEY)
        if (
          err.response?.status === 401 &&
          url.startsWith('/api/') &&
          !AUTH_FORMS.test(url) &&
          sentWith && current && sentWith === `Bearer ${current}`
        ) {
          expireSession()
        }
        return Promise.reject(err)
      },
    )
    return () => axios.interceptors.response.eject(id)
  }, [expireSession])

  // A tab or installed app left open for days never restarts, so check the
  // login again when it comes back into view after a day — that also hands
  // back a renewed token, so it isn't signed out at the one-year mark.
  useEffect(() => {
    let lastCheck = Date.now()
    const onVisible = async () => {
      if (document.visibilityState !== 'visible' || !localStorage.getItem(TOKEN_KEY)) return
      if (Date.now() - lastCheck < 24 * 60 * 60 * 1000) return
      lastCheck = Date.now()
      try {
        const profile = await checkLogin()
        if (profile) show(profile)
      } catch { /* a 401 is handled by the interceptor; anything else waits for next time */ }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [show])

  // Whenever the signed-in account changes (sign-out, expired login, a
  // sign-out in another tab, someone else signing in), drop the per-account
  // caches so nothing from the last account shows or gets saved into this one.
  const lastUserId = useRef(null), lastPerson = useRef(null) // (the second outlives an expired login)
  const userId = user ? (user.id ?? user._id ?? null) : null
  useEffect(() => {
    // (Not when the app opens and finds who is signed in: nothing to drop)
    if (lastUserId.current && lastUserId.current !== userId) {
      resetSmartLists()
      window.dispatchEvent(new CustomEvent('ygg:account-changed'))
      if (!userId) flushOutbox() // nothing of theirs is waiting any more
    }
    if (userId) {
      if (lastPerson.current && lastPerson.current !== userId) forgetActivity()
      lastPerson.current = userId
    }
    lastUserId.current = userId
  }, [userId])

  // Signing out in one tab signs out the others too, and signing in (or
  // into another account) in one tab shows that account in the others, so a
  // tab never shows one account while its requests carry another's token.
  useEffect(() => {
    const onStorage = e => {
      if (e.key === TOKEN_KEY) {
        if (!e.newValue) {
          if (!localStorage.getItem(EXPIRED_USER_KEY)) forgetActivity()
          setUser(null)
          return
        }
        setSessionExpired(false)
        // The other tab saves the profile alongside the token; if it isn't
        // there, ask the server who this token belongs to
        const cached = readCachedUser()
        if (cached) { show(cached); return }
        axios.get('/api/auth/me')
          .then(({ data }) => {
            if (localStorage.getItem(TOKEN_KEY) !== e.newValue) return
            const profile = { ...data }
            delete profile.token
            rememberUser(profile)
            show(profile)
          })
          .catch(() => { /* a 401 is handled by the interceptor */ })
      } else if (e.key === USER_KEY && e.newValue && localStorage.getItem(TOKEN_KEY)) {
        try { show(JSON.parse(e.newValue)) } catch { /* not a profile */ }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [setSessionExpired, show])

  // On mount — check if a valid token exists in localStorage
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    let cancelled = false

    const check = async () => {
      // Offline: carry on as the last known profile straight away (the
      // offline copy of your lists needs it), and check once back online.
      if (typeof navigator !== 'undefined' && navigator.onLine === false && readCachedUser()) {
        window.addEventListener('online', () => {
          checkLogin().then(profile => { if (profile) show(profile) }).catch(() => { /* a 401 is handled by the interceptor */ })
        }, { once: true })
        return
      }
      // A network blip or a cold-start 5xx is retried; only a rejected token signs you out.
      for (const delay of [0, 1500, 4000]) {
        if (delay) await new Promise(r => setTimeout(r, delay))
        if (cancelled) return
        const token = localStorage.getItem(TOKEN_KEY)
        try {
          const profile = await checkLogin()
          if (profile && !cancelled) show(profile)
          return
        } catch (err) {
          if (err.response?.status === 401) {
            // Another tab signed in while this was on its way: that login stands
            const now = localStorage.getItem(TOKEN_KEY)
            if (now && now !== token) { if (!cancelled) setUser(readCachedUser()); return }
            loginRanOut()
            setUser(null)
            setSessionExpired(true)
            return
          }
          if (cancelled) return
          setLoading(false)
        }
      }
    }
    check().finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [setSessionExpired, show])

  const login = (token, userData) => {
    const before = localStorage.getItem(EXPIRED_USER_KEY)
    if (before && before !== idOf(userData)) {
      // Someone else: the last person's lists and searches leave this device.
      // Changes they hadn't sent yet stay for when they're back.
      forgetActivity()
      clearOfflineData(before, { keepUnsent: true })
    }
    localStorage.removeItem(EXPIRED_USER_KEY)
    localStorage.setItem(TOKEN_KEY, token)
    rememberUser(userData)
    setUser(userData)
    setSessionExpired(false)
    // Changes saved offline before the login lapsed can go now
    setTimeout(flushOutbox, 500)
  }

  // Account settings changed the name or email.
  const updateUser = (userData) => {
    rememberUser(userData)
    setUser(userData)
  }

  // Signing out also wipes the offline copy of your lists and what you
  // searched, compared and were shown from this device. Resolves once the
  // copy is gone.
  const logout = () => {
    const cleared = clearOfflineData()
    forgetLogin()
    localStorage.removeItem(EXPIRED_USER_KEY)
    forgetActivity()
    setUser(null)
    return cleared
  }

  // Ends the login on every device (the server rejects all older tokens).
  const logoutEverywhere = async () => {
    await axios.post('/api/auth/logout-all')
    logout()
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, logoutEverywhere, updateUser, sessionExpired }}>
      {children}
    </AuthContext.Provider>
  )
}

// Custom hook — all components import this
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
