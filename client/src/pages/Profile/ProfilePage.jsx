import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { flushOutbox, getOfflineStatus, subscribeOffline } from '../../utils/offline'
import WorldBackdrop, { Knot, NAME_RUNES, FUTHARK } from '../../components/WorldBackdrop'
import { CodeInput, StrengthMeter, GoogleButton } from './AuthParts'
import './Profile.css'

const AUTH_API = '/api/auth'
// Each realm's own colour, as used inside it.
const REALMS = [
  { id: 'anime', name: 'Alfheim',  sub: 'Anime', rune: 'ᚨ', path: '/alfheim',  image: '/landing/alfheim_thumb.webp',  accent: '#7DF2C4' },
  { id: 'manga', name: 'Valhalla', sub: 'Manga', rune: 'ᚹ', path: '/valhalla', image: '/landing/valhalla_thumb.webp', accent: '#FF9F5A' },
  { id: 'drama', name: 'Midgard',  sub: 'Drama', rune: 'ᛗ', path: '/midgard',  image: '/landing/midgard_thumb.webp',  accent: '#5CC8FF' },
  // Midgard's painting until Jotunheim has its own
  { id: 'screen', name: 'Jotunheim', sub: 'Series & Movies', rune: 'ᚦ', path: '/jotunheim', image: '/landing/midgard_thumb.webp', accent: '#B59BFF' },
]

// ── Icons ─────────────────────────────────────────────────────────────────────
const Icon = {
  back: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>,
  eye: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>,
  eyeOff: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>,
  warn: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5" /><path d="M12 18h.01" /></svg>,
  tree: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9" /><path d="M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>,
  check: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>,
  gear: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></svg>,
  spark: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></svg>,
  history: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /><path d="M12 8v4l3 2" /></svg>,
  calendar: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>,
  leave: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></svg>,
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

// ── Shared field ──────────────────────────────────────────────────────────────
function Field({ id, rune, label, invalid, hint, password, ...input }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="yp-field">
      <label className="yp-label" htmlFor={id}>
        <b aria-hidden="true">{rune}</b>{label}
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

// Where to go after signing in: the page you came from, if it's one of ours.
function useReturnPath() {
  const from = useLocation().state?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/profile') ? from : '/'
}

// Turns a failed request into a sentence for the person.
const failMessage = (err, fallback) =>
  !err.response
    ? 'Couldn’t reach the server. Check your connection and try again.'
    : err.response.data?.message || fallback

// Signs in with a Google ID token and leaves the page.
function useGoogleSignIn(setError) {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const returnTo  = useReturnPath()
  const [busy, setBusy] = useState(false)
  const onCredential = async credential => {
    setError('')
    setBusy(true)
    try {
      const res = await axios.post(`${AUTH_API}/google`, { credential })
      login(res.data.token, res.data.user)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(failMessage(err, 'Google sign-in failed. Please try again.'))
      setBusy(false)
    }
  }
  return { busy, onCredential }
}

// ── Login Form ────────────────────────────────────────────────────────────────
function LoginForm({ onSwitch, onForgot, initialEmail }) {
  const { login, sessionExpired } = useAuth()
  const navigate  = useNavigate()
  const returnTo  = useReturnPath()

  const [email,    setEmail]    = useState(initialEmail || '')
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const google = useGoogleSignIn(setError)

  const handleSubmit = async e => {
    e.preventDefault()
    if (!email.trim() || !password) { setError('Enter your email and password'); return }
    setError('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/login`, {
        email: email.trim().toLowerCase(),
        password,
      })
      login(res.data.token, res.data.user)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(failMessage(err, 'Sign-in failed. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      {sessionExpired && !error && (
        <div className="yp-notice" role="status">
          {Icon.warn}<span>Your session has expired. Sign in again to keep tracking.</span>
        </div>
      )}
      <GoogleButton mode="signin" onCredential={google.onCredential} disabled={google.busy} />
      <Field
        id="yp-login-email" rune="ᛖ" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <div className="yp-field">
        <Field
          id="yp-login-password" rune="ᚲ" label="Password" password
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Your secret rune" autoComplete="current-password"
        />
        <button type="button" className="yp-forgot" onClick={() => onForgot(email.trim())}>
          Forgot password?
        </button>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}

      <RuneButton busy={loading || google.busy} busyLabel="Entering…">Enter the Realm</RuneButton>

      <p className="yp-switch">
        No account yet?{' '}
        <button type="button" className="yp-link" onClick={onSwitch}>Create an account</button>
      </p>
    </form>
  )
}

