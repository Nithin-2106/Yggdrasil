// Signing in, creating an account and resetting a password: one form at a
// time, before the doors of your hall. The light between them grows as you get
// closer to being let in.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import Scene from '../../components/saga/Scene'
import { Stone } from '../../components/info/Carving'
import Tabs from '../../components/info/Tabs'
import { Roof } from '../../components/mylist/MyListControls'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { CodeInput, Field, GoogleButton, Note, StrengthMeter, SubmitButton } from './AuthParts'
import { LOOK, VARS } from './look'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import './SignIn.css'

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
function LoginForm({ onForgot, initialEmail }) {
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
      <div className="si-pass">
        <Field
          id="yp-login-password" label="Password" password
          value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Your password" autoComplete="current-password"
        />
        <button type="button" className="si-link" onClick={() => onForgot(email.trim())}>
          Forgot password?
        </button>
      </div>

      {error && <Note>{error}</Note>}

      <SubmitButton busy={loading || google.busy} busyLabel="Signing in…">Sign in</SubmitButton>
    </form>
  )
}

// ── Register Form ─────────────────────────────────────────────────────────────
// Step 1 of sign-up: the details. The server emails a code; the account is
// created once it's entered (VerifyForm).
function RegisterForm({ onCodeSent, draft, setDraft, codeSentFor, onHaveCode }) {
  const { username, email, password, confirm } = draft
  const typed = key => e => { const { value } = e.target; setDraft(d => ({ ...d, [key]: value })) }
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
    }
    // Nothing changed since the code was sent: it still counts
    if (JSON.stringify(details) === codeSentFor) { onHaveCode(); return }
    try {
      const res = await axios.post(`${AUTH_API}/register`, details)
      onCodeSent(details, res.data?.expiresInMinutes, res.data?.signupToken)
    } catch (err) {
      setError(failMessage(err, 'Registration failed. Please try again.'))
      setLoading(false)
    }
  }

  const passwordMismatch = !!confirm && confirm !== password

  return (
    <form className="yp-form" onSubmit={handleSubmit} noValidate>
      <GoogleButton mode="signup" onCredential={google.onCredential} disabled={google.busy} />
      <Field
        id="yp-reg-username" label="Username"
        value={username} onChange={typed('username')}
        placeholder="What should we call you?" autoComplete="username"
      />
      <Field
        id="yp-reg-email" label="Email" type="email"
        value={email} onChange={typed('email')}
        placeholder="your@email.com" autoComplete="email" inputMode="email"
      />
      <div className="si-pair">
        <div className="yp-field">
          <Field
            id="yp-reg-password" label="Password" password
            value={password} onChange={typed('password')}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="yp-reg-confirm" label="Password again" password
          value={confirm} onChange={typed('confirm')}
          placeholder="The same again" autoComplete="new-password"
          invalid={passwordMismatch}
          hint={passwordMismatch ? 'These don’t match yet.' : ''}
        />
      </div>

      {error && <Note>{error}</Note>}

      <SubmitButton busy={loading || google.busy} busyLabel="Sending your code…">Create account</SubmitButton>

      <p className="ip-note">Your lists stay private unless you choose to share your profile.</p>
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
    <p className="ip-note">
      Didn’t get it? Check your spam folder, or{' '}
      <button type="button" className="si-link" onClick={resend.resend} disabled={resend.wait > 0 || resend.sending}>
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
      <p className="ip-note">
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
        ? <button type="button" className="ip-btn is-main" onClick={onRestart}>Start again</button>
        : <SubmitButton busy={loading} busyLabel="Checking…">Confirm email</SubmitButton>}

      <ResendRow resend={resend} />
      <p className="ip-note">
        Wrong address?{' '}
        <button type="button" className="si-link" onClick={onBack}>Change email</button>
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
      <p className="ip-note">Enter your account’s email and we’ll send you a code to choose a new password.</p>
      <Field
        id="yp-forgot-email" label="Email" type="email"
        value={email} onChange={e => setEmail(e.target.value)}
        placeholder="your@email.com" autoComplete="email" inputMode="email" autoFocus
      />
      {error && <Note>{error}</Note>}
      <SubmitButton busy={loading} busyLabel="Sending…">Send reset code</SubmitButton>
      <p className="ip-note">
        Remembered it?{' '}
        <button type="button" className="si-link" onClick={onBack}>Back to sign in</button>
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
      <p className="ip-note">
        If <strong>{email}</strong> has an account, a 6-digit code is on its way. It expires in {minutes || 10} minutes.
      </p>
      <div className="yp-field">
        <label className="yp-label" htmlFor="yp-reset-code">Code</label>
        <CodeInput id="yp-reset-code" value={code} onChange={setCode} disabled={loading} autoFocus />
      </div>
      <div className="si-pair">
        <div className="yp-field">
          <Field
            id="yp-reset-password" label="New password" password
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="Min. 8 characters" autoComplete="new-password"
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="yp-reset-confirm" label="Password again" password
          value={confirm} onChange={e => setConfirm(e.target.value)}
          placeholder="The same again" autoComplete="new-password"
          invalid={mismatch} hint={mismatch ? 'These don’t match yet.' : ''}
        />
      </div>

      {error && <Note>{error}</Note>}
      {info && !error && <Note kind="ok">{info}</Note>}

      <SubmitButton busy={loading} busyLabel="Saving…">Set new password</SubmitButton>
      <ResendRow resend={resend} />
      <p className="ip-note">
        <button type="button" className="si-link" onClick={onBack}>Back to sign in</button>
      </p>
    </form>
  )
}

