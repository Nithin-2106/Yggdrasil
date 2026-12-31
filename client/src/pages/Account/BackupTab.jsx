// The copies of your account the site keeps (one a month, plus those saved by
// hand), bringing one back, the monthly email, and a file to keep yourself.
import { useState } from 'react'
import axios from 'axios'
import { Card } from '../../components/info/Carving'
import { REALM_KEYS } from '../../components/featureTheme'
import { dayKey } from '../../utils/history'
import { Note } from '../Profile/AuthParts'
import { API, day, fail, titles, sendUnsaved } from './accountApi'
import { RestoreChoice, Setting } from './parts'
import { LOOK } from './look'

const KINDS = { monthly: 'Saved automatically', manual: 'Saved by you', before: 'Saved before going back' }
const time = at => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const total = counts => REALM_KEYS.reduce((n, k) => n + (counts[k] || 0), 0)

function Copies({ copies, busy, onBusy, onDone }) {
  const [open, setOpen] = useState(null) // the copy being brought back
  return (
    <ul className="ac-copies" aria-label="Saved copies">
      {copies.map(c => (
        <li key={c.id} className={`is-${c.kind}`}>
          <div>
            <p><b>{day(c.at)}</b><small>{KINDS[c.kind]}, {time(c.at)}</small></p>
            <span>{titles(total(c.counts))}</span>
            {open !== c.id && <button type="button" className="ip-btn" aria-label={`Bring back the copy from ${day(c.at)}, ${time(c.at)}`} disabled={busy} onClick={() => { setOpen(c.id); onDone('') }}>Bring back</button>}
          </div>
          {open === c.id && (
            <RestoreChoice label={`Bring back the copy from ${day(c.at)}`} getWhat={() => ({ id: c.id })} onBusy={onBusy}
              onCancel={() => setOpen(null)} onDone={ok => { setOpen(null); onDone(ok) }} />
          )}
        </li>
      ))}
    </ul>
  )
}

function Download() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const download = async () => {
    setBusy(true); setError('')
    try {
      await sendUnsaved()
      const res = await axios.get(`${API}/export`)
      const url = URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `yggdrasil-backup-${dayKey(new Date())}.json`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(fail(err, 'Couldn’t make the backup.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card look={LOOK} title="Download a backup" rune="ᛚ">
      <div className="ac-form">
        <p className="ip-note">Everything as it is now, as one file to keep yourself. Bring it back under Import.</p>
        <Note>{error}</Note>
        <div className="ac-acts"><button type="button" className="ip-btn" onClick={download} disabled={busy}>{busy ? 'Preparing…' : 'Download'}</button></div>
      </div>
    </Card>
  )
}

export default function BackupTab({ kept }) {
  const { data, error, load, saveNow, setEmail } = kept
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({}) // { of: 'copies' | 'mail', ok, error }
  const attempt = async (of, fn, fallback) => {
    setBusy(true); setMsg({})
    try { setMsg({ of, ok: await fn() }) } catch (err) { setMsg({ of, error: fail(err, fallback) }) } finally { setBusy(false) }
  }
  const said = of => msg.of === of && <><Note>{msg.error}</Note><Note kind="ok">{msg.ok}</Note></>

  return (
    <div className="ac-two is-side">
      <Card look={LOOK} title="Saved copies" rune="ᚠ">
        <div className="ac-lead">
          <p className="ip-note">Once a month a copy of everything is saved here: your lists, ratings, reviews, Top 10s, Legends, smart lists and history. The last six are kept.</p>
          <button type="button" className="ip-btn is-main" onClick={() => attempt('copies', saveNow, 'Couldn’t save a copy.')} disabled={busy}>Back up now</button>
        </div>
        {said('copies')}
        {error && <div className="ac-form"><Note>{error}</Note><div className="ac-acts"><button type="button" className="ip-btn" onClick={load}>Try again</button></div></div>}
        {!data && !error && <p className="ip-note" role="status">Fetching your copies…</p>}
        {data && (data.copies.length
          ? <Copies copies={data.copies} busy={busy} onBusy={setBusy} onDone={ok => { setMsg({ of: 'copies', ok }); if (ok) load() }} />
          : <p className="ip-note">No copies yet. The first is made within a day, or press “Back up now”.</p>)}
      </Card>
      <div className="ac-stack">
        {data && (
          <Card look={LOOK} title="Copies by email" rune="ᛖ">
            <div className="ac-form">
              <Setting label="Email me each copy" on={data.email} onChange={() => attempt('mail', () => setEmail(!data.email), 'Couldn’t change that.')} disabled={busy}>Sends the month’s copy as a file, so your lists are safe even if this site’s database is lost.</Setting>
              {said('mail')}
            </div>
          </Card>
        )}
        <Download />
      </div>
    </div>
  )
}