// ── Register Form ─────────────────────────────────────────────────────────────
// Step 1 of sign-up: the details. The server emails a code; the account is
// created once it's entered (VerifyForm).
function RegisterForm({ onSwitch, onCodeSent, draft }) {
  const [username,     setUsername]     = useState(draft?.username || '')
  const [email,        setEmail]        = useState(draft?.email || '')
  const [password,     setPassword]     = useState(draft?.password || '')
  const [confirm,      setConfirm]      = useState(draft?.password || '')
  const [profileImage, setProfileImage] = useState(draft?.profileImage || '')
  const [imageBroken,  setImageBroken]  = useState(false)
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState('')
  const google = useGoogleSignIn(setError)

  const handleSubmit = async e => {
    e.preventDefault()
    if (!username.trim() || !email.trim() || !password) {
      setError('Username, email and password are required'); return
    }
    if (password.length < 8)  { setError('Password must be at least 8 characters'); return }
    if (password !== confirm) { setError('Passwords do not match'); return }
    setError('')
    setLoading(true)
    const details = {
      username:     username.trim(),
      email:        email.trim().toLowerCase(),
      password,
      profileImage: profileImage.trim(),
    }
    try {
      const res = await axios.post(`${AUTH_API}/register`, details)
      onCodeSent(details, res.data?.expiresInMinutes, res.data?.signupToken)
    } catch (err) {
      setError(failMessage(err, 'Registration failed. Please try again.'))
      setLoading(false)
    }
  }

  const passwordMismatch = !!confirm && confirm !== password
  const showPreview = profileImage.trim() && !imageBroken

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <GoogleButton mode="signup" onCredential={google.onCredential} disabled={google.busy} />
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
        <div className="yp-field">
          <Field
            id="yp-reg-password" rune="ᚲ" label="Password" password
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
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

      <RuneButton busy={loading || google.busy} busyLabel="Sending your code…">Begin the Journey</RuneButton>

      <p className="yp-switch">
        Already a wanderer?{' '}
        <button type="button" className="yp-link" onClick={onSwitch}>Sign in</button>
      </p>
    </form>
  )
}

// "Send a new code" with its one-minute wait.
function useResend(email, purpose, setError, setInfo, token, onRestart) {
  const [wait, setWait] = useState(60)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(w => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])
  const resend = async () => {
    if (wait > 0 || sending) return
    setSending(true)
    setError('')
    try {
      await axios.post(`${AUTH_API}/resend-code`, token ? { email, purpose, token } : { email, purpose })
      setInfo('A new code is on its way.')
      setWait(60)
    } catch (err) {
      const after = err.response?.data?.retryAfter
      if (after) setWait(after)
      if (err.response?.data?.restart) onRestart?.()
      setError(failMessage(err, 'Couldn’t send a new code. Please try again.'))
    } finally {
      setSending(false)
    }
  }
  return { wait, sending, resend }
}

function ResendRow({ resend }) {
  return (
    <p className="yp-resend">
      Didn’t get it? Check your spam folder, or{' '}
      <button type="button" className="yp-link" onClick={resend.resend} disabled={resend.wait > 0 || resend.sending}>
        {resend.sending ? 'Sending…' : resend.wait > 0 ? `send a new code in ${resend.wait}s` : 'send a new code'}
      </button>
    </p>
  )
}

// ── Verify email (step 2 of sign-up) ─────────────────────────────────────────
function VerifyForm({ email, minutes, token, onBack, onRestart }) {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const returnTo  = useReturnPath()
  const [code,    setCode]    = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [info,    setInfo]    = useState('')
  const [restart, setRestart] = useState(false)
  const resend = useResend(email, 'signup', setError, setInfo, token, () => setRestart(true))

  const submit = async value => {
    const c = value ?? code
    if (c.length !== 6) { setError('Enter the 6-digit code from the email'); return }
    setError(''); setInfo('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/verify-email`, { email, code: c, token })
      login(res.data.token, res.data.user)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(failMessage(err, 'That code didn’t work. Please try again.'))
      if (err.response?.data?.restart) setRestart(true)
      setCode('')
      setLoading(false)
    }
  }

  return (
    <form className="yp-form" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
      <p className="yp-lead">
        We sent a 6-digit code to <strong>{email}</strong>. It expires in {minutes || 10} minutes.
      </p>
      <div className="yp-field">
        <label className="yp-label" htmlFor="yp-verify-code"><b aria-hidden="true">ᛞ</b>Code</label>
        <CodeInput
          id="yp-verify-code" value={code} onChange={setCode} onComplete={submit}
          invalid={!!error} disabled={loading} autoFocus
        />
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {info && !error && <div className="yp-notice is-ok" role="status">{Icon.check}<span>{info}</span></div>}

      {restart
        ? <button type="button" className="yp-rune-btn" onClick={onRestart}>
            <span className="yp-orn" aria-hidden="true" /><span>Start again</span><span className="yp-orn" aria-hidden="true" />
          </button>
        : <RuneButton busy={loading} busyLabel="Checking…">Confirm Email</RuneButton>}

      <ResendRow resend={resend} />
      <p className="yp-switch">
        Wrong address?{' '}
        <button type="button" className="yp-link" onClick={onBack}>Change email</button>
      </p>
    </form>
  )
}

