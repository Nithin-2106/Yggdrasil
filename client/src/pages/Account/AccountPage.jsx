// Account settings: profile, public profile link, sign-in & security,
// backup / import, and deleting the account. A menu beside carved boards, in
// the forge.
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell from '../../components/SagaShell'
import { dayKey } from '../../utils/history'
import { announceListChange } from '../../utils/quickAdd'
import Scene from '../../components/saga/Scene'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { CodeInput, Field, Note, StrengthMeter, SubmitButton } from '../Profile/AuthParts'
import {
  readTextFile, parseMalXml, malRowsToEntries, anilistUserEntries, countBackup, packText,
} from '../../utils/importers'
import KeptCopies, { RestoreChoice } from './KeptCopies'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const API = '/api/account'
const fail = (err, fallback) =>
  !err?.response ? (err?.message && !/Network|timeout/i.test(err.message) ? err.message : 'Couldn’t reach the server. Check your connection and try again.')
    : err.response.data?.message || fallback

function Section({ id, title, sub, children }) {
  return (
    <section className="sg-board ya-section" aria-labelledby={id}>
      <h2 id={id} tabIndex={-1}>{title}</h2>
      {sub && <p className="ya-p">{sub}</p>}
      {children}
    </section>
  )
}

// ── Profile & public link ─────────────────────────────────────────────────────
function ProfileSection({ summary, onSaved }) {
  const { updateUser } = useAuth()
  const [username, setUsername] = useState(summary.username)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({})
  const [copied, setCopied] = useState(false)

  const save = async (patch) => {
    setBusy(true); setMsg({})
    try {
      const res = await axios.put(`${API}/profile`, patch)
      updateUser(res.data.user)
      onSaved({ ...res.data.user, isPublic: res.data.isPublic })
      setMsg({ ok: 'isPublic' in patch && Object.keys(patch).length === 1
        ? (res.data.isPublic ? 'Your profile is now public.' : 'Your profile is now private.')
        : 'Saved.' })
    } catch (err) {
      setMsg({ error: fail(err, 'Couldn’t save. Please try again.') })
    } finally {
      setBusy(false)
    }
  }

  const link = `${window.location.origin}/u/${encodeURIComponent(summary.username)}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* not allowed */ }
  }

  return (
    <Section id="ya-profile" title="Profile" sub="Your name across the realms. Its first letter is your mark on the shield.">
      <form className="ya-form" onSubmit={e => { e.preventDefault(); save({ username: username.trim() }) }} noValidate>
        <Field id="ya-username" label="Username" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" maxLength={30} />
        <Note>{msg.error}</Note>
        <Note kind="ok">{msg.ok}</Note>
        <div className="ya-acts">
          <SubmitButton busy={busy} busyLabel="Saving…" disabled={username.trim() === summary.username}>Save profile</SubmitButton>
        </div>
      </form>

      <div className="ya-switch-row">
        <div>
          <h3>Public profile</h3>
          <p className="ya-p">Lets anyone with the link see your Top 10s and totals. Your lists, reviews and email stay private.</p>
        </div>
        <button
          type="button" role="switch" aria-checked={summary.isPublic} className="ya-toggle"
          onClick={() => save({ isPublic: !summary.isPublic })} disabled={busy}
          aria-label="Public profile"
        ><span /></button>
      </div>
      {summary.isPublic && (
        <div className="ya-link-row">
          <a href={link} target="_blank" rel="noreferrer" className="ya-link-text">{link}</a>
          <button type="button" className="sg-btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
        </div>
      )}
    </Section>
  )
}

// ── Password ──────────────────────────────────────────────────────────────────
function PasswordForm({ hasPassword, onDone }) {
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
    <form className="ya-form" onSubmit={submit} noValidate>
      <h3>{hasPassword ? 'Change password' : 'Set a password'}</h3>
      {!hasPassword && <p className="ya-p">You sign in with Google. Setting a password lets you sign in with your email too.</p>}
      {hasPassword && (
        <Field id="ya-cur" label="Current password" password value={current} onChange={e => setCurrent(e.target.value)} autoComplete="current-password" />
      )}
      <div className="yp-row2">
        <div className="yp-field">
          <Field id="ya-new" label="New password" password value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" />
          <StrengthMeter password={next} />
        </div>
        <Field id="ya-new2" label="Confirm" password value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      <Note>{msg.error}</Note>
      <Note kind="ok">{msg.ok}</Note>
      <div className="ya-acts"><SubmitButton busy={busy} busyLabel="Saving…">{hasPassword ? 'Change password' : 'Set password'}</SubmitButton></div>
    </form>
  )
}

// ── Email ─────────────────────────────────────────────────────────────────────
function EmailForm({ summary, onDone }) {
  const { updateUser } = useAuth()
  const [step, setStep] = useState('form') // form | code
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({})

  const start = async e => {
    e.preventDefault()
    setBusy(true); setMsg({})
    try {
      await axios.post(`${API}/email-start`, { newEmail: email.trim().toLowerCase(), password })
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
      const res = await axios.post(`${API}/email-confirm`, { newEmail: email.trim().toLowerCase(), code: c })
      updateUser(res.data.user)
      setStep('form'); setEmail(''); setPassword(''); setCode('')
      setMsg({ ok: `Your email is now ${res.data.user.email}.` })
      onDone()
    } catch (err) {
      setCode('')
      setMsg({ error: fail(err, 'That code didn’t work.') })
    } finally {
      setBusy(false)
    }
  }

  if (step === 'code') {
    return (
      <form className="ya-form" onSubmit={e => { e.preventDefault(); confirm() }} noValidate>
        <h3>Confirm your new email</h3>
        <p className="ya-p">We sent a 6-digit code to <strong>{email.trim().toLowerCase()}</strong>. It expires in 10 minutes.</p>
        <CodeInput id="ya-email-code" value={code} onChange={setCode} onComplete={confirm} invalid={!!msg.error} disabled={busy} autoFocus />
        <Note>{msg.error}</Note>
        <div className="ya-acts">
          <button type="button" className="sg-btn" onClick={() => { setStep('form'); setCode(''); setMsg({}) }}>Back</button>
          <SubmitButton busy={busy} busyLabel="Checking…">Confirm</SubmitButton>
        </div>
      </form>
    )
  }
  return (
    <form className="ya-form" onSubmit={start} noValidate>
      <h3>Change email</h3>
      <p className="ya-p">Currently <strong>{summary.email}</strong>. We’ll send a code to the new address to confirm it.</p>
      <div className={summary.hasPassword ? 'yp-row2' : ''}>
        <Field id="ya-email" label="New email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
        {summary.hasPassword && (
          <Field id="ya-email-pw" label="Your password" password value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
        )}
      </div>
      <Note>{msg.error}</Note>
      <Note kind="ok">{msg.ok}</Note>
      <div className="ya-acts"><SubmitButton busy={busy} busyLabel="Sending…" disabled={!email.trim()}>Send code</SubmitButton></div>
    </form>
  )
}

// ── Backup & import ───────────────────────────────────────────────────────────
const REALM_OF = Object.fromEntries(REALM_KEYS.map(k => [k, `${REALM_META[k].name} (${REALM_META[k].sub.toLowerCase()})`]))

async function sendInChunks(type, entries, onProgress) {
  const total = { added: 0, skipped: 0, invalid: 0 }
  for (let i = 0; i < entries.length; i += 500) {
    const res = await axios.post(`${API}/import`, { type, entries: entries.slice(i, i + 500) })
    total.added += res.data.added; total.skipped += res.data.skipped; total.invalid += res.data.invalid
    onProgress?.(Math.min(entries.length, i + 500))
    if (res.data.added) announceListChange(type)
  }
  return total
}

function BackupSection() {
  const [copiesKey, setCopiesKey] = useState(0) // moves on when a file was brought back, which saves a copy
  const [downloading, setDownloading] = useState(false)
  const [dlError, setDlError] = useState('')
  const [source, setSource] = useState('backup') // backup | mal | anilist
  const [anilistName, setAnilistName] = useState('')
  const [anilistType, setAnilistType] = useState('anime')
  const [plan, setPlan] = useState(null) // { batches: [{type, entries}], unmatched: [] }, or { text, counts } for a backup
  const [status, setStatus] = useState({}) // { busy, step, error, done, ok }

  const download = async () => {
    setDownloading(true); setDlError('')
    try {
      const res = await axios.get(`${API}/export`)
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `yggdrasil-backup-${dayKey(new Date())}.json`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setDlError(fail(err, 'Couldn’t make the backup.'))
    } finally {
      setDownloading(false)
    }
  }

  const reset = () => { setPlan(null); setStatus({}) }

  const readFile = async file => {
    if (!file) return
    setPlan(null); setStatus({ busy: true, step: 'Reading the file…' })
    try {
      const text = await readTextFile(file)
      if (source === 'backup') {
        const counts = countBackup(text)
        setPlan({ text, counts: REALM_KEYS.map(type => [type, counts[type]]).filter(([, n]) => n) })
      } else {
        const { type, rows } = parseMalXml(text)
        setStatus({ busy: true, step: `Matching ${rows.length} titles with AniList…` })
        const { entries, unmatched } = await malRowsToEntries(type, rows, (n, t) => setStatus({ busy: true, step: `Matching titles with AniList… ${n} / ${t}` }))
        setPlan({ batches: [{ type, entries }], unmatched })
      }
      setStatus({})
    } catch (err) {
      setStatus({ error: fail(err, 'Couldn’t read that file.') })
    }
  }

  const fetchAnilist = async e => {
    e.preventDefault()
    if (!anilistName.trim()) return
    setPlan(null); setStatus({ busy: true, step: 'Reading the AniList list…' })
    try {
      const entries = await anilistUserEntries(anilistName, anilistType)
      if (!entries.length) throw new Error('That AniList list is empty.')
      setPlan({ batches: [{ type: anilistType, entries }], unmatched: [] })
      setStatus({})
    } catch (err) {
      setStatus({ error: fail(err, 'Couldn’t read that AniList list.') })
    }
  }

  const runImport = async () => {
    setStatus({ busy: true, step: 'Importing…' })
    try {
      const results = []
      for (const b of plan.batches) {
        const r = await sendInChunks(b.type, b.entries, n => setStatus({ busy: true, step: `Importing ${REALM_OF[b.type]}… ${n} / ${b.entries.length}` }))
        results.push({ type: b.type, ...r })
      }
      setStatus({ done: results })
      setPlan(null)
    } catch (err) {
      setStatus({ error: fail(err, 'The import stopped partway. Entries already added are kept; running it again skips them.') })
    }
  }

  return (
    <Section id="ya-backup" title="Backup & Import" sub="Keep a copy of your lists, or bring them in from elsewhere.">
      <KeptCopies key={copiesKey} fail={fail} />

      <div className="ya-switch-row">
        <div>
          <h3>Download a backup</h3>
          <p className="ya-p">Everything as it is now, as one file to keep yourself. Import it below to bring it all back.</p>
        </div>
        <button type="button" className="sg-btn" onClick={download} disabled={downloading}>
          {downloading ? 'Preparing…' : 'Download'}
        </button>
      </div>
      <Note>{dlError}</Note>

      <h3>Import</h3>
      <div className="sg-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Import from">
        {[['backup', 'Yggdrasil backup'], ['mal', 'MyAnimeList'], ['anilist', 'AniList']].map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={source === k} tabIndex={source === k ? 0 : -1} disabled={status.busy}
            onClick={() => { setSource(k); reset() }}>{label}</button>
        ))}
      </div>

      {source !== 'anilist' && (
        <div className="ya-form">
          <p className="ya-p">
            {source === 'backup'
              ? 'Choose a file from “Download a backup” or from a monthly email.'
              : <>On MyAnimeList go to <em>Profile → Export</em>, export your anime or manga list, then choose that file here (.xml or .xml.gz). Titles are matched to AniList.</>}
          </p>
          <label className="ya-file">
            <input type="file" accept={source === 'backup' ? '.json,.txt,application/json,text/plain' : '.xml,.gz,application/xml,text/xml'}
              // Emptied at once, so choosing the same file again tries again
              onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; readFile(file) }} disabled={status.busy} />
            <span>Choose file</span>
          </label>
        </div>
      )}
      {source === 'anilist' && (
        <form className="ya-form" onSubmit={fetchAnilist} noValidate>
          <p className="ya-p">Your AniList profile must be public.</p>
          <div className="ya-inline">
            <Field id="ya-al-name" label="AniList username" value={anilistName} onChange={e => setAnilistName(e.target.value)} autoComplete="off" />
            <div className="yp-field">
              <span className="yp-label">List</span>
              <div className="sg-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Which list">
                {[['anime', 'Anime'], ['manga', 'Manga']].map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={anilistType === k} tabIndex={anilistType === k ? 0 : -1} disabled={status.busy} onClick={() => setAnilistType(k)}>{l}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="ya-acts"><SubmitButton busy={status.busy} busyLabel="Reading…" disabled={!anilistName.trim()}>Read list</SubmitButton></div>
        </form>
      )}
      <p className="ya-p">MyDramaList has no export, so dramas, and English series and movies, can only come from a Yggdrasil backup.</p>

      {status.busy && <p className="sg-note" role="status">{status.step}</p>}
      <Note>{status.error}</Note>

      {plan?.text && (
        <RestoreChoice label={plan.counts.length ? `This backup has ${plan.counts.map(([k, n]) => `${n} ${n === 1 ? 'title' : 'titles'} for ${REALM_OF[k]}`).join(', ')}` : 'This backup has no titles'} fail={fail}
          getWhat={async () => ({ file: await packText(plan.text) })}
          onCancel={reset} onDone={ok => { setPlan(null); setStatus({ ok }); setCopiesKey(k => k + 1) }} />
      )}
      {plan?.batches && (
        <div className="ya-plan">
          <ul>
            {plan.batches.map(b => <li key={b.type}><b>{b.entries.length}</b> {b.entries.length === 1 ? 'title' : 'titles'} for {REALM_OF[b.type]}</li>)}
          </ul>
          {plan.unmatched.length > 0 && (
            <p className="ya-p">{plan.unmatched.length} couldn’t be matched and will be left out: {plan.unmatched.slice(0, 5).join(', ')}{plan.unmatched.length > 5 ? '…' : ''}</p>
          )}
          <p className="ya-p">Titles already in your lists are skipped, never overwritten.</p>
          <div className="ya-acts">
            <button type="button" className="sg-btn" onClick={reset} disabled={status.busy}>Cancel</button>
            <button type="button" className="sg-btn is-solid" onClick={runImport} disabled={status.busy}>Import</button>
          </div>
        </div>
      )}
      <Note kind="ok">{status.ok}</Note>
      {status.done && (
        <Note kind="ok">{status.done.map(r => `${REALM_OF[r.type]}: ${r.added} added${r.skipped ? `, ${r.skipped} already there` : ''}${r.invalid ? `, ${r.invalid} unreadable` : ''}`).join(' · ')}</Note>
      )}
    </Section>
  )
}

// ── Delete account ────────────────────────────────────────────────────────────
function DeleteSection({ hasPassword }) {
  const { logout } = useAuth()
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
      logout()
      // A fresh start: nothing of the account stays in memory
      window.location.replace('/')
    } catch (err) {
      setError(fail(err, 'Couldn’t delete the account.'))
      setBusy(false)
    }
  }

  return (
    <Section id="ya-delete" title="Delete account" sub="Removes your account and every list, review and Top 10 in it. This can’t be undone.">
      {!open ? (
        <div className="ya-acts">
          <button type="button" className="sg-btn is-danger" onClick={() => setOpen(true)}>Delete my account…</button>
        </div>
      ) : (
        <form className="ya-form" onSubmit={submit} noValidate>
          <p className="ya-p">Download a backup first if you might want your lists again.</p>
          <div className={hasPassword ? 'yp-row2' : ''}>
            {hasPassword && <Field id="ya-del-pw" label="Your password" password value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />}
            <Field id="ya-del-confirm" label="Type DELETE to confirm" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" />
          </div>
          <Note>{error}</Note>
          <div className="ya-acts">
            <button type="button" className="sg-btn" onClick={() => { setOpen(false); setError('') }}>Cancel</button>
            <SubmitButton className="is-danger" busy={busy} busyLabel="Deleting…" disabled={confirm !== 'DELETE' || (hasPassword && !password)}>Delete forever</SubmitButton>
          </div>
        </form>
      )}
    </Section>
  )
}

const SECTIONS = [['ya-profile', 'Profile'], ['ya-security', 'Sign-in & security'], ['ya-backup', 'Backup & import'], ['ya-delete', 'Delete account']]
// The heading takes focus too, so the keyboard carries on from there
const jump = (e, id) => {
  e.preventDefault()
  const el = document.getElementById(id)
  el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  el?.focus({ preventScroll: true })
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function AccountPage() {
  const { user, loading } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loadError, setLoadError] = useState('')
  usePageTitle('Account Settings')

  const load = () => {
    setLoadError('')
    axios.get(`${API}/summary`)
      .then(r => setSummary(r.data))
      .catch(err => setLoadError(fail(err, 'Couldn’t load your account.')))
  }
  useEffect(() => { setSummary(null); if (user) load() }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/account' }} />

  return (
    <SagaShell className="yp ya">
      <header className="sg-place ya-hero">
        <Scene place="forge" />
        <h1 className="sg-title">Account</h1>
        <p className="yp-sub">Shape how you sign in, who can see you, and where your lists are kept.</p>
      </header>
      <div className="ya-page">
        <div className="ya-side">
          {summary && (
            <nav aria-label="Account sections">
              {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} onClick={e => jump(e, id)}>{label}</a>)}
            </nav>
          )}
        </div>
        <div className="ya-body">
          {loadError && (
            <div className="ya-form">
              <Note>{loadError}</Note>
              <div className="ya-acts"><button type="button" className="sg-btn" onClick={load}>Try again</button></div>
            </div>
          )}
          {!summary && !loadError && <p className="sg-note" role="status">Consulting the runes…</p>}
          {summary && (
            <>
              <ProfileSection summary={summary} onSaved={u => setSummary(s => ({ ...s, ...u }))} />
              <Section id="ya-security" title="Sign-in & security" sub="How you get into your account.">
                <p className="ya-p">
                  {summary.googleConnected ? 'Google is connected' : 'Google isn’t connected'}, and {summary.hasPassword ? 'you have a password' : 'you have no password'}.
                  {!summary.googleConnected && ' To connect Google, sign out and use “Continue with Google” with the same email.'}
                </p>
                <PasswordForm hasPassword={summary.hasPassword} onDone={() => setSummary(s => ({ ...s, hasPassword: true }))} />
                <EmailForm summary={summary} onDone={load} />
              </Section>
              <BackupSection />
              <DeleteSection hasPassword={summary.hasPassword} />
            </>
          )}
        </div>
      </div>
    </SagaShell>
  )
}
