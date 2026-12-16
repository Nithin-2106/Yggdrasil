import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import './Profile.css'

const AUTH_API = '/api/auth'
const NAME_RUNES = 'ᛃ ᚷ ᚷ ᛞ ᚱ ᚨ ᛊ ᛁ ᛚ' // "Yggdrasil"
const FUTHARK = 'ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ · ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ · ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ'

// Each realm's own colour, as used inside it.
const REALMS = [
  { id: 'anime', name: 'Alfheim',  sub: 'Anime', rune: 'ᚨ', path: '/alfheim',  image: '/landing/alfheim.webp',  accent: '#7DF2C4' },
  { id: 'manga', name: 'Valhalla', sub: 'Manga', rune: 'ᚹ', path: '/valhalla', image: '/landing/valhalla.webp', accent: '#FF9F5A' },
  { id: 'drama', name: 'Midgard',  sub: 'Drama', rune: 'ᛗ', path: '/midgard',  image: '/landing/midgard.webp',  accent: '#5CC8FF' },
]

// Fixed, evenly scattered motes (no randomness during render).
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  '--d': `${16 + (i * 7) % 14}s`,
  '--w': `${-((i * 5.3) % 24)}s`,
  '--x': `${((i * 23) % 60) - 30}px`,
  '--s': (0.6 + ((i * 13) % 9) / 10).toFixed(2),
}))

// ── Icons ─────────────────────────────────────────────────────────────────────
const Icon = {
  back: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>,
  eye: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>,
  eyeOff: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>,
  warn: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5" /><path d="M12 18h.01" /></svg>,
  chart: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  tree: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9" /><path d="M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>,
  leave: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></svg>,
}

function Knot({ pos }) {
  return (
    <span className={`yp-knot ${pos}`} aria-hidden="true">
      <svg viewBox="0 0 30 30"><path d="M2 28V10C2 5 5 2 10 2h18" /><path d="M7 28V12c0-3 2-5 5-5h16" opacity=".55" /><circle cx="10" cy="10" r="2.2" /></svg>
    </span>
  )
}

function Seal({ rune }) {
  return (
    <div className="yp-seal" aria-hidden="true">
      <svg viewBox="0 0 74 74">
        <defs><path id="yp-seal-path" d="M37 37m-31 0a31 31 0 1 1 62 0a31 31 0 1 1-62 0" /></defs>
        <circle cx="37" cy="37" r="36" />
        <g className="yp-seal-ring" style={{ transformOrigin: '37px 37px' }}>
          <text><textPath href="#yp-seal-path" textLength="190">{NAME_RUNES} · {NAME_RUNES} ·</textPath></text>
        </g>
      </svg>
      <b>{rune}</b>
    </div>
  )
}

function Backdrop() {
  return (
    <div className="yp-bg" aria-hidden="true">
      <img className="yp-bg-art" src="/landing/yggdrasil_blur.webp" alt="" />
      <div className="yp-bg-shade" />
      <div className="yp-bg-ring">
        <svg viewBox="0 0 200 200" className="yp-ring-a" style={{ transformOrigin: '50% 50%' }}>
          <defs><path id="yp-ring-a" d="M100 100m-92 0a92 92 0 1 1 184 0a92 92 0 1 1-184 0" /></defs>
          <circle cx="100" cy="100" r="97" />
          <circle cx="100" cy="100" r="87" />
          <text><textPath href="#yp-ring-a" textLength="570">{FUTHARK} · {FUTHARK} ·</textPath></text>
        </svg>
        <svg viewBox="0 0 200 200" className="yp-ring-b" style={{ transformOrigin: '50% 50%' }}>
          <defs><path id="yp-ring-b" d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1-140 0" /></defs>
          <circle cx="100" cy="100" r="74" />
          <text><textPath href="#yp-ring-b" textLength="435">{NAME_RUNES} · {NAME_RUNES} · {NAME_RUNES} ·</textPath></text>
        </svg>
      </div>
      <div className="yp-motes">{MOTES.map((s, i) => <i key={i} style={s} />)}</div>
    </div>
  )
}

