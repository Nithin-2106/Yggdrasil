// How you get into your account: password, email and Google, and the way out
// for good.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { Card } from '../../components/info/Carving'
import { CodeInput, Field, Note, StrengthMeter, SubmitButton } from '../Profile/AuthParts'
import { API, fail } from './accountApi'
import { LOOK } from './look'

function PasswordCard({ hasPassword, onDone }) {
  const { login } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({})

  const submit = async e => {
    e.preventDefault()
    if (next.length < 8) return setMsg({ error: 'Password must be at least 8 characters' })
    if (next !== confirm) return setMsg({ error: 'Passwords do not match' })
    setBusy(true); setMsg({})
    try {
      const res = await axios.post(`${API}/password`, { currentPassword: current, newPassword: next })
      login(res.data.token, res.data.user)
      setCurrent(''); setNext(''); setConfirm('')
      setMsg({ ok: `Password ${hasPassword ? 'changed' : 'set'}. Other devices have been signed out.` })
      onDone()
    } catch (err) {
      setMsg({ error: fail(err, 'Couldn’t change the password.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card look={LOOK} title={hasPassword ? 'Change password' : 'Set a password'} rune="ᚾ">
      <form className="ac-form" onSubmit={submit} noValidate>
        <p className="ip-note">{hasPassword ? 'At least 8 characters. Your other devices are signed out when you change it.' : 'You sign in with Google. A password lets you sign in with your email too.'}</p>
        {hasPassword && <Field id="ya-cur" label="Current password" password value={current} onChange={e => setCurrent(e.target.value)} autoComplete="current-password" />}
        <div className="ac-row">
          <div className="ac-form is-tight">
            <Field id="ya-new" label="New password" password value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" />
            <StrengthMeter password={next} />
          </div>
          <Field id="ya-new2" label="New password again" password value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
        </div>
        <Note>{msg.error}</Note>
        <Note kind="ok">{msg.ok}</Note>
        <div className="ac-acts"><SubmitButton busy={busy} busyLabel="Saving…" disabled={!next || !confirm || (hasPassword && !current)}>{hasPassword ? 'Change password' : 'Set password'}</SubmitButton></div>
      </form>
    </Card>
  )
}

function EmailCard({ summary, onDone }) {
  const { updateUser } = useAuth()
  const [step, setStep] = useState('form') // form | code
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState('') // the address with a code that still works
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({})
  const wanted = email.trim().toLowerCase()

  const start = async e => {
    e.preventDefault()
    setBusy(true); setMsg({})
    try {
      await axios.post(`${API}/email-start`, { newEmail: wanted, password })
      setSentTo(wanted)
      setStep('code')
    } catch (err) {
      setMsg({ error: fail(err, 'Couldn’t send a code.') })
    } finally {
      setBusy(false)
    }
  }

  const confirm = async value => {
    const c = value ?? code
    if (c.length !== 6) return setMsg({ error: 'Enter the 6-digit code from the email' })
    setBusy(true); setMsg({})
    try {
      const res = await axios.post(`${API}/email-confirm`, { newEmail: wanted, code: c })
      updateUser(res.data.user)
      setStep('form'); setEmail(''); setPassword(''); setCode(''); setSentTo('')
      setMsg({ ok: `Your email is now ${res.data.user.email}.` })
      onDone(res.data.user.email)
    } catch (err) {
      setCode('')
      if (err.response?.data?.expired) { setSentTo(''); setStep('form') } // where a new one is asked for
      setMsg({ error: fail(err, 'That code didn’t work.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card look={LOOK} title={step === 'code' ? 'Confirm your new email' : 'Change email'} rune="ᛗ">
      {step === 'code' ? (
        <form className="ac-form" onSubmit={e => { e.preventDefault(); confirm() }} noValidate>
          <p className="ip-note">We sent a 6-digit code to <strong>{wanted}</strong>. It expires in 10 minutes.</p>
          <CodeInput id="ya-email-code" value={code} onChange={setCode} onComplete={confirm} invalid={!!msg.error} disabled={busy} autoFocus />
          <Note>{msg.error}</Note>
          <div className="ac-acts">
            <SubmitButton busy={busy} busyLabel="Checking…">Confirm</SubmitButton>
            <button type="button" className="ip-btn" onClick={() => { setStep('form'); setCode(''); setMsg({}) }}>Back</button>
          </div>
        </form>
      ) : (
        <form className="ac-form" onSubmit={start} noValidate>
          <p className="ip-note">It is <strong>{summary.email}</strong> now. We’ll send a code to the new address to confirm it.</p>
          <div className="ac-row">
            <Field id="ya-email" label="New email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
            {summary.hasPassword && <Field id="ya-email-pw" label="Your password" password value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />}
          </div>
          <Note>{msg.error}</Note>
          <Note kind="ok">{msg.ok}</Note>
          <div className="ac-acts">
            <SubmitButton busy={busy} busyLabel="Sending…" disabled={!wanted}>Send code</SubmitButton>
            {sentTo && sentTo === wanted && <button type="button" className="ip-btn" onClick={() => { setStep('code'); setMsg({}) }}>I have a code</button>}
          </div>
        </form>
      )}
    </Card>
  )
}

function WaysIn({ summary }) {
  const ways = [['Email', summary.email], ['Password', summary.hasPassword ? 'Set' : 'Not set'], ['Google', summary.googleConnected ? 'Connected' : 'Not connected']]
  return (
    <Card look={LOOK} title="How you sign in" rune="ᚲ">
      <dl className="ac-facts">{ways.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {!summary.googleConnected && <p className="ip-note">To connect Google, sign out and use “Continue with Google” with the same email.</p>}
      <p className="ip-note">Signing out, here or on every device, is on <Link to="/profile">your profile</Link>.</p>
    </Card>
  )
}

function DeleteCard({ hasPassword, onBackup }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await axios.post(`${API}/delete`, { password, confirm })
      // A fresh start: nothing of the account stays on this device or in memory
      localStorage.removeItem(`ygg:fy-hidden:${user.id}`)
      await logout()
      window.location.replace('/')
    } catch (err) {
      setError(fail(err, 'Couldn’t delete the account.'))
      setBusy(false)
    }
  }

  return (
    <Card look={LOOK} title="Delete account" rune="ᚺ">
      <p className="ip-note">Removes your account and every list, review and Top 10 in it. This can’t be undone.</p>
      {!open ? (
        <div className="ac-acts"><button type="button" className="ip-btn is-danger" onClick={() => setOpen(true)}>Delete my account…</button></div>
      ) : (
        <form className="ac-form" onSubmit={submit} noValidate>
          <p className="ip-note"><button type="button" className="ac-text" onClick={onBackup}>Download a backup</button> first if you might want your lists again.</p>
          {hasPassword && <Field id="ya-del-pw" label="Your password" password value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />}
          <Field id="ya-del-confirm" label="Type DELETE to confirm" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" />
          <Note>{error}</Note>
          <div className="ac-acts">
            <SubmitButton className="is-danger" busy={busy} busyLabel="Deleting…" disabled={confirm !== 'DELETE' || (hasPassword && !password)}>Delete forever</SubmitButton>
            <button type="button" className="ip-btn" onClick={() => { setOpen(false); setError('') }}>Cancel</button>
          </div>
        </form>
      )}
    </Card>
  )
}

export default function SecurityTab({ summary, onPassword, onEmail, onBackup }) {
  return (
    <div className="ac-two is-side">
      <div className="ac-stack">
        <PasswordCard hasPassword={summary.hasPassword} onDone={onPassword} />
        <EmailCard summary={summary} onDone={onEmail} />
      </div>
      <div className="ac-stack">
        <WaysIn summary={summary} />
        <DeleteCard hasPassword={summary.hasPassword} onBackup={onBackup} />
      </div>
    </div>
  )
}
