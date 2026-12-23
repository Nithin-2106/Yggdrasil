// Compare up to three titles of one realm side by side. Each realm mounts it
// at `?page=Compare&ids=…` and passes its palette, a search function for
// picking titles, and the signed-in user's list (for "In your list").
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { COMPARE_MAX, compareRows, fetchCompare, parseCompareIds, compareToken, writeCompareSet } from '../utils/compare'
import { isTmdbRealm } from '../utils/tmdbRules'
import { REALM_META, infoHref, themeVars } from './featureTheme'
import './Features.css'
import './ComparePage.css'

const LOWER_IS_BETTER = new Set(['rank'])

/**
 * realm: a REALM_META key
 * theme: the realm's palette `C`
 * search(query, signal): resolves [{ id, kind?, title, cover, year, format }]
 * entries: the user's list for this realm, or null when signed out
 */
export default function ComparePage({ realm, theme, search, entries = null }) {
  const meta = REALM_META[realm]
  const [params, setParams] = useSearchParams()
  const items = useMemo(() => parseCompareIds(realm, params.get('ids')), [realm, params])
  const tokens = items.map(i => compareToken(realm, i.id, i.kind)).join(',')
  const [rows, setRows] = useState(null) // fetched titles, same order as items
  const [loading, setLoading] = useState(false)

  useEffect(() => { writeCompareSet(realm, items) }, [realm, tokens]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true
    if (!items.length) { setRows([]); setLoading(false); return undefined }
    setLoading(true)
    fetchCompare(realm, items)
      .then(r => { if (live) setRows(r) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [realm, tokens]) // eslint-disable-line react-hooks/exhaustive-deps

  // The list each change starts from: the one last written, so quick
  // clicks before the address catches up build on each other. Titles are
  // matched by id and kind, never by position (the fetched columns can lag
  // behind the address).
  const latest = useRef(items)
  useEffect(() => { latest.current = items }, [items])
  const tokenOf = it => compareToken(realm, it.id, it.kind)
  const setItems = next => {
    latest.current = next
    const p = new URLSearchParams(params)
    const ids = next.map(tokenOf).join(',')
    if (ids) p.set('ids', ids); else p.delete('ids')
    setParams(p, { replace: true })
  }
  const remove = t => setItems(latest.current.filter(o => tokenOf(o) !== tokenOf(t)))
  const add = it => {
    const cur = latest.current
    if (cur.some(o => tokenOf(o) === tokenOf(it))) return
    setItems([...cur, { id: String(it.id), kind: it.kind || 'tv' }].slice(0, COMPARE_MAX))
  }
  const move = (t, dir) => {
    const next = [...latest.current]
    const i = next.findIndex(o => tokenOf(o) === tokenOf(t))
    const j = i + dir
    if (i < 0 || j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setItems(next)
  }

  const shown = (rows || []).filter(Boolean)
  const layout = rowsFor(realm, shown)
  const mine = it => {
    if (!entries) return null
    const e = entries.find(x => String(x[meta.idKey]) === String(it.id) && (!isTmdbRealm(realm) || (x.tmdbKind || 'tv') === it.kind))
    return e || false
  }

  return (
    <section className="yf ycmp" style={themeVars(theme)} aria-labelledby="ycmp-h">
      <header className="ycmp-head">
        <h2 id="ycmp-h" className="ycmp-h">Compare</h2>
        <p className="ycmp-sub">Up to three {meta.sub.toLowerCase()} side by side. Add titles here, or with “Compare” on any title’s page.</p>
      </header>

      <div className="ycmp-scroll">
        <div className="ycmp-grid" style={{ '--ycmp-cols': Math.max(1, Math.min(COMPARE_MAX, shown.length + (shown.length < COMPARE_MAX ? 1 : 0))) }}>
          <div className="ycmp-corner" aria-hidden="true" />
          {shown.map((t, i) => (
            <div key={`${t.kind}:${t.id}`} className="ycmp-col-head">
              {t.error ? (
                <div className="ycmp-missing">Couldn’t load this title.</div>
              ) : (
                <Link to={infoHref(realm, t.id, t.kind)} className="ycmp-title-link">
                  {t.cover ? <img src={t.cover} alt="" className="ycmp-cover" loading="lazy" /> : <div className="ycmp-cover is-blank" />}
                  <span className="ycmp-title">{t.title}</span>
                </Link>
              )}
              <div className="ycmp-col-tools">
                <button type="button" className="ycmp-iconbtn" onClick={() => move(t, -1)} disabled={i === 0} aria-label={`Move ${t.title || 'title'} left`}>‹</button>
                <button type="button" className="ycmp-iconbtn" onClick={() => remove(t)} aria-label={`Remove ${t.title || 'title'} from the comparison`}>×</button>
                <button type="button" className="ycmp-iconbtn" onClick={() => move(t, 1)} disabled={i === shown.length - 1} aria-label={`Move ${t.title || 'title'} right`}>›</button>
              </div>
            </div>
          ))}
          {shown.length < COMPARE_MAX && (
            <div className="ycmp-col-head">
              <AddTitle realm={realm} search={search} onAdd={add} taken={items} autoFocus={!items.length} />
            </div>
          )}

          {loading && !shown.length && <div className="ycmp-loading">Gathering the lore…</div>}

          {shown.length > 0 && (
            <>
              {entries && (
                <Row label="In your list" cells={shown.map(t => {
                  const e = mine(t)
                  if (e === null || t.error) return ''
                  if (!e) return 'Not added'
                  return [e.status, e.rating ? `rated ${e.rating}` : ''].filter(Boolean).join(' · ')
                })} padTo={layout.cols} />
              )}
              {layout.rows.map(r => <Row key={r.key} label={r.label} cells={r.cells} best={r.best} padTo={layout.cols} />)}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function rowsFor(realm, titles) {
  const cols = Math.min(COMPARE_MAX, titles.length + (titles.length < COMPARE_MAX ? 1 : 0))
  const rows = []
  for (const [key, label, numKey] of compareRows(realm)) {
    const cells = titles.map(t => (t.error ? '' : t.facts?.[key] || ''))
    if (cells.every(c => !c)) continue
    let best = null
    if (numKey && titles.length > 1) {
      const nums = titles.map(t => (t.error ? null : t.nums?.[numKey] ?? null))
      const valid = nums.filter(n => n != null)
      if (valid.length > 1) {
        const target = LOWER_IS_BETTER.has(numKey) ? Math.min(...valid) : Math.max(...valid)
        if (valid.some(n => n !== target)) best = nums.map(n => n === target)
      }
    }
    rows.push({ key, label, cells, best })
  }
  return { cols, rows }
}

function Row({ label, cells, best, padTo }) {
  const pad = Math.max(0, padTo - cells.length)
  return (
    <>
      <div className="ycmp-label">{label}</div>
      {cells.map((c, i) => (
        <div key={i} className={`ycmp-cell${best?.[i] ? ' is-best' : ''}`}>
          <span className="ycmp-cell-val">{c || '—'}{best?.[i] && <span className="ycmp-best" aria-label="best of these">★</span>}</span>
        </div>
      ))}
      {Array.from({ length: pad }, (_, i) => <div key={`p${i}`} className="ycmp-cell" aria-hidden="true" />)}
    </>
  )
}

function AddTitle({ realm, search, onAdd, taken, autoFocus }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const ctrl = useRef(null)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) { ctrl.current?.abort(); setRes([]); setErr(''); setBusy(false); return undefined }
    const t = setTimeout(async () => {
      ctrl.current?.abort()
      const c = new AbortController()
      ctrl.current = c
      setBusy(true); setErr('')
      try {
        const r = await search(term, c.signal)
        if (!c.signal.aborted) setRes((r || []).slice(0, 8))
      } catch {
        if (!c.signal.aborted) setErr('Search didn’t answer. Try again.')
      } finally {
        if (!c.signal.aborted) setBusy(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q, search])
  useEffect(() => () => ctrl.current?.abort(), [])

  const isTaken = it => taken.some(o => String(o.id) === String(it.id) && o.kind === (it.kind || 'tv'))
  return (
    <div className="ycmp-add">
      <label className="ycmp-add-label" htmlFor={`ycmp-q-${realm}`}>Add a title</label>
      <input
        id={`ycmp-q-${realm}`}
        className="yf-input"
        type="search"
        placeholder="Search…"
        value={q}
        onChange={e => setQ(e.target.value)}
        autoFocus={autoFocus}
        autoComplete="off"
      />
      {busy && <div className="ycmp-add-note">Searching…</div>}
      {err && <div className="ycmp-add-note is-err">{err}</div>}
      {!busy && !err && q.trim().length >= 2 && !res.length && <div className="ycmp-add-note">No matches.</div>}
      {res.length > 0 && (
        <ul className="ycmp-add-list">
          {res.map(it => (
            <li key={`${it.kind || 'tv'}:${it.id}`}>
              <button type="button" disabled={isTaken(it)} onClick={() => { onAdd(it); setQ(''); setRes([]) }}>
                {it.cover ? <img src={it.cover} alt="" loading="lazy" /> : <span className="ycmp-add-blank" />}
                <span className="ycmp-add-text">
                  <span className="ycmp-add-title">{it.title}</span>
                  <span className="ycmp-add-meta">{[it.format, it.year].filter(Boolean).join(' · ')}{isTaken(it) ? ' · added' : ''}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