// ── Shared field ──────────────────────────────────────────────────────────────
function Field({ id, rune, label, optional, invalid, hint, password, ...input }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="yp-field">
      <label className="yp-label" htmlFor={id}>
        <b aria-hidden="true">{rune}</b>{label}{optional && <em>(optional)</em>}
      </label>
      <div className="yp-control">
        <input
          id={id}
          className={`yp-input${password ? ' has-eye' : ''}`}
          type={password ? (shown ? 'text' : 'password') : (input.type || 'text')}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...input}
        />
        {password && (
          <button
            type="button"
            className="yp-eye"
            onClick={() => setShown(s => !s)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
          >
            {shown ? Icon.eyeOff : Icon.eye}
          </button>
        )}
      </div>
      {hint && <p className="yp-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}

function ErrorNote({ children }) {
  return (
    <div className="yp-error" role="alert">
      {Icon.warn}<span>{children}</span>
    </div>
  )
}

function RuneButton({ busy, busyLabel, children }) {
  return (
    <button type="submit" className="yp-rune-btn" disabled={busy} aria-busy={busy || undefined}>
      <span className="yp-orn" aria-hidden="true" />
      <span>{busy ? busyLabel : children}</span>
      <span className="yp-orn" aria-hidden="true" />
    </button>
  )
}

// ── Login Form ────────────────────────────────────────────────────────────────
function LoginForm({ onSwitch }) {
  const { login } = useAuth()
  const navigate  = useNavigate()

  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')

  const handleSubmit = async e => {
    e.preventDefault()
    if (!email.trim() || !password) { setError('Please fill in all fields'); return }
    setError('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/login`, {
        email: email.trim().toLowerCase(),
        password,
      })
      login(res.data.token, res.data.user)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <Field
        id="yp-login-email" rune="ᛖ" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <Field
        id="yp-login-password" rune="ᚲ" label="Password" password
        value={password} onChange={e => setPassword(e.target.value)}
        placeholder="Your secret rune" autoComplete="current-password"
      />

      {error && <ErrorNote>{error}</ErrorNote>}

      <RuneButton busy={loading} busyLabel="Entering…">Enter the Realm</RuneButton>

      <p className="yp-switch">
        No account yet?{' '}
        <button type="button" className="yp-link" onClick={onSwitch}>Create an account</button>
      </p>
    </form>
  )
}

// ── Register Form ─────────────────────────────────────────────────────────────
function RegisterForm({ onSwitch }) {
  const { login } = useAuth()
  const navigate  = useNavigate()

  const [username,     setUsername]     = useState('')
  const [email,        setEmail]        = useState('')
  const [password,     setPassword]     = useState('')
  const [confirm,      setConfirm]      = useState('')
  const [profileImage, setProfileImage] = useState('')
  const [imageBroken,  setImageBroken]  = useState(false)
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState('')

  const handleSubmit = async e => {
    e.preventDefault()
    if (!username.trim() || !email.trim() || !password) {
      setError('Username, email and password are required'); return
    }
    if (password !== confirm) { setError('Passwords do not match'); return }
    if (password.length < 6)  { setError('Password must be at least 6 characters'); return }
    setError('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/register`, {
        username:     username.trim(),
        email:        email.trim().toLowerCase(),
        password,
        profileImage: profileImage.trim(),
      })
      login(res.data.token, res.data.user)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  const passwordMismatch = !!confirm && confirm !== password
  const showPreview = profileImage.trim() && !imageBroken

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <Field
        id="yp-reg-username" rune="ᚢ" label="Username"
        value={username} onChange={e => setUsername(e.target.value)}
        placeholder="Your chosen name" autoComplete="username"
      />
      <Field
        id="yp-reg-email" rune="ᛖ" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <div className="yp-row2">
        <Field
          id="yp-reg-password" rune="ᚲ" label="Password" password
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Min. 6 characters" autoComplete="new-password"
        />
        <Field
          id="yp-reg-confirm" rune="ᚲ" label="Confirm" password
          value={confirm} onChange={e => setConfirm(e.target.value)}
          placeholder="Repeat password" autoComplete="new-password"
          invalid={passwordMismatch}
          hint={passwordMismatch ? 'The runes do not match.' : ''}
        />
      </div>

      <div className="yp-field">
        <label className="yp-label" htmlFor="yp-reg-image">
          <b aria-hidden="true">ᛈ</b>Profile Image URL<em>(optional)</em>
        </label>
        <div className="yp-avatar-row">
          <input
            id="yp-reg-image" className="yp-input" type="url" inputMode="url"
            value={profileImage}
            onChange={e => { setProfileImage(e.target.value); setImageBroken(false) }}
            placeholder="https://…"
          />
          <div className="yp-avatar-prev" aria-hidden="true">
            {showPreview
              ? <img src={profileImage.trim()} alt="" onError={() => setImageBroken(true)} />
              : <span>{username.trim() ? username.trim()[0].toUpperCase() : 'ᚢ'}</span>}
          </div>
        </div>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <RuneButton busy={loading} busyLabel="Forging your legend…">Begin the Journey</RuneButton>

      <p className="yp-switch">
        Already a wanderer?{' '}
        <button type="button" className="yp-link" onClick={onSwitch}>Sign in</button>
      </p>
    </form>
  )
}