// ── Forgot password ──────────────────────────────────────────────────────────
function ForgotForm({ initialEmail, onCodeSent, onBack }) {
  const [email,   setEmail]   = useState(initialEmail || '')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async e => {
    e.preventDefault()
    const value = email.trim().toLowerCase()
    if (!value) { setError('Enter the email you signed up with'); return }
    setError('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/forgot-password`, { email: value })
      onCodeSent(value, res.data?.expiresInMinutes)
    } catch (err) {
      setError(failMessage(err, 'Couldn’t send a code. Please try again.'))
      setLoading(false)
    }
  }

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <p className="yp-lead">Enter your account’s email and we’ll send you a code to choose a new password.</p>
      <Field
        id="yp-forgot-email" rune="ᛖ" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email" autoFocus
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      <RuneButton busy={loading} busyLabel="Sending…">Send Reset Code</RuneButton>
      <p className="yp-switch">
        Remembered it?{' '}
        <button type="button" className="yp-link" onClick={onBack}>Back to sign in</button>
      </p>
    </form>
  )
}

// ── Reset password ───────────────────────────────────────────────────────────
function ResetForm({ email, minutes, onBack }) {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const returnTo  = useReturnPath()
  const [code,     setCode]     = useState('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const [info,     setInfo]     = useState('')
  const resend = useResend(email, 'reset', setError, setInfo)

  const handleSubmit = async e => {
    e.preventDefault()
    if (code.length !== 6)    { setError('Enter the 6-digit code from the email'); return }
    if (password.length < 8)  { setError('Password must be at least 8 characters'); return }
    if (password !== confirm) { setError('Passwords do not match'); return }
    setError(''); setInfo('')
    setLoading(true)
    try {
      const res = await axios.post(`${AUTH_API}/reset-password`, { email, code, password })
      login(res.data.token, res.data.user)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(failMessage(err, 'Couldn’t reset your password. Please try again.'))
      if (err.response?.data?.expired) setCode('')
      setLoading(false)
    }
  }

  const mismatch = !!confirm && confirm !== password
  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <p className="yp-lead">
        If <strong>{email}</strong> has an account, a 6-digit code is on its way. It expires in {minutes || 10} minutes.
      </p>
      <div className="yp-field">
        <label className="yp-label" htmlFor="yp-reset-code"><b aria-hidden="true">ᛞ</b>Code</label>
        <CodeInput id="yp-reset-code" value={code} onChange={setCode} disabled={loading} autoFocus />
      </div>
      <div className="yp-row2">
        <div className="yp-field">
          <Field
            id="yp-reset-password" rune="ᚲ" label="New password" password
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="yp-reset-confirm" rune="ᚲ" label="Confirm" password
          value={confirm} onChange={e => setConfirm(e.target.value)}
          placeholder="Repeat password" autoComplete="new-password"
          invalid={mismatch} hint={mismatch ? 'The runes do not match.' : ''}
        />
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {info && !error && <div className="yp-notice is-ok" role="status">{Icon.check}<span>{info}</span></div>}

      <RuneButton busy={loading} busyLabel="Saving…">Set New Password</RuneButton>
      <ResendRow resend={resend} />
      <p className="yp-switch">
        <button type="button" className="yp-link" onClick={onBack}>Back to sign in</button>
      </p>
    </form>
  )
}

