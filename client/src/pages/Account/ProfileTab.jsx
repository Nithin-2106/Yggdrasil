// Your name, your mark on the shield, and the page others can see.
import { useState } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { Card } from '../../components/info/Carving'
import Shield from '../../components/saga/Shield'
import { Field, Note, SubmitButton } from '../Profile/AuthParts'
import { API, fail } from './accountApi'
import { Setting } from './parts'
import { changeLegends } from '../../utils/legends'
import { LOOK } from './look'

const SEEN = ['Your name, your shield and when you joined', 'Your Top 10s', 'How many titles, episodes and chapters you have in each realm', 'How many you finished, and your average scores']
const LEGENDS = 'Your Legends: your Top 10 actresses and actors'
const HIDDEN = ['Your lists', 'What you scored or wrote about a title', 'Your history', 'Your email']

export default function ProfileTab({ summary, onSaved }) {
  const { updateUser } = useAuth()
  const [username, setUsername] = useState(summary.username)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({}) // { of: 'name' | 'page', ok, error }
  const [copied, setCopied] = useState(false)
  const name = username.trim()

  const save = async (of, patch) => {
    setBusy(true); setMsg({})
    try {
      const res = await axios.put(`${API}/profile`, patch)
      updateUser(res.data.user)
      onSaved({ ...res.data.user, isPublic: res.data.isPublic })
      setMsg({ of, ok: of === 'name' ? 'Saved.' : res.data.isPublic ? 'Your profile is now public.' : 'Your profile is now private.' })
    } catch (err) {
      setMsg({ of, error: fail(err, 'Couldn’t save. Please try again.') })
    } finally {
      setBusy(false)
    }
  }
  const showLegends = async () => {
    setBusy(true); setMsg({})
    try {
      const { shown } = await changeLegends({ do: 'show', on: !summary.legendsShown })
      onSaved({ legendsShown: shown })
      setMsg({ of: 'page', ok: shown ? 'Your Legends are on your public page.' : 'Your Legends are private.' })
    } catch (err) {
      setMsg({ of: 'page', error: fail(err, 'Couldn’t save. Please try again.') })
    } finally {
      setBusy(false)
    }
  }
  const seen = summary.legendsShown ? [...SEEN, LEGENDS] : SEEN, hidden = summary.legendsShown ? HIDDEN : [...HIDDEN, LEGENDS]
  const said = of => msg.of === of && <><Note>{msg.error}</Note><Note kind="ok">{msg.ok}</Note></>

  const link = `${window.location.origin}/u/${encodeURIComponent(summary.username)}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* not allowed */ }
  }

  return (
    <div className="ac-two">
      <Card look={LOOK} title="Your name" rune="ᚨ">
        <div className="ac-name">
          <Shield name={name || summary.username} />
          <form className="ac-form" onSubmit={e => { e.preventDefault(); save('name', { username: name }) }} noValidate>
            <Field id="ya-username" label="Username" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" maxLength={30} />
            <p className="ip-note">Shown across the realms. Its first letter is your mark on the shield.</p>
            {said('name')}
            <div className="ac-acts"><SubmitButton busy={busy} busyLabel="Saving…" disabled={!name || name === summary.username}>Save name</SubmitButton></div>
          </form>
        </div>
      </Card>
      <Card look={LOOK} title="Your public page" rune="ᚹ">
        <div className="ac-form">
          <Setting label="Public profile" on={summary.isPublic} onChange={() => save('page', { isPublic: !summary.isPublic })} disabled={busy}>
            {summary.isPublic ? 'Anyone with the link can see it.' : 'Only you can see your profile.'}
          </Setting>
          <Setting label="Show your Legends on it" on={!!summary.legendsShown} onChange={showLegends} disabled={busy}>
            {summary.legendsShown ? 'Your Top 10 actresses and actors are part of your public page.' : 'Your Top 10 actresses and actors stay private.'}
          </Setting>
          {said('page')}
          {summary.isPublic && (
            <div className="ac-link">
              <a href={link} target="_blank" rel="noreferrer">{link}</a>
              <button type="button" className="ip-btn" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
            </div>
          )}
          <div className="ac-shown">
            <div><h3>Others see</h3><ul className="is-seen">{seen.map(s => <li key={s}>{s}</li>)}</ul></div>
            <div><h3>Always private</h3><ul>{hidden.map(s => <li key={s}>{s}</li>)}</ul></div>
          </div>
        </div>
      </Card>
    </div>
  )
}
