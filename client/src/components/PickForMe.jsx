// "Pick something for me": a random title from one realm's list (the realm
// it was opened from; every realm when opened from elsewhere), narrowed by a
// status or smart list, length, mood (your tags) and genre. Opened with
// openPickForMe({ realm }).
import { useEffect, useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { themeVars, WORLD_THEME, REALM_META, entryHref } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { useSmartLists, describeRules } from '../utils/smartLists'
import { collectTags } from '../utils/tags'
import PopSelect from './PopSelect'
import {
  PICK_REALMS, STATUS_KEYS, LENGTHS, LENGTH_LABEL, DEFAULT_SOURCE,
  statusLabel, statusValue, smartValue, inSource, sourcePool, narrowPool,
  lengthHint, lengthText, topGenres, drawFrom, readShown, rememberShown,
} from './pickForMeModel'
import { I } from './FeatureIcons'
import './Features.css'

const parseLists = key => JSON.parse(key)
const newRoll = () => ({ r: Math.random(), shown: readShown() })

export default function PickForMe() {
  const [preset, setPreset] = useState(undefined) // undefined: closed
  useEffect(() => {
    const onPick = e => setPreset(REALM_META[e.detail?.realm] ? e.detail.realm : null)
    window.addEventListener('ygg:pick', onPick)
    return () => window.removeEventListener('ygg:pick', onPick)
  }, [])
  // Keyed by realm, so opening it for another realm starts fresh
  return preset !== undefined ? <Picker key={preset || 'all'} realm={preset} onClose={() => setPreset(undefined)} /> : null
}

function Picker({ realm, onClose }) {
  const id = useId()
  const { user } = useAuth()
  const ref = useFeatureDialog(true, onClose)
  const [lists, setLists] = useState(null)
  const [error, setError] = useState('')
  const [source, setSource] = useState(DEFAULT_SOURCE)
  const [length, setLength] = useState('any')
  const [moods, setMoods] = useState([])
  const [genre, setGenre] = useState('')
  // The pick is derived from the pool and a stored roll (a number, and what
  // had been shown when it was rolled), so it only
  // changes when you ask (filters, Pick again), never on its own.
  const [roll, setRoll] = useState(newRoll)

  // Smart lists of the realm (all of them when picking across realms)
  const slAnime = useSmartLists('anime', !!user)
  const slManga = useSmartLists('manga', !!user)
  const slDrama = useSmartLists('drama', !!user)
  const realms = realm ? [realm] : PICK_REALMS
  const inRealm = l => !realm || l.realm === realm
  // A string key, so the lists only count as changed when their content does
  const smartKey = JSON.stringify([...slAnime.lists, ...slManga.lists, ...slDrama.lists].filter(inRealm))
  const smartLists = useMemo(() => parseLists(smartKey), [smartKey])
  const smartReady = (!realm || realm === 'anime' ? slAnime.ready : true)
    && (!realm || realm === 'manga' ? slManga.ready : true)
    && (!realm || realm === 'drama' ? slDrama.ready : true)
  // All three hooks share one load, so one failure covers them all
  const smartFailed = slAnime.failed || slManga.failed || slDrama.failed

  useEffect(() => {
    if (!user) return undefined
    let live = true
    Promise.all(realms.map(r => axios.get(`/api/media/${r}`).then(res => (Array.isArray(res.data) ? res.data : []).map(e => ({ ...e, _realm: r })))))
      .then(parts => { if (live) setLists(parts.flat()) })
      .catch(() => { if (live) setError('Couldn’t load your list. Please try again.') })
    return () => { live = false }
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  // A smart list deleted elsewhere falls back to All
  const chosenSmart = source.startsWith('smart:') ? smartLists.find(l => smartValue(l.id) === source) : null
  const effSource = source.startsWith('smart:') && !chosenSmart && (smartReady || smartFailed) ? DEFAULT_SOURCE : source

  const base = useMemo(() => sourcePool(lists, { source: effSource, smartLists }), [lists, effSource, smartLists])
  const moodChoices = useMemo(() => [...new Set([...moods, ...collectTags(base).slice(0, 24)])], [base, moods])
  const genreChoices = useMemo(() => {
    const top = topGenres(base, 30)
    return genre && !top.includes(genre) ? [genre, ...top] : top
  }, [base, genre])
  const pool = useMemo(() => narrowPool(base, { length, moods, genre }), [base, length, moods, genre])

  const pick = useMemo(() => drawFrom(pool, roll.shown, roll.r), [pool, roll])
  const pickId = pick?._id ?? null
  useEffect(() => { if (pickId) rememberShown(pickId) }, [pickId])
  const loaded = lists !== null
  const draw = () => setRoll(newRoll())
  const withDraw = set => v => { set(v); draw() }

  const clear = () => { setSource(DEFAULT_SOURCE); setLength('any'); setMoods([]); setGenre(''); draw() }
  const filtered = effSource !== DEFAULT_SOURCE || length !== 'any' || moods.length > 0 || genre !== ''

  // ── Dropdown contents ───────────────────────────────────────────────────
  const counts = useMemo(() => {
    const c = {}
    for (const k of STATUS_KEYS) c[statusValue(k)] = (lists || []).filter(e => inSource(e, statusValue(k))).length
    for (const l of smartLists) c[smartValue(l.id)] = (lists || []).filter(e => inSource(e, smartValue(l.id), smartLists)).length
    return c
  }, [lists, smartLists])
  const unitOf = r => REALM_META[r]?.short || 'eps'
  const sourceGroups = [
    {
      id: 'status',
      label: 'Status',
      options: STATUS_KEYS.map(k => ({ value: statusValue(k), label: statusLabel(k, realm), count: lists ? counts[statusValue(k)] : null })),
    },
    {
      id: 'smart',
      label: 'Smart lists',
      empty: smartFailed ? 'Couldn’t load your smart lists.' : !smartReady ? 'Loading…' : 'None yet. Make one in My List.',
      options: smartLists.map(l => ({
        value: smartValue(l.id),
        label: l.name,
        hint: realm ? describeRules(l.rules, unitOf(l.realm)) : `${REALM_META[l.realm]?.name || ''} · ${describeRules(l.rules, unitOf(l.realm))}`,
        count: lists ? counts[smartValue(l.id)] : null,
      })),
    },
  ]
  const sourceDisplay = chosenSmart ? chosenSmart.name : statusLabel(effSource.replace(/^status:/, ''), realm)
  const lengthGroups = [{ id: 'len', options: LENGTHS.map(v => ({ value: v, label: LENGTH_LABEL[v], hint: lengthHint(v, realm) })) }]
  const moodGroups = [{ id: 'mood', options: [{ value: '', label: 'Any mood' }, ...moodChoices.map(t => ({ value: t, label: `#${t}` }))] }]
  const moodDisplay = moods.length === 0 ? 'Any mood' : moods.length === 1 ? `#${moods[0]}` : `#${moods[0]} +${moods.length - 1}`
  const genreGroups = [{ id: 'genre', options: [{ value: '', label: 'Any genre' }, ...genreChoices.map(g => ({ value: g, label: g }))] }]

  // ── The pick ────────────────────────────────────────────────────────────
  const pickRealm = pick ? REALM_META[pick._realm] : null
  const accent = realm ? REALM_META[realm].accent : WORLD_THEME.primary
  const href = pick ? entryHref(pick._realm, pick) : null
  const kind = pick ? (pick.type || pick.format) : ''
  const meta = pick ? [realm ? kind : '', lengthText(pick, pick._realm), pick.year, (pick.genres || []).slice(0, 3).join(', ')].filter(Boolean) : []
  const ready = !!user && loaded && !error

  return createPortal(
    <div className="yf yf-overlay" style={themeVars({ ...WORLD_THEME, primary: accent, primarySoft: `color-mix(in srgb, ${accent} 14%, transparent)` })} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="yf-dialog yf-pick" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} ref={ref}>
        <div className="yf-dialog-h">
          <span className="yf-rune" aria-hidden="true">{I.dice}</span>
          <div>
            <h2 id={`${id}-t`}>Pick something for me</h2>
            <p>{realm ? `From your ${REALM_META[realm].name} list` : 'From all three realms'}</p>
          </div>
          {ready && (
            <span className="yf-pick-count" role="status" aria-live="polite" aria-atomic="true">
              <b>{pool.length}</b> {pool.length === 1 ? 'title' : 'titles'}
            </span>
          )}
          <button type="button" className="yf-icon-btn" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>

        {ready && (
          <div className="yf-pick-filters" role="group" aria-label="Filters">
            <PopSelect label="From" groups={sourceGroups} value={effSource} onChange={withDraw(setSource)} display={sourceDisplay} className="is-source" />
            <PopSelect label="Length" groups={lengthGroups} value={length} onChange={withDraw(setLength)} display={LENGTH_LABEL[length]} />
            {moodChoices.length > 0 && <PopSelect label="Mood" groups={moodGroups} value={moods} onChange={withDraw(setMoods)} multiple display={moodDisplay} />}
            {genreChoices.length > 0 && <PopSelect label="Genre" groups={genreGroups} value={genre} onChange={withDraw(setGenre)} display={genre || 'Any genre'} />}
          </div>
        )}

        <div className="yf-dialog-b">
          {!user && <p className="yf-empty">Sign in to pick from your list.</p>}
          {error && <p className="yf-error" role="alert">{error}</p>}
          {user && !loaded && !error && <p className="yf-note" role="status">Gathering your list…</p>}
          {ready && (
            <section className="yf-pick-stage" aria-label="Your pick" aria-live="polite">
              {pick ? (
                <div className="yf-pick-res" key={pick._id}>
                  <span className="yf-pick-cover">{pick.coverImage ? <img src={pick.coverImage} alt="" /> : <span className="yf-pick-cover-none" aria-hidden="true">{pickRealm.rune}</span>}</span>
                  <div className="yf-pick-info">
                    {!realm && (
                      <span className="yf-pick-realm" style={{ '--rc': pickRealm.accent }}>
                        <span aria-hidden="true">{pickRealm.rune}</span>{pickRealm.name}{kind ? ` · ${kind}` : ''}
                      </span>
                    )}
                    <h3>{pick.title}</h3>
                    {meta.length > 0 && <span className="yf-pick-meta">{meta.join(' · ')}</span>}
                    {pick.status && <span className="yf-pick-status">{pick.status}</span>}
                    {pick.customTags?.length > 0 && <span className="yf-tagline">{pick.customTags.slice(0, 4).map(t => <span key={t}>#{t}</span>)}</span>}
                  </div>
                </div>
              ) : (
                <div className="yf-pick-none">
                  <span className="yf-rune" aria-hidden="true">{I.dice}</span>
                  <p>{lists.length ? 'Nothing matches these filters.' : 'Nothing here yet. Add titles to your list first.'}</p>
                  {filtered && <button type="button" className="yf-btn is-small" onClick={clear}>Clear filters</button>}
                </div>
              )}
            </section>
          )}
        </div>

        {ready && (
          <div className="yf-dialog-f">
            <button type="button" className="yf-btn" onClick={draw} disabled={pool.length < 2}>{I.dice}<span>Pick again</span></button>
            {href && <Link className="yf-btn is-primary" to={href} onClick={onClose}>{I.arrow}<span>Open</span></Link>}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
