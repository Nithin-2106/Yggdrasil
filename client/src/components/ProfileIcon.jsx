// The way to your profile, in every navbar: your sigil, or a rune when
// signed out. Colours the ring's glow with the realm's own.
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Sigil from './saga/Sigil'
import './ProfileIcon.css'

export default function ProfileIcon({ glow = '#c9a84c', size = 34 }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  if (!user && location.pathname === '/profile') return null // you are at the door already
  // Remember where you were, so signing in brings you back here.
  const from = location.pathname === '/profile' ? undefined : location.pathname + location.search
  return (
    <button
      type="button" className="profile-icon" style={{ '--pi': `${size}px`, '--pi-glow': glow }}
      onClick={() => navigate('/profile', { state: { from } })}
      title={user ? user.username : 'Sign in'}
      aria-label={user ? `Your profile, ${user.username}` : 'Sign in'}
    >
      {user ? <Sigil name={user.username} /> : <Sigil letter="ᚢ" />}
    </button>
  )
}
