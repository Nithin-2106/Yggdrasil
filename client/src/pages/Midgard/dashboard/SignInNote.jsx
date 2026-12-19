import { useNavigate, useLocation } from 'react-router-dom'
import { C, FONT } from '../theme'

// Small inline invitation to sign in, in place of personal sections.
export default function SignInNote({ text, isCompact }) {
  const navigate = useNavigate()
  const location = useLocation()
  // Sign-in comes back here afterwards (ProfilePage reads state.from)
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: isCompact ? '12px 14px' : '14px 20px', borderRadius: 14,
      background: `linear-gradient(90deg, ${C.gold}10, rgba(14,24,32,0.55) 60%)`,
      border: `1px solid ${C.borderGold}`, minWidth: 0,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      <button type="button" onClick={signIn} style={{
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9AC55)`, border: 'none',
        borderRadius: 999, padding: '0 20px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
      }}>SIGN IN</button>
    </div>
  )
}
