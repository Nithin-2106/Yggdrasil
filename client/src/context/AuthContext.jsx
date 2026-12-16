import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)
const TOKEN_KEY = 'mimir_token'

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
  }
  return config
})

// Requests where a 401 means "wrong password", not "your session ended".
const EXPIRED_KEY = 'ygg:session-expired'

const AUTH_FORMS = /^\/api\/auth\/(login|register)/

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  // true while checking a saved token
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))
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
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    setSessionExpired(true)
  }, [setSessionExpired])

  // Any 401 on a signed request means the login is no longer valid. Before
  // this, an expired token left you looking signed in while every list came
  // back empty and every save failed.
  useEffect(() => {
    const id = axios.interceptors.response.use(
      res => res,
      err => {
        const url = err.config?.url || ''
        if (
          err.response?.status === 401 &&
          url.startsWith('/api/') &&
          !AUTH_FORMS.test(url) &&
          err.config?.headers?.Authorization
        ) {
          expireSession()
        }
        return Promise.reject(err)
      },
    )
    return () => axios.interceptors.response.eject(id)
  }, [expireSession])

  // Signing out in one tab signs out the others too.
  useEffect(() => {
    const onStorage = e => {
      if (e.key === TOKEN_KEY && !e.newValue) setUser(null)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // On mount — check if a valid token exists in localStorage
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return

    axios.get('/api/auth/me')
      .then(r => setUser(r.data))
      .catch(err => {
        // Only drop the token when the server rejected it — a network blip
        // or a cold-start 500 shouldn't log the user out.
        const status = err.response?.status
        if (status === 401 || status === 404) {
          localStorage.removeItem(TOKEN_KEY)
          setSessionExpired(true)
        }
      })
      .finally(() => setLoading(false))
  }, [setSessionExpired])

  const login = (token, userData) => {
    localStorage.setItem(TOKEN_KEY, token)
    setUser(userData)
    setSessionExpired(false)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, sessionExpired }}>
      {children}
    </AuthContext.Provider>
  )
}

// Custom hook — all components import this
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