// ── Profile View (logged in) ──────────────────────────────────────────────────
function ProfileView() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [counts, setCounts] = useState({})
  const [armed, setArmed] = useState(false)
  const disarm = useRef(null)

  // How many titles the user keeps in each realm (shown on the gates).
  useEffect(() => {
    let live = true
    REALMS.forEach(r => {
      axios.get(`/api/media/${r.id}`)
        .then(res => { if (live && Array.isArray(res.data)) setCounts(c => ({ ...c, [r.id]: res.data.length })) })
        .catch(() => {})
    })
    return () => { live = false }
  }, [])

  useEffect(() => () => clearTimeout(disarm.current), [])

  // Leaving takes a second tap, so a stray click can't sign you out.
  const handleLogout = () => {
    if (!armed) {
      setArmed(true)
      clearTimeout(disarm.current)
      disarm.current = setTimeout(() => setArmed(false), 3500)
      return
    }
    clearTimeout(disarm.current)
    logout()
    navigate('/')
  }

  const initial = (user?.username?.[0] ?? 'ᚢ').toUpperCase()
  const known = REALMS.filter(r => counts[r.id] != null)
  const total = known.reduce((n, r) => n + counts[r.id], 0)

  return (
    <div>
      <div className="yp-hero">
        <div className="yp-avatar">
          <svg viewBox="0 0 148 148" aria-hidden="true">
            <defs><path id="yp-av-path" d="M74 74m-66 0a66 66 0 1 1 132 0a66 66 0 1 1-132 0" /></defs>
            <circle cx="74" cy="74" r="72" />
            <g className="yp-av-ring" style={{ transformOrigin: '74px 74px' }}>
              <text><textPath href="#yp-av-path" textLength="405">{FUTHARK} ·</textPath></text>
            </g>
          </svg>
          <div className="yp-av-face">
            {user?.profileImage
              ? <img src={user.profileImage} alt={user.username} />
              : <span aria-hidden="true">{initial}</span>}
          </div>
        </div>
        <div>
          <h2 className="yp-name">{user?.username}</h2>
          <p className="yp-email">{user?.email}</p>
        </div>
        {known.length > 0 && (
          <p className="yp-total" aria-live="polite"><b>{total}</b> {total === 1 ? 'tale' : 'tales'} across the realms</p>
        )}
      </div>

      <div className="yp-section-h"><h2>Your Realms</h2></div>

      <div className="yp-gates">
        {REALMS.map((r, i) => (
          <button
            key={r.id}
            type="button"
            className="yp-gate"
            style={{ '--accent': r.accent, '--i': i }}
            onClick={() => navigate(r.path)}
            aria-label={`Enter ${r.name}, realm of ${r.sub}${counts[r.id] != null ? `, ${counts[r.id]} titles` : ''}`}
          >
            <span className="yp-gate-art"><img src={r.image} alt="" loading="lazy" /></span>
            <svg className="yp-gate-frame" viewBox="0 0 100 136" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0.5 135.5V42C0.5 15.5 30 4.5 50 0.5c20 4 49.5 15 49.5 41.5v93.5z" />
            </svg>
            <span className="yp-gate-txt" aria-hidden="true">
              <span className="yp-gate-rune">{r.rune}</span>
              <span className="yp-gate-name">{r.name}</span>
              <span className="yp-gate-sub">{r.sub}</span>
              <span className="yp-gate-count">{counts[r.id] != null ? <><b>{counts[r.id]}</b> titles</> : '·'}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="yp-actions">
        <button type="button" className="yp-rune-btn" onClick={() => navigate('/analytics')}>
          <span className="yp-orn" aria-hidden="true" />
          <span>View Analytics</span>
          <span className="yp-orn" aria-hidden="true" />
        </button>
        <div className="yp-actions-row">
          <button type="button" className="yp-ghost" onClick={() => navigate('/')}>
            {Icon.tree}<span>Yggdrasil</span>
          </button>
          <button
            type="button"
            className={`yp-ghost is-danger${armed ? ' is-armed' : ''}`}
            onClick={handleLogout}
            onBlur={() => setArmed(false)}
          >
            {Icon.leave}<span aria-live="polite">{armed ? 'Tap again' : 'Leave the Realm'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main ProfilePage ──────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')

  if (loading) {
    return (
      <div className="yp">
        <Backdrop />
        <div className="yp-loading" role="status">
          <Seal rune="ᚱ" />
          <p>Consulting the runes…</p>
        </div>
      </div>
    )
  }

  const rune     = mode === 'login' ? 'ᚢ' : 'ᚨ'
  const kicker   = user ? 'Keeper of Worlds' : 'The Gate of Yggdrasil'
  const title    = user ? 'Your Legend' : mode === 'login' ? 'Enter the Realm' : 'Forge Your Path'
  const subtitle = user
    ? `Welcome back, ${user.username}`
    : mode === 'login' ? 'Sign in to your account' : 'Create a new account'

  return (
    <div className="yp">
      <Backdrop />

      <header className="yp-top">
        <button type="button" className="yp-back" onClick={() => navigate('/')}>
          {Icon.back}<span>Yggdrasil</span>
        </button>
        <span className="yp-top-runes" aria-hidden="true">{NAME_RUNES}</span>
      </header>

      <main className="yp-main">
        <section className={`yp-panel${user ? ' is-wide' : ''}`} aria-labelledby="yp-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />

            <div className="yp-head">
              {!user && <Seal rune={rune} />}
              <p className="yp-kicker">{kicker}</p>
              <h1 className="yp-title" id="yp-title">{title}</h1>
              <p className="yp-sub">{subtitle}</p>
              <div className="yp-braid" aria-hidden="true" />

              {!user && (
                <div className="yp-tabs" role="tablist" aria-label="Account" data-mode={mode}>
                  <span className="yp-tabs-glide" aria-hidden="true" />
                  {[
                    { key: 'login',    label: 'Sign In',  rune: 'ᚢ' },
                    { key: 'register', label: 'Register', rune: 'ᚨ' },
                  ].map(tab => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      className="yp-tab"
                      aria-selected={mode === tab.key}
                      onClick={() => setMode(tab.key)}
                    >
                      <span aria-hidden="true">{tab.rune}</span>{tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="yp-body">
              {user
                ? <ProfileView />
                : mode === 'login'
                  ? <LoginForm    key="login"    onSwitch={() => setMode('register')} />
                  : <RegisterForm key="register" onSwitch={() => setMode('login')} />
              }
            </div>

            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}
