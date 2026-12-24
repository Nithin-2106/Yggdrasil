// Signing in, creating an account and resetting a password: one form at a
// time, beside the doors of your hall.
import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import Scene from '../../components/saga/Scene'
import { CodeInput, Field, GoogleButton, Note, StrengthMeter, SubmitButton } from './AuthParts'

const AUTH_API = '/api/auth'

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
        <Note kind="info">Your session has expired. Sign in again to keep tracking.</Note>
      )}
      <GoogleButton mode="signin" onCredential={google.onCredential} disabled={google.busy} />
      <Field
        id="yp-login-email" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <div className="yp-field">
        <Field
          id="yp-login-password" label="Password" password
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Your password" autoComplete="current-password"
        />
        <button type="button" className="yp-forgot" onClick={() => onForgot(email.trim())}>
          Forgot password?
        </button>
      </div>

      {error && <Note>{error}</Note>}

      <SubmitButton busy={loading || google.busy} busyLabel="Signing in…">Sign in</SubmitButton>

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
        id="yp-reg-username" label="Username"
        value={username} onChange={e => setUsername(e.target.value)}
        placeholder="What should we call you?" autoComplete="username"
      />
      <Field
        id="yp-reg-email" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <div className="yp-row2">
        <div className="yp-field">
          <Field
            id="yp-reg-password" label="Password" password
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="yp-reg-confirm" label="Confirm" password
          value={confirm} onChange={e => setConfirm(e.target.value)}
          placeholder="Repeat password" autoComplete="new-password"
          invalid={passwordMismatch}
          hint={passwordMismatch ? 'These don’t match yet.' : ''}
        />
      </div>

      <div className="yp-field">
        <label className="yp-label" htmlFor="yp-reg-image">
          Picture link <em>(optional)</em>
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
              : <span>{username.trim() ? username.trim()[0].toUpperCase() : '?'}</span>}
          </div>
        </div>
      </div>

      {error && <Note>{error}</Note>}

      <SubmitButton busy={loading || google.busy} busyLabel="Sending your code…">Create account</SubmitButton>

      <p className="yp-switch">
        Already have an account?{' '}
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
        <label className="yp-label" htmlFor="yp-verify-code">Code</label>
        <CodeInput
          id="yp-verify-code" value={code} onChange={setCode} onComplete={submit}
          invalid={!!error} disabled={loading} autoFocus
        />
      </div>

      {error && <Note>{error}</Note>}
      {info && !error && <Note kind="ok">{info}</Note>}

      {restart
        ? <button type="button" className="sg-btn is-solid" onClick={onRestart}>Start again</button>
        : <SubmitButton busy={loading} busyLabel="Checking…">Confirm email</SubmitButton>}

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
        id="yp-forgot-email" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email" autoFocus
      />
      {error && <Note>{error}</Note>}
      <SubmitButton busy={loading} busyLabel="Sending…">Send reset code</SubmitButton>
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
        <label className="yp-label" htmlFor="yp-reset-code">Code</label>
        <CodeInput id="yp-reset-code" value={code} onChange={setCode} disabled={loading} autoFocus />
      </div>
      <div className="yp-row2">
        <div className="yp-field">
          <Field
            id="yp-reset-password" label="New password" password
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="yp-reset-confirm" label="Confirm" password
          value={confirm} onChange={e => setConfirm(e.target.value)}
          placeholder="Repeat password" autoComplete="new-password"
          invalid={mismatch} hint={mismatch ? 'These don’t match yet.' : ''}
        />
      </div>

      {error && <Note>{error}</Note>}
      {info && !error && <Note kind="ok">{info}</Note>}

      <SubmitButton busy={loading} busyLabel="Saving…">Set new password</SubmitButton>
      <ResendRow resend={resend} />
      <p className="yp-switch">
        <button type="button" className="yp-link" onClick={onBack}>Back to sign in</button>
      </p>
    </form>
  )
}

// ── The screen ────────────────────────────────────────────────────────────────
export default function SignIn() {
  // login | register | verify (sign-up code) | forgot | reset
  const [mode, setMode] = useState('login')
  // The sign-up details, kept so "Change email" returns to a filled form.
  const [draft,   setDraft]   = useState(null)
  const [pending, setPending] = useState(null) // { email, minutes }
  const COPY = {
    login:    { tab: 'Sign in',         title: 'Welcome back',      sub: 'Your realms are where you left them.' },
    register: { tab: 'Register',        title: 'Plant your tree',   sub: 'One account for everything you watch and read.' },
    verify:   { tab: 'Confirm email',   title: 'Check your email',  sub: '' },
    forgot:   { tab: 'Forgot password', title: 'Lost your way in?', sub: '' },
    reset:    { tab: 'Reset password',  title: 'A new password',    sub: '' },
  }
  const copy = COPY[mode]
  usePageTitle(copy.tab)

  // Arrow keys move between the Sign In / Register tabs, as tabs should.
  const onTabKey = e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const next = e.key === 'Home' ? 'login' : e.key === 'End' ? 'register' : mode === 'login' ? 'register' : 'login'
    setMode(next)
    // Both tabs are always rendered, so focus can move right away.
    e.currentTarget.parentElement?.querySelector(`[data-tab="${next}"]`)?.focus()
  }

  return (
    <section className="sg-place yp-gate" aria-labelledby="yp-title">
      <div className="yp-doors"><div><Scene place="gate" /></div></div>
      <div className="sg-board">
        <h1 id="yp-title">{copy.title}</h1>
        {copy.sub && <p className="yp-sub">{copy.sub}</p>}
        {(mode === 'login' || mode === 'register') && (
          <div className="yp-tabs" role="tablist" aria-label="Account">
            {[['login', 'Sign in'], ['register', 'Register']].map(([key, label]) => (
              <button
                key={key} type="button" role="tab" data-tab={key}
                aria-selected={mode === key} tabIndex={mode === key ? 0 : -1}
                onKeyDown={onTabKey} onClick={() => setMode(key)}
              >{label}</button>
            ))}
          </div>
        )}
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
      </div>
    </section>
  )
}
