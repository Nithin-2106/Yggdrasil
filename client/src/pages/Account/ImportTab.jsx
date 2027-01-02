// Bringing titles in: from a backup file, from MyAnimeList or from AniList.
import { useState } from 'react'
import axios from 'axios'
import { Card } from '../../components/info/Carving'
import { REALM_KEYS } from '../../components/featureTheme'
import { announceListChange } from '../../utils/quickAdd'
import { readTextFile, parseMalXml, malRowsToEntries, anilistUserEntries, countBackup, packText } from '../../utils/importers'
import { Field, Note, SubmitButton } from '../Profile/AuthParts'
import { API, REALM_OF, fail, sendUnsaved, titles } from './accountApi'
import { RestoreChoice, Tiles } from './parts'
import { LOOK } from './look'

const SOURCES = [
  ['backup', 'Yggdrasil', 'A backup file you kept'],
  ['mal', 'MyAnimeList', 'A list you exported'],
  ['anilist', 'AniList', 'Straight from a public profile'],
]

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

export default function ImportTab({ onRestored }) {
  const [source, setSource] = useState('backup') // backup | mal | anilist
  const [anilistName, setAnilistName] = useState('')
  const [anilistType, setAnilistType] = useState('anime')
  const [plan, setPlan] = useState(null) // { batches: [{type, entries}], unmatched: [] }, or { text, counts } for a backup
  const [status, setStatus] = useState({}) // { busy, step, error, done, ok }
  const [restoring, setRestoring] = useState(false)
  const busy = status.busy || restoring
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
      await sendUnsaved()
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
    <div className="ac-two is-side">
      <Card look={LOOK} title="Bring titles in" rune="ᚱ">
        <div className="ac-form">
          <Tiles label="Import from" options={SOURCES} value={source} disabled={busy} onChange={k => { setSource(k); reset() }} />

          {source !== 'anilist' ? (
            <>
              <p className="ip-note">
                {source === 'backup'
                  ? 'Choose a file from “Download a backup” or from a monthly email.'
                  : <>On MyAnimeList go to <strong>Profile → Export</strong>, export your anime or manga list, then choose that file here (.xml or .xml.gz).</>}
              </p>
              <label className="ac-file">
                <input type="file" accept={source === 'backup' ? '.json,.txt,application/json,text/plain' : '.xml,.gz,application/xml,text/xml'}
                  // Emptied at once, so choosing the same file again tries again
                  onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; readFile(file) }} disabled={busy} />
                <span>
                  <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 4h12l6 6v18H7zM19 4v6h6M16 24V14M11.500 18.500L16 14l4.500 4.500" /></svg>
                  Choose file
                </span>
              </label>
            </>
          ) : (
            <form className="ac-form" onSubmit={fetchAnilist} noValidate>
              <div className="ac-row">
                <Field id="ya-al-name" label="AniList username" value={anilistName} onChange={e => setAnilistName(e.target.value)} autoComplete="off" />
                <div className="yp-field">
                  <span className="yp-label">List</span>
                  <Tiles label="Which list" options={[['anime', 'Anime'], ['manga', 'Manga']]} value={anilistType} disabled={status.busy} onChange={setAnilistType} />
                </div>
              </div>
              <div className="ac-acts"><SubmitButton busy={status.busy} busyLabel="Reading…" disabled={!anilistName.trim()}>Read list</SubmitButton></div>
            </form>
          )}

          {status.busy && <p className="ac-step" role="status">{status.step}</p>}
          <Note>{status.error}</Note>
          {plan?.text && (
            <RestoreChoice label={plan.counts.length ? `This backup has ${plan.counts.map(([k, n]) => `${titles(n)} for ${REALM_OF[k]}`).join(', ')}` : 'This backup has no titles'}
              getWhat={async () => ({ file: await packText(plan.text) })} onBusy={setRestoring}
              onCancel={reset} onDone={ok => { setPlan(null); setStatus({ ok }); onRestored() }} />
          )}
          {plan?.batches && (
            <div className="ac-plan">
              <ul>{plan.batches.map(b => <li key={b.type}><b>{b.entries.length.toLocaleString()}</b> {b.entries.length === 1 ? 'title' : 'titles'} for {REALM_OF[b.type]}</li>)}</ul>
              {plan.unmatched.length > 0 && (
                <p className="ip-note">{plan.unmatched.length} couldn’t be matched and will be left out: {plan.unmatched.slice(0, 5).join(', ')}{plan.unmatched.length > 5 ? '…' : ''}</p>
              )}
              <div className="ac-acts">
                <button type="button" className="ip-btn is-main" onClick={runImport} disabled={status.busy}>Import</button>
                <button type="button" className="ip-btn" onClick={reset} disabled={status.busy}>Cancel</button>
              </div>
            </div>
          )}
          <Note kind="ok">{status.ok}</Note>
          {status.done && (
            <Note kind="ok">{status.done.map(r => `${REALM_OF[r.type]}: ${r.added} added${r.skipped ? `, ${r.skipped} already there` : ''}${r.invalid ? `, ${r.invalid} unreadable` : ''}`).join(' · ')}</Note>
          )}
        </div>
      </Card>
      <Card look={LOOK} title="Good to know" rune="ᛁ">
        <ul className="ac-know">
          {source === 'backup'
            ? <><li>You choose whether to add only what’s missing, or go back to the backup completely.</li><li>A backup brings back everything: scores, reviews, Top 10s, Legends, smart lists and history.</li></>
            : <><li>Titles already in your lists are skipped, never overwritten.</li>{source === 'mal' ? <li>Titles are matched with AniList. You see any that couldn’t be before you import.</li> : <li>The AniList profile must be public.</li>}</>}
          <li>MyDramaList has no export, so dramas, and English series and movies, can only come from a Yggdrasil backup.</li>
        </ul>
      </Card>
    </div>
  )
}
