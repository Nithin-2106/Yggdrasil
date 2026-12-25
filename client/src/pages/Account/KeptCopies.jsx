// The copies of an account the site keeps (one a month, plus those saved by
// hand), the monthly email, and bringing a copy or a file back.
import { useEffect, useId, useState } from 'react'
import axios from 'axios'
import { announceListChange } from '../../utils/quickAdd'
import { reloadSmartLists } from '../../utils/smartLists'
import { flushOutbox, getOfflineStatus } from '../../utils/offline'
import { REALM_KEYS } from '../../components/featureTheme'
import { Note } from '../Profile/AuthParts'

const KINDS = { monthly: 'Saved automatically', manual: 'Saved by you', before: 'Saved before going back' }
const when = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const time = at => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const titles = n => `${n.toLocaleString()} ${n === 1 ? 'title' : 'titles'}`
const total = counts => REALM_KEYS.reduce((n, k) => n + (counts[k] || 0), 0)

// Changes made offline must reach the server first: they belong in the copy
async function sendUnsaved() {
  await flushOutbox()
  if (getOfflineStatus().pending) throw new Error('Some changes made offline aren’t saved yet. Connect to the internet and try again.')
}

/** Puts a copy ({ id }) or a file ({ file }) back, then refreshes every list. Resolves to a sentence. */
async function bringBack(what, mode) {
  await sendUnsaved()
  const { data } = await axios.post('/api/account/restore', { ...what, mode })
  REALM_KEYS.forEach(announceListChange)
  reloadSmartLists()
  const unread = data.invalid ? ` ${titles(data.invalid)} couldn’t be read.` : ''
  if (mode === 'replace') return `Done. Everything is as it was, with ${titles(data.added)}.${unread}`
  return `Done. ${data.added ? `${titles(data.added)} brought back` : 'No titles were missing'}${data.kept ? `, ${data.kept.toLocaleString()} already there` : ''}.${unread}`
}

const MODES = [
  ['missing', 'Add what’s missing', 'Brings back titles you no longer have. Everything else stays as it is.'],
  ['replace', 'Go back to it completely', 'Makes everything exactly as it was then, so titles added since are removed. How things are now is saved first, so you can undo this.'],
]

/** Asks how to bring a backup back, then does it. `getWhat` gives what to send. */
export function RestoreChoice({ label, getWhat, onCancel, onDone, fail }) {
  const id = useId()
  const [mode, setMode] = useState('missing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => {
    setBusy(true); setError('')
    try {
      onDone(await bringBack(await getWhat(), mode))
    } catch (err) {
      setError(fail(err, 'Couldn’t bring it back. Nothing was changed.'))
      setBusy(false)
    }
  }
  return (
    <div className="ya-plan">
      <fieldset className="ya-choice" disabled={busy}>
        <legend>{label}</legend>
        {MODES.map(([k, name, text]) => (
          <label key={k}>
            <input type="radio" name={id} checked={mode === k} onChange={() => setMode(k)} />
            <span><b>{name}</b>{text}</span>
          </label>
        ))}
      </fieldset>
      <Note>{error}</Note>
      <div className="ya-acts">
        <button type="button" className="sg-btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="sg-btn is-solid" onClick={go} disabled={busy}>{busy ? 'Bringing it back…' : 'Bring it back'}</button>
      </div>
    </div>
  )
}

export default function KeptCopies({ fail }) {
  const [data, setData] = useState(null) // { copies, email }
  const [loadError, setLoadError] = useState('')
  const [open, setOpen] = useState(null) // the copy being brought back
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({})

  const load = () => axios.get('/api/account/backups')
    .then(r => { setData(r.data); setLoadError('') })
    .catch(err => setLoadError(fail(err, 'Couldn’t load your copies.')))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const attempt = async (fn, fallback) => {
    setBusy(true); setMsg({})
    try { setMsg({ ok: await fn() }) } catch (err) { setMsg({ error: fail(err, fallback) }) } finally { setBusy(false) }
  }
  const saveNow = () => attempt(async () => {
    await sendUnsaved()
    await axios.post('/api/account/backup-now')
    await load()
    return 'A copy of everything is saved.'
  }, 'Couldn’t save a copy.')
  const toggleEmail = () => attempt(async () => {
    const { data: r } = await axios.put('/api/account/backup-email', { on: !data.email })
    setData(d => ({ ...d, email: r.email }))
    return r.email ? 'You’ll get each month’s copy by email. The first comes within a day or so.' : 'The monthly email is off.'
  }, 'Couldn’t change that.')

  return (
    <>
      <div className="ya-switch-row">
        <div>
          <h3>Monthly copies</h3>
          <p className="ya-p">Once a month a copy of everything is saved here: your lists, ratings, reviews, Top 10s, smart lists and history. The last six are kept.</p>
        </div>
        <button type="button" className="sg-btn" onClick={saveNow} disabled={busy}>Back up now</button>
      </div>
      <Note>{msg.error}</Note>
      <Note kind="ok">{msg.ok}</Note>
      {loadError && <Note>{loadError}</Note>}
      {loadError && <div className="ya-acts"><button type="button" className="sg-btn" onClick={load}>Try again</button></div>}
      {data && !data.copies.length && <p className="ya-p">No copies yet. The first is made within a day, or press “Back up now”.</p>}
      {data?.copies.length > 0 && (
        <ul className="ya-copies" aria-label="Saved copies">
          {data.copies.map(c => (
            <li key={c.id}>
              <div className="ya-copy">
                <p><b>{when(c.at)}</b><span>{titles(total(c.counts))} · {KINDS[c.kind]}, {time(c.at)}</span></p>
                {open !== c.id && <button type="button" className="sg-btn" disabled={busy} aria-label={`Bring back the copy from ${when(c.at)}, ${time(c.at)}`} onClick={() => { setOpen(c.id); setMsg({}) }}>Bring back</button>}
              </div>
              {open === c.id && (
                <RestoreChoice label={`Bring back the copy from ${when(c.at)}`} fail={fail} getWhat={() => ({ id: c.id })}
                  onCancel={() => setOpen(null)} onDone={ok => { setOpen(null); setMsg({ ok }); load() }} />
              )}
            </li>
          ))}
        </ul>
      )}
      {data && (
        <div className="ya-switch-row">
          <div>
            <h3 id="ya-mail">Email me each copy</h3>
            <p className="ya-p">Sends the month’s copy to your email as a file, so your lists are safe even if this site’s database is lost.</p>
          </div>
          <button type="button" role="switch" aria-checked={data.email} aria-labelledby="ya-mail" className="ya-toggle" onClick={toggleEmail} disabled={busy}><span /></button>
        </div>
      )}
    </>
  )
}
