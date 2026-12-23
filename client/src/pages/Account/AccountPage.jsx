// Account settings: profile, public profile link, sign-in & security,
// backup / import, and deleting the account. Same look as the Profile page.
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import WorldBackdrop, { Knot, NAME_RUNES } from '../../components/WorldBackdrop'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { CodeInput, StrengthMeter } from '../Profile/AuthParts'
import {
  readTextFile, parseMalXml, malRowsToEntries, anilistUserEntries, parseBackup,
} from '../../utils/importers'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const API = '/api/account'
const fail = (err, fallback) =>
  !err?.response ? (err?.message && !/Network|timeout/i.test(err.message) ? err.message : 'Couldn’t reach the server. Check your connection and try again.')
    : err.response.data?.message || fallback

const Icon = {
  back: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>,
  warn: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5" /><path d="M12 18h.01" /></svg>,
  check: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>,
  copy: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>,
  down: <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>,
  google: <svg className="yp-i ya-g" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7z" /><path d="M12 21c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21z" /><path d="M6.7 13.3a5.7 5.7 0 0 1 0-3.6V7.2H3.5a9.5 9.5 0 0 0 0 8.6z" /><path d="M12 6.4c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.2l3.2 2.5C7.4 7.9 9.5 6.4 12 6.4z" /></svg>,
}

function Note({ kind = 'error', children }) {
  if (!children) return null
  return kind === 'ok'
    ? <div className="yp-notice is-ok" role="status">{Icon.check}<span>{children}</span></div>
    : <div className="yp-error" role="alert">{Icon.warn}<span>{children}</span></div>
}

function Input({ id, label, rune, hint, ...rest }) {
  return (
    <div className="yp-field">
      <label className="yp-label" htmlFor={id}><b aria-hidden="true">{rune}</b>{label}</label>
      <input id={id} className="yp-input" {...rest} />
      {hint && <p className="ya-hint">{hint}</p>}
    </div>
  )
}

function Btn({ busy, busyLabel, children, kind = 'primary', ...rest }) {
  return (
    <button type="submit" className={`ya-btn is-${kind}`} {...rest} disabled={busy || rest.disabled} aria-busy={busy || undefined}>
      {busy ? busyLabel : children}
    </button>
  )
}