// ── The screen ────────────────────────────────────────────────────────────────
const TABS = [{ key: 'login', label: 'Sign in', rune: 'ᛞ' }, { key: 'register', label: 'Create account', rune: 'ᛒ' }]
const SIGN_UP = ['Your details', 'Confirm email'], RESET = ['Your email', 'New password']
const COPY = {
  login:    { page: 'Sign in',         title: 'Welcome back',      sub: 'Your realms are where you left them.' },
  register: { page: 'Create account',  title: 'Plant your tree',   sub: 'One account for everything you watch and read.' },
  verify:   { page: 'Confirm email',   title: 'Check your email',  rune: 'ᛖ', steps: SIGN_UP, at: 1 },
  forgot:   { page: 'Forgot password', title: 'Lost your way in?', rune: 'ᚲ', steps: RESET, at: 0 },
  reset:    { page: 'Reset password',  title: 'A new password',    rune: 'ᚲ', steps: RESET, at: 1 },
}

const Steps = ({ names, at }) => (
  <ol className="si-steps" aria-label="Steps">
    {names.map((name, i) => <li key={name} className={i < at ? 'is-done' : ''} aria-current={i === at ? 'step' : undefined}><i aria-hidden="true">{i < at ? <svg viewBox="0 0 12 12"><path d="M2.500 6.500l2.400 2.400L9.600 3.600" /></svg> : i + 1}</i>{name}</li>)}
  </ol>
)

export default function SignIn() {
  // login | register | verify (sign-up code) | forgot | reset
  const [mode, setMode] = useState(useLocation().state?.create ? 'register' : 'login')
  // What's typed to sign up: kept while you look at the other tab or the code
  const [draft,   setDraft]   = useState({ username: '', email: '', password: '', confirm: '' })
  const [pending, setPending] = useState(null) // a sign-up waiting for its code: { email, minutes, token, details }
  const [lost,    setLost]    = useState(null) // a forgotten password: { email, minutes }
  const copy = COPY[mode], first = !copy.steps
  usePageTitle(copy.page)

  return (
    <section className="sg-place si ip" style={VARS} data-near={copy.at ?? (first ? 0 : 1)} aria-labelledby="si-title">
      <div className="si-doors"><div><Scene place="gate" /><i /></div></div>
      <div className="si-hall">
        <Roof />
        <div className="ip-card si-card">
          <LOOK.Filigree color={LOOK.C.gold} size={15} opacity={0.62} inset={5} />
          {first
            ? <Tabs label="Account" tabs={TABS} open={mode} onOpen={setMode} />
            : <Steps names={copy.steps} at={copy.at} />}
          <div id="ip-panel" className="si-panel" {...(first && { role: 'tabpanel', 'aria-labelledby': `ip-tab-${mode}` })}>
            <h1 id="si-title">{copy.rune && <Stone rune={copy.rune} />}{copy.title}</h1>
            {copy.sub && <p className="si-sub">{copy.sub}</p>}
            {mode === 'login' && (
              <LoginForm
                key="login"
                initialEmail={lost?.email ?? pending?.email}
                onForgot={email => { setLost({ email }); setMode('forgot') }}
              />
            )}
            {mode === 'register' && (
              <RegisterForm
                key="register"
                draft={draft} setDraft={setDraft}
                codeSentFor={pending?.details} onHaveCode={() => setMode('verify')}
                onCodeSent={(details, minutes, token) => {
                  setPending({ email: details.email, minutes, token, details: JSON.stringify(details) })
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
                onRestart={() => { setDraft(d => ({ ...d, password: '', confirm: '' })); setPending(null); setMode('register') }}
              />
            )}
            {mode === 'forgot' && (
              <ForgotForm
                key="forgot"
                initialEmail={lost?.email}
                onBack={() => setMode('login')}
                onCodeSent={(email, minutes) => { setLost({ email, minutes }); setMode('reset') }}
              />
            )}
            {mode === 'reset' && lost && (
              <ResetForm key="reset" email={lost.email} minutes={lost.minutes} onBack={() => setMode('login')} />
            )}
          </div>
        </div>
        {first && <p className="si-look">Just looking? <Link to="/">Explore without an account</Link></p>}
      </div>
      <ul className="si-realms" aria-label="One account opens four realms">
        {REALM_KEYS.map(k => { const m = REALM_META[k]; return <li key={k} style={{ '--c': m.accent }}><i aria-hidden="true">{m.rune}</i><b>{m.name}</b><small>{m.sub}</small></li> })}
      </ul>
    </section>
  )
}