// ── Profile View (logged in) ──────────────────────────────────────────────────
function ProfileView() {
  const { user, logout, logoutEverywhere } = useAuth()
  const navigate = useNavigate()
  const [counts, setCounts] = useState({})
  const [everywhere, setEverywhere] = useState('idle') // idle | armed | busy | failed
  // A profile-picture link that no longer works falls back to the initial.
  const [avatarBroken, setAvatarBroken] = useState(false)
  const [armed, setArmed] = useState(false)
  // Changes the server doesn't have yet are lost on sign-out: say so first
  const { pending } = useSyncExternalStore(subscribeOffline, getOfflineStatus)
  const armedFor = pending ? 9000 : 3500
  const disarm = useRef(null)
  const disarmEverywhere = useRef(null)
  useEffect(() => () => { clearTimeout(disarm.current); clearTimeout(disarmEverywhere.current) }, [])

  // How many titles the user keeps in each realm (shown on the gates).
  useEffect(() => {
    let live = true
    REALMS.forEach(r => {
      // Just the number — not the whole list.
      axios.get(`/api/media/${r.id}`, { params: { count: 1 } })
        .then(res => {
          // An older server (mid-deploy) still sends the whole list.
          const n = typeof res.data?.count === 'number' ? res.data.count : Array.isArray(res.data) ? res.data.length : null
          if (live && n != null) setCounts(c => ({ ...c, [r.id]: n }))
        })
        .catch(() => {})
    })
    return () => { live = false }
  }, [])

  // Leaving takes a second tap, so a stray click can't sign you out.
  const handleLogout = () => {
    if (!armed) {
      setArmed(true)
      flushOutbox()
      clearTimeout(disarm.current)
      disarm.current = setTimeout(() => setArmed(false), armedFor)
      return
    }
    clearTimeout(disarm.current)
    logout()
    navigate('/')
  }

  // Signs out every device — also takes a second tap.
  const handleEverywhere = async () => {
    if (everywhere !== 'armed') {
      setEverywhere('armed')
      flushOutbox()
      // Disarm after a few seconds (iPhones don't fire blur on tap), so a
      // much later stray tap can't sign out every device.
      clearTimeout(disarmEverywhere.current)
      disarmEverywhere.current = setTimeout(() => setEverywhere(s => (s === 'armed' ? 'idle' : s)), armedFor)
      return
    }
    clearTimeout(disarmEverywhere.current)
    setEverywhere('busy')
    try {
      await logoutEverywhere()
      navigate('/')
    } catch {
      setEverywhere('failed')
    }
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
            {user?.profileImage && !avatarBroken
              ? <img src={user.profileImage} alt={user.username} onError={() => setAvatarBroken(true)} />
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
            aria-label={`Enter ${r.name}, realm of ${r.sub}${counts[r.id] != null ? `, ${counts[r.id]} ${counts[r.id] === 1 ? 'title' : 'titles'}` : ''}`}
          >
            <span className="yp-gate-art"><img src={r.image} alt="" loading="lazy" /></span>
            <svg className="yp-gate-frame" viewBox="0 0 100 136" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0.5 135.5V42C0.5 15.5 30 4.5 50 0.5c20 4 49.5 15 49.5 41.5v93.5z" />
            </svg>
            <span className="yp-gate-txt" aria-hidden="true">
              <span className="yp-gate-rune">{r.rune}</span>
              <span className="yp-gate-name">{r.name}</span>
              <span className="yp-gate-sub">{r.sub}</span>
              <span className="yp-gate-count">{counts[r.id] != null ? <><b>{counts[r.id]}</b> {counts[r.id] === 1 ? 'title' : 'titles'}</> : '·'}</span>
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
          <button type="button" className="yp-ghost" onClick={() => navigate('/oracle')}>
            {Icon.spark}<span>Oracle</span>
          </button>
          <button type="button" className="yp-ghost" onClick={() => navigate('/chronicle')}>
            {Icon.history}<span>Chronicle</span>
          </button>
        </div>
        <div className="yp-actions-row">
          <button type="button" className="yp-ghost" onClick={() => navigate('/review')}>
            {Icon.calendar}<span>Year in Review</span>
          </button>
          <button type="button" className="yp-ghost" onClick={() => navigate('/account')}>
            {Icon.gear}<span>Account Settings</span>
          </button>
        </div>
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
        <button
          type="button"
          className="yp-link yp-everywhere"
          onClick={handleEverywhere}
          onBlur={() => everywhere === 'armed' && setEverywhere('idle')}
          disabled={everywhere === 'busy'}
        >
          <span aria-live="polite">
            {everywhere === 'armed' ? 'Tap again to sign out on every device'
              : everywhere === 'busy' ? 'Signing out…'
              : everywhere === 'failed' ? 'Couldn’t reach the server — try again'
              : 'Sign out on all devices'}
          </span>
        </button>
        {pending > 0 && (armed || everywhere === 'armed') && (
          <ErrorNote>{pending === 1 ? '1 change hasn’t' : `${pending} changes haven’t`} been saved to your account yet. Signing out now loses {pending === 1 ? 'it' : 'them'}.</ErrorNote>
        )}
      </div>
    </div>
  )
}

// ── Main ProfilePage ──────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  // login | register | verify (sign-up code) | forgot | reset
  const [mode, setMode] = useState('login')
  // The sign-up details, kept so "Change email" returns to a filled form.
  const [draft,   setDraft]   = useState(null)
  const [pending, setPending] = useState(null) // { email, minutes }
  const COPY = {
    login:    { tab: 'Sign In',          rune: 'ᚢ', title: 'Enter the Realm',  sub: 'Sign in to your account' },
    register: { tab: 'Register',         rune: 'ᚨ', title: 'Forge Your Path',  sub: 'Create a new account' },
    verify:   { tab: 'Confirm Email',    rune: 'ᛞ', title: 'Check Your Email', sub: 'One step left: confirm it’s you' },
    forgot:   { tab: 'Forgot Password',  rune: 'ᚲ', title: 'Lost Your Rune?',  sub: 'Reset your password by email' },
    reset:    { tab: 'Reset Password',   rune: 'ᚲ', title: 'A New Rune',       sub: 'Choose a new password' },
  }
  const copy = COPY[mode]
  usePageTitle(user ? 'Your Legend' : copy.tab)

  // Arrow keys move between the Sign In / Register tabs, as tabs should.
  const onTabKey = e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const next = e.key === 'Home' ? 'login' : e.key === 'End' ? 'register' : mode === 'login' ? 'register' : 'login'
    setMode(next)
    // Both tabs are always rendered, so focus can move right away.
    e.currentTarget.parentElement?.querySelector(`[data-tab="${next}"]`)?.focus()
  }

  if (loading) {
    return (
      <div className="yp">
        <WorldBackdrop />
        <div className="yp-loading" role="status">
          <Seal rune="ᚱ" />
          <p>Consulting the runes…</p>
        </div>
      </div>
    )
  }

  const rune     = copy.rune
  const kicker   = user ? 'Keeper of Worlds' : 'The Gate of Yggdrasil'
  const title    = user ? 'Your Legend' : copy.title
  const subtitle = user ? `Welcome back, ${user.username}` : copy.sub
  const showTabs = !user && (mode === 'login' || mode === 'register')

  return (
    <div className="yp">
      <WorldBackdrop />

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

              {showTabs && (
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
                      data-tab={tab.key}
                      aria-selected={mode === tab.key}
                      tabIndex={mode === tab.key ? 0 : -1}
                      onKeyDown={onTabKey}
                      onClick={() => setMode(tab.key)}
                    >
                      <span aria-hidden="true">{tab.rune}</span>{tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="yp-body">
              {user ? <ProfileView /> : (
                <>
                  {mode === 'login' && (
                    <LoginForm
                      key="login"
                      initialEmail={pending?.email}
                      onSwitch={() => setMode('register')}
                      onForgot={email => { setPending(email ? { email } : null); setMode('forgot') }}
                    />
                  )}
                  {mode === 'register' && (
                    <RegisterForm
                      key="register"
                      draft={draft}
                      onSwitch={() => setMode('login')}
                      onCodeSent={(details, minutes, token) => {
                        setDraft(details)
                        setPending({ email: details.email, minutes, token })
                        setMode('verify')
                      }}
                    />
                  )}
                  {mode === 'verify' && pending && (
                    <VerifyForm
                      key="verify"
                      email={pending.email}
                      minutes={pending.minutes}
                      token={pending.token}
                      onBack={() => setMode('register')}
                      onRestart={() => { setDraft(d => d && { ...d, password: '' }); setMode('register') }}
                    />
                  )}
                  {mode === 'forgot' && (
                    <ForgotForm
                      key="forgot"
                      initialEmail={pending?.email}
                      onBack={() => setMode('login')}
                      onCodeSent={(email, minutes) => { setPending({ email, minutes }); setMode('reset') }}
                    />
                  )}
                  {mode === 'reset' && pending && (
                    <ResetForm key="reset" email={pending.email} minutes={pending.minutes} onBack={() => setMode('login')} />
                  )}
                </>
              )}
            </div>

            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}