function Section({ id, rune, title, sub, children }) {
  return (
    <section className="ya-card" aria-labelledby={id}>
      <header className="ya-card-h">
        <span className="ya-card-rune" aria-hidden="true">{rune}</span>
        <div>
          <h2 id={id}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

// ── Profile & public link ─────────────────────────────────────────────────────
function ProfileSection({ summary, onSaved }) {
  const { updateUser } = useAuth()
  const [username, setUsername] = useState(summary.username)
  const [image, setImage] = useState(summary.profileImage || '')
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
    <Section id="ya-profile" rune="ᚢ" title="Profile" sub="Your name and picture across the realms.">
      <form className="ya-form" onSubmit={e => { e.preventDefault(); save({ username: username.trim(), profileImage: image.trim() }) }} noValidate>
        <div className="yp-row2">
          <Input id="ya-username" rune="ᚢ" label="Username" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" maxLength={30} />
          <Input id="ya-image" rune="ᛈ" label="Picture URL" type="url" inputMode="url" value={image} onChange={e => setImage(e.target.value)} placeholder="https://…" />
        </div>
        <Note>{msg.error}</Note>
        <Note kind="ok">{msg.ok}</Note>
        <div className="ya-row-end">
          <Btn busy={busy} busyLabel="Saving…" disabled={username.trim() === summary.username && image.trim() === (summary.profileImage || '')}>Save profile</Btn>
        </div>
      </form>

      <div className="ya-divider" />
      <div className="ya-switch-row">
        <div>
          <h3 className="ya-h3">Public profile</h3>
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
          <button type="button" className="ya-btn is-ghost" onClick={copy}>{Icon.copy}<span>{copied ? 'Copied' : 'Copy link'}</span></button>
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
      <h3 className="ya-h3">{hasPassword ? 'Change password' : 'Set a password'}</h3>
      {!hasPassword && <p className="ya-p">You sign in with Google. Setting a password lets you sign in with your email too.</p>}
      {hasPassword && (
        <Input id="ya-cur" rune="ᚲ" label="Current password" type="password" value={current} onChange={e => setCurrent(e.target.value)} autoComplete="current-password" />
      )}
      <div className="yp-row2">
        <div className="yp-field">
          <Input id="ya-new" rune="ᚲ" label="New password" type="password" value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" />
          <StrengthMeter password={next} />
        </div>
        <Input id="ya-new2" rune="ᚲ" label="Confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      <Note>{msg.error}</Note>
      <Note kind="ok">{msg.ok}</Note>
      <div className="ya-row-end"><Btn busy={busy} busyLabel="Saving…">{hasPassword ? 'Change password' : 'Set password'}</Btn></div>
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
        <h3 className="ya-h3">Confirm your new email</h3>
        <p className="ya-p">We sent a 6-digit code to <strong>{email.trim().toLowerCase()}</strong>. It expires in 10 minutes.</p>
        <CodeInput id="ya-email-code" value={code} onChange={setCode} onComplete={confirm} invalid={!!msg.error} disabled={busy} autoFocus />
        <Note>{msg.error}</Note>
        <div className="ya-row-end">
          <button type="button" className="ya-btn is-ghost" onClick={() => { setStep('form'); setMsg({}) }}>Back</button>
          <Btn busy={busy} busyLabel="Checking…">Confirm</Btn>
        </div>
      </form>
    )
  }
  return (
    <form className="ya-form" onSubmit={start} noValidate>
      <h3 className="ya-h3">Change email</h3>
      <p className="ya-p">Currently <strong>{summary.email}</strong>. We’ll send a code to the new address to confirm it.</p>
      <div className={summary.hasPassword ? 'yp-row2' : ''}>
        <Input id="ya-email" rune="ᛖ" label="New email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
        {summary.hasPassword && (
          <Input id="ya-email-pw" rune="ᚲ" label="Your password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
        )}
      </div>
      <Note>{msg.error}</Note>
      <Note kind="ok">{msg.ok}</Note>
      <div className="ya-row-end"><Btn busy={busy} busyLabel="Sending…" disabled={!email.trim()}>Send code</Btn></div>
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
  }
  return total
}

