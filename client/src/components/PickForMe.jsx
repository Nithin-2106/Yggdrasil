// "Pick something for me": a random title from your plans, across realms,
// narrowed by mood (your tags), length and genre. Opened with openPickForMe().
import { useEffect, useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { themeVars, WORLD_THEME, REALM_META, entryHref } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { collectTags, hasTag } from '../utils/tags'
import { announceListChange } from '../utils/quickAdd'
import { I } from './FeatureIcons'
import './Features.css'

const REALMS = ['anime', 'manga', 'drama']
const SOURCES = [
  { id: 'plan', label: 'From my plans', test: (e, r) => e.status === REALM_META[r].plan },
  { id: 'hold', label: 'On hold', test: e => e.status === 'On Hold' },
  { id: 'revisit', label: 'Favourites to revisit', test: e => e.status === 'Completed' && typeof e.rating === 'number' && e.rating >= 8 },
]
// Length bands per realm (episodes, chapters).
const BANDS = {
  anime: { short: 13, medium: 26 },
  manga: { short: 50, medium: 200 },
  drama: { short: 12, medium: 24 },
}
const LENGTHS = [['any', 'Any length'], ['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']]

function lengthBand(e, realm) {
  if (e.format === 'Movie') return 'short'
  const total = e.episodes?.total ?? e.chapters?.total
  if (!total) return null
  const b = BANDS[realm]
  return total <= b.short ? 'short' : total <= b.medium ? 'medium' : 'long'
}
const lengthText = (e, realm) => {
  if (e.format === 'Movie') return 'Film'
  const total = e.episodes?.total ?? e.chapters?.total
  return total ? `${total} ${REALM_META[realm].short}` : ''
}
const todayDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function PickForMe() {
  const [preset, setPreset] = useState(undefined) // undefined: closed
  useEffect(() => {
    const onPick = e => setPreset(e.detail?.realm || null)
    window.addEventListener('ygg:pick', onPick)
    return () => window.removeEventListener('ygg:pick', onPick)
  }, [])
  return preset !== undefined ? <Picker preset={preset} onClose={() => setPreset(undefined)} /> : null
}

function Picker({ preset, onClose }) {
  const id = useId()
  const { user } = useAuth()
  const ref = useFeatureDialog(true, onClose)
  const [lists, setLists] = useState(null)
  const [error, setError] = useState('')
  const [realms, setRealms] = useState(() => (preset ? [preset] : REALMS))
  const [source, setSource] = useState('plan')
  const [length, setLength] = useState('any')
  const [moods, setMoods] = useState([])
  const [genre, setGenre] = useState('')
  const [pick, setPick] = useState(null)
  const [startState, setStartState] = useState('')

  useEffect(() => {
    if (!user) return undefined
    let live = true
    Promise.all(REALMS.map(r => axios.get(`/api/media/${r}`).then(res => (Array.isArray(res.data) ? res.data : []).map(e => ({ ...e, _realm: r })))))
      .then(parts => { if (live) setLists(parts.flat()) })
      .catch(() => { if (live) setError('Couldn’t load your lists. Please try again.') })
    return () => { live = false }
  }, [user])

  const base = useMemo(() => {
    const src = SOURCES.find(s => s.id === source)
    return (lists || []).filter(e => realms.includes(e._realm) && src.test(e, e._realm))
  }, [lists, realms, source])
  const moodChoices = useMemo(() => collectTags(base).slice(0, 16), [base])
  const genreChoices = useMemo(() => {
    const m = new Map()
    for (const e of base) for (const g of e.genres || []) m.set(g, (m.get(g) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, 30)
  }, [base])
  const pool = useMemo(() => base.filter(e =>
    (length === 'any' || lengthBand(e, e._realm) === length)
    && (!moods.length || moods.some(t => hasTag(e, t)))
    && (!genre || (e.genres || []).includes(genre))), [base, length, moods, genre])

  const draw = () => {
    if (!pool.length) { setPick(null); return }
    const others = pool.length > 1 && pick ? pool.filter(e => e._id !== pick._id) : pool
    setPick(others[Math.floor(Math.random() * others.length)])
    setStartState('')
  }
  // A fresh pick whenever the filters change the pool.
  // Not on every list change: starting a title updates the list, and the
  // pick should stay put to show it worked.
  const loaded = lists !== null
  useEffect(() => { if (loaded) draw() }, [loaded, realms, source, length, moods, genre]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    if (!pick) return
    const realm = pick._realm
    setStartState('busy')
    try {
      const body = { status: REALM_META[realm].active }
      if (!pick.dateStarted) body.dateStarted = todayDate()
      await axios.put(`/api/media/${realm}/${pick._id}`, body)
      announceListChange(realm)
      setStartState('ok')
      setLists(ls => ls.map(e => (e._id === pick._id ? { ...e, ...body } : e)))
    } catch {
      setStartState('error')
    }
  }

  const toggleRealm = r => setRealms(rs => (rs.includes(r) ? (rs.length > 1 ? rs.filter(x => x !== r) : rs) : [...rs, r]))
  const toggleMood = t => setMoods(ms => (ms.includes(t) ? ms.filter(x => x !== t) : [...ms, t]))
  const clear = () => { setLength('any'); setMoods([]); setGenre('') }
  const filtered = length !== 'any' || moods.length || genre

  const pickRealm = pick ? REALM_META[pick._realm] : null
  const accent = preset ? REALM_META[preset].accent : WORLD_THEME.primary
  const href = pick ? entryHref(pick._realm, pick) : null
  const meta = pick ? [lengthText(pick, pick._realm), pick.year, (pick.genres || []).slice(0, 3).join(', ')].filter(Boolean) : []
  const startLabel = pick
    ? startState === 'ok' ? `Now ${pickRealm.active}`
      : startState === 'busy' ? 'Saving…'
        : startState === 'error' ? 'Failed · retry'
          : `Start ${pick._realm === 'manga' ? 'reading' : 'watching'}`
    : ''

  // The result first (on phones the filters follow it), the filters beside
  // it on wider screens
  const stage = pick ? (
    <div className="yf-pick-res" key={pick._id}>
      <span className="yf-pick-cover">{pick.coverImage ? <img src={pick.coverImage} alt="" /> : <span className="yf-pick-cover-none" aria-hidden="true">{pickRealm.rune}</span>}</span>
      <div className="yf-pick-info">
        <span className="yf-pick-realm" style={{ '--rc': pickRealm.accent }}>
          <span aria-hidden="true">{pickRealm.rune}</span>{pickRealm.name}{(pick.type || pick.format) ? ` · ${pick.type || pick.format}` : ''}
        </span>
        <h3>{pick.title}</h3>
        {meta.length > 0 && <span className="yf-pick-meta">{meta.join(' · ')}</span>}
        {pick.customTags?.length > 0 && <span className="yf-tagline">{pick.customTags.slice(0, 4).map(t => <span key={t}>#{t}</span>)}</span>}
      </div>
      <div className="yf-pick-acts">
        {href && <Link className="yf-btn is-primary" to={href} onClick={onClose}>{I.arrow}<span>Open</span></Link>}
        {pick.status !== pickRealm.active && (
          <button type="button" className="yf-btn" disabled={startState === 'busy' || startState === 'ok'} onClick={start}>
            {startState === 'ok' ? I.check : I.play}<span>{startLabel}</span>
          </button>
        )}
        <button type="button" className="yf-btn" onClick={draw} disabled={pool.length < 2}>{I.dice}<span>Pick again</span></button>
      </div>
    </div>
  ) : (
    <div className="yf-pick-none">
      <span className="yf-rune" aria-hidden="true">{I.dice}</span>
      <p>{base.length ? 'Nothing matches these filters.' : 'Nothing here yet. Add titles to your plans first.'}</p>
      {filtered && <button type="button" className="yf-btn is-small" onClick={clear}>Clear filters</button>}
    </div>
  )

  const filters = (
    <div className="yf-pick-filters" role="group" aria-labelledby={`${id}-f`}>
      <div className="yf-pick-fh">
        <span className="yf-label" id={`${id}-f`}>{I.filter}Filters</span>
        {filtered && <button type="button" className="yf-pick-clear" onClick={clear}>Clear filters</button>}
      </div>
      <div className="yf-field">
        <span className="yf-label">Realms</span>
        <div className="yf-chips">
          {REALMS.map(r => (
            <button key={r} type="button" className="yf-chip" aria-pressed={realms.includes(r)} onClick={() => toggleRealm(r)}>
              <span>{REALM_META[r].name}</span><b>{REALM_META[r].sub}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="yf-field">
        <span className="yf-label" id={`${id}-src`}>From</span>
        <div className="yf-seg" role="radiogroup" aria-labelledby={`${id}-src`}>
          {SOURCES.map(s => <button key={s.id} type="button" role="radio" aria-checked={source === s.id} onClick={() => setSource(s.id)}>{s.label}</button>)}
        </div>
      </div>
      <div className="yf-field">
        <span className="yf-label" id={`${id}-len`}>Length</span>
        <div className="yf-seg" role="radiogroup" aria-labelledby={`${id}-len`}>
          {LENGTHS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={length === v} onClick={() => setLength(v)}>{l}</button>)}
        </div>
      </div>
      {moodChoices.length > 0 && (
        <div className="yf-field">
          <span className="yf-label">Mood <i>your tags</i></span>
          <div className="yf-chips">
            {moodChoices.map(t => <button key={t} type="button" className="yf-chip" aria-pressed={moods.includes(t)} onClick={() => toggleMood(t)}>#{t}</button>)}
          </div>
        </div>
      )}
      {genreChoices.length > 0 && (
        <div className="yf-field">
          <label htmlFor={`${id}-g`}>Genre</label>
          <select id={`${id}-g`} className="yf-select" value={genre} onChange={e => setGenre(e.target.value)}>
            <option value="">Any genre</option>
            {genreChoices.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
      )}
      <p className="yf-pick-pool" role="status"><b>{pool.length}</b> {pool.length === 1 ? 'title' : 'titles'} to choose from</p>
    </div>
  )

  return createPortal(
    <div className="yf yf-overlay yf-pick-overlay" style={themeVars({ ...WORLD_THEME, primary: accent, primarySoft: `color-mix(in srgb, ${accent} 14%, transparent)` })} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="yf-dialog yf-pick" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} ref={ref}>
        <div className="yf-dialog-h">
          <span className="yf-rune" aria-hidden="true">{I.dice}</span>
          <div>
            <h2 id={`${id}-t`}>Pick something for me</h2>
            <p>Let the Norns choose. Narrow it down by mood, length or genre.</p>
          </div>
          <button type="button" className="yf-icon-btn" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>

        {!user && <p className="yf-empty">Sign in to pick from your lists.</p>}
        {error && <p className="yf-error" role="alert">{error}</p>}
        {user && !lists && !error && <p className="yf-note yf-pick-loading" role="status">Gathering your lists…</p>}

        {user && lists && (
          <div className="yf-pick-body">
            <section className="yf-pick-stage" aria-label="Your pick" aria-live="polite">{stage}</section>
            {filters}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
