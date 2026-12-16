import { createContext, useContext, useState, useEffect } from 'react'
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

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  // true while checking a saved token
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))

  // On mount — check if a valid token exists in localStorage
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return

    axios.get('/api/auth/me')
      .then(r => setUser(r.data))
      .catch(err => {
        // Only drop the token when the server rejected it — a network blip
        // or a cold-start 500 shouldn't log the user out.
        const status = err.response?.status
        if (status === 401 || status === 404) localStorage.removeItem(TOKEN_KEY)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = (token, userData) => {
    localStorage.setItem(TOKEN_KEY, token)
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// Custom hook — all components import this
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