function BackupSection() {
  const [downloading, setDownloading] = useState(false)
  const [dlError, setDlError] = useState('')
  const [source, setSource] = useState('backup') // backup | mal | anilist
  const [anilistName, setAnilistName] = useState('')
  const [anilistType, setAnilistType] = useState('anime')
  const [plan, setPlan] = useState(null) // { batches: [{type, entries}], unmatched: [] }
  const [status, setStatus] = useState({}) // { busy, step, error, done }
  const fileRef = useRef(null)

  const download = async () => {
    setDownloading(true); setDlError('')
    try {
      const res = await axios.get(`${API}/export`)
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `yggdrasil-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setDlError(fail(err, 'Couldn’t make the backup.'))
    } finally {
      setDownloading(false)
    }
  }

  const reset = () => { setPlan(null); setStatus({}); if (fileRef.current) fileRef.current.value = '' }

  const readFile = async file => {
    if (!file) return
    setPlan(null); setStatus({ busy: true, step: 'Reading the file…' })
    try {
      const text = await readTextFile(file)
      if (source === 'backup') {
        const data = parseBackup(text)
        const batches = REALM_KEYS.map(type => ({ type, entries: data[type] })).filter(b => b.entries.length)
        if (!batches.length) throw new Error('That backup has no entries.')
        setPlan({ batches, unmatched: [] })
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
      if (fileRef.current) fileRef.current.value = ''
    } catch (err) {
      setStatus({ error: fail(err, 'The import stopped partway. Entries already added are kept; running it again skips them.') })
    }
  }

  return (
    <Section id="ya-backup" rune="ᛒ" title="Backup & Import" sub="Keep a copy of your lists, or bring them in from elsewhere.">
      <div className="ya-switch-row">
        <div>
          <h3 className="ya-h3">Download a backup</h3>
          <p className="ya-p">Every list, rating, review and Top 10, as one file. Importing it later brings your lists back.</p>
        </div>
        <button type="button" className="ya-btn is-ghost" onClick={download} disabled={downloading}>
          {Icon.down}<span>{downloading ? 'Preparing…' : 'Download'}</span>
        </button>
      </div>
      <Note>{dlError}</Note>

      <div className="ya-divider" />
      <h3 className="ya-h3">Import</h3>
      <div className="ya-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Import from">
        {[['backup', 'Yggdrasil backup'], ['mal', 'MyAnimeList'], ['anilist', 'AniList']].map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={source === k} className={source === k ? 'is-on' : ''}
            onClick={() => { setSource(k); reset() }}>{label}</button>
        ))}
      </div>

      {source !== 'anilist' && (
        <div className="ya-form">
          <p className="ya-p">
            {source === 'backup'
              ? 'Choose a file made with “Download a backup”.'
              : <>On MyAnimeList go to <em>Profile → Export</em>, export your anime or manga list, then choose that file here (.xml or .xml.gz). Titles are matched to AniList.</>}
          </p>
          <label className="ya-file">
            <input ref={fileRef} type="file" accept={source === 'backup' ? '.json,application/json' : '.xml,.gz,application/xml,text/xml'}
              onChange={e => readFile(e.target.files?.[0])} disabled={status.busy} />
            <span>Choose file</span>
          </label>
        </div>
      )}
      {source === 'anilist' && (
        <form className="ya-form" onSubmit={fetchAnilist} noValidate>
          <p className="ya-p">Your AniList profile must be public.</p>
          <div className="ya-inline">
            <Input id="ya-al-name" rune="ᚨ" label="AniList username" value={anilistName} onChange={e => setAnilistName(e.target.value)} autoComplete="off" />
            <div className="yp-field">
              <span className="yp-label"><b aria-hidden="true">ᛚ</b>List</span>
              <div className="ya-seg is-small" role="radiogroup" onKeyDown={radioKeys} aria-label="Which list">
                {[['anime', 'Anime'], ['manga', 'Manga']].map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={anilistType === k} className={anilistType === k ? 'is-on' : ''} onClick={() => setAnilistType(k)}>{l}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="ya-row-end"><Btn busy={status.busy} busyLabel="Reading…" disabled={!anilistName.trim()}>Read list</Btn></div>
        </form>
      )}
      <p className="ya-p ya-small">MyDramaList has no export, so dramas can only come from a Yggdrasil backup.</p>

      {status.busy && <p className="ya-progress" role="status">{status.step}</p>}
      <Note>{status.error}</Note>

      {plan && (
        <div className="ya-plan">
          <ul>
            {plan.batches.map(b => <li key={b.type}><b>{b.entries.length}</b> {b.entries.length === 1 ? 'title' : 'titles'} for {REALM_OF[b.type]}</li>)}
          </ul>
          {plan.unmatched.length > 0 && (
            <p className="ya-p ya-small">{plan.unmatched.length} couldn’t be matched and will be left out: {plan.unmatched.slice(0, 5).join(', ')}{plan.unmatched.length > 5 ? '…' : ''}</p>
          )}
          <p className="ya-p ya-small">Titles already in your lists are skipped, never overwritten.</p>
          <div className="ya-row-end">
            <button type="button" className="ya-btn is-ghost" onClick={reset} disabled={status.busy}>Cancel</button>
            <button type="button" className="ya-btn is-primary" onClick={runImport} disabled={status.busy}>Import</button>
          </div>
        </div>
      )}
      {status.done && (
        <div className="yp-notice is-ok" role="status">{Icon.check}
          <span>
            {status.done.map(r => `${REALM_OF[r.type]}: ${r.added} added${r.skipped ? `, ${r.skipped} already there` : ''}${r.invalid ? `, ${r.invalid} unreadable` : ''}`).join(' · ')}
          </span>
        </div>
      )}
    </Section>
  )
}

// ── Delete account ────────────────────────────────────────────────────────────
function DeleteSection({ hasPassword }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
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
      navigate('/', { replace: true })
    } catch (err) {
      setError(fail(err, 'Couldn’t delete the account.'))
      setBusy(false)
    }
  }

  return (
    <Section id="ya-delete" rune="ᚺ" title="Delete account" sub="Removes your account and every list, review and Top 10 in it. This can’t be undone.">
      {!open ? (
        <div className="ya-row-end">
          <button type="button" className="ya-btn is-danger" onClick={() => setOpen(true)}>Delete my account…</button>
        </div>
      ) : (
        <form className="ya-form" onSubmit={submit} noValidate>
          <p className="ya-p">Download a backup first if you might want your lists again.</p>
          <div className={hasPassword ? 'yp-row2' : ''}>
            {hasPassword && <Input id="ya-del-pw" rune="ᚲ" label="Your password" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />}
            <Input id="ya-del-confirm" rune="ᚺ" label="Type DELETE to confirm" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" />
          </div>
          <Note>{error}</Note>
          <div className="ya-row-end">
            <button type="button" className="ya-btn is-ghost" onClick={() => { setOpen(false); setError('') }}>Cancel</button>
            <Btn kind="danger" busy={busy} busyLabel="Deleting…" disabled={confirm !== 'DELETE' || (hasPassword && !password)}>Delete forever</Btn>
          </div>
        </form>
      )}
    </Section>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function AccountPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [summary, setSummary] = useState(null)
  const [loadError, setLoadError] = useState('')
  usePageTitle('Account Settings')

  const load = () => {
    setLoadError('')
    axios.get(`${API}/summary`)
      .then(r => setSummary(r.data))
      .catch(err => setLoadError(fail(err, 'Couldn’t load your account.')))
  }
  useEffect(() => { if (user) load() }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/account' }} />

  return (
    <div className="yp">
      <WorldBackdrop />
      <header className="yp-top">
        <button type="button" className="yp-back" onClick={() => navigate('/profile')}>
          {Icon.back}<span>Your Legend</span>
        </button>
        <span className="yp-top-runes" aria-hidden="true">{NAME_RUNES}</span>
      </header>
      <main className="yp-main">
        <section className="yp-panel is-wide" aria-labelledby="ya-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
            <div className="yp-head">
              <p className="yp-kicker">Keeper of Worlds</p>
              <h1 className="yp-title" id="ya-title">Account</h1>
              <p className="yp-sub">Settings, backups and sign-in</p>
              <div className="yp-braid" aria-hidden="true" />
            </div>
            <div className="ya-body">
              {loadError && (
                <div className="ya-form">
                  <Note>{loadError}</Note>
                  <div className="ya-row-end"><button type="button" className="ya-btn is-ghost" onClick={load}>Try again</button></div>
                </div>
              )}
              {!summary && !loadError && <p className="ya-progress" role="status">Consulting the runes…</p>}
              {summary && (
                <>
                  <ProfileSection summary={summary} onSaved={u => setSummary(s => ({ ...s, ...u }))} />
                  <Section id="ya-security" rune="ᚲ" title="Sign-in & security" sub="How you get into your account.">
                    <div className="ya-chips">
                      <span className={`ya-chip${summary.googleConnected ? ' is-on' : ''}`}>{Icon.google}{summary.googleConnected ? 'Google connected' : 'Google not connected'}</span>
                      <span className={`ya-chip${summary.hasPassword ? ' is-on' : ''}`}>{summary.hasPassword ? 'Password set' : 'No password'}</span>
                    </div>
                    {!summary.googleConnected && <p className="ya-p ya-small">To connect Google, sign out and use “Continue with Google” with the same email.</p>}
                    <PasswordForm hasPassword={summary.hasPassword} onDone={() => setSummary(s => ({ ...s, hasPassword: true }))} />
                    <div className="ya-divider" />
                    <EmailForm summary={summary} onDone={load} />
                  </Section>
                  <BackupSection />
                  <DeleteSection hasPassword={summary.hasPassword} />
                  <p className="ya-foot-link"><Link to="/review">See your Year in Review</Link></p>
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
