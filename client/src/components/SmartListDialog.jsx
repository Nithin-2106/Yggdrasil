// Builds or changes a smart list of My List (a saved filter), the same in every
// realm; pass the realm's palette as `theme`.
import { useId, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { EMPTY_RULES, matchesRules, describeRules, newSmartListId, useSmartLists } from '../utils/smartLists'
import { collectTags } from '../utils/tags'
import { themeVars } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { I } from './FeatureIcons'
import './Features.css'
import { radioKeys } from '../utils/radioKeys'

const ADDED_CHOICES = [[null, 'Any time'], [7, 'Last week'], [30, 'Last month'], [90, 'Last 3 months'], [365, 'Last year']]

function NumberInput({ value, onChange, min, max, step = 1, label, placeholder, disabled }) {
  return (
    <input
      className="yf-input"
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      value={value ?? ''}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={label}
      onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  )
}

function SmartListEditor({ realm, theme, entries, statuses, formats, unit, initial, onSave, onDelete, onClose }) {
  const id = useId()
  const [name, setName] = useState(initial?.name || '')
  const [rules, setRules] = useState({ ...EMPTY_RULES, ...(initial?.rules || {}) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [armed, setArmed] = useState(false)
  const ref = useFeatureDialog(true, onClose)

  const set = patch => setRules(r => ({ ...r, ...patch }))
  // The server keeps at most 15 tags or genres per list.
  const toggleIn = (key, v) => set({ [key]: rules[key].includes(v) ? rules[key].filter(x => x !== v) : rules[key].length >= 15 ? rules[key] : [...rules[key], v] })

  // What the list was saved with stays on offer, however rare
  const [chosen] = useState(rules)
  const genres = useMemo(() => {
    const m = new Map()
    for (const e of entries || []) for (const g of e.genres || []) m.set(g, (m.get(g) || 0) + 1)
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([g]) => g)
    return [...new Set([...top, ...chosen.genres])]
  }, [entries, chosen])
  const tags = useMemo(() => [...new Set([...collectTags(entries).slice(0, 30), ...chosen.tags])], [entries, chosen])
  const matches = useMemo(() => (entries || []).filter(e => matchesRules(e, rules)), [entries, rules])

  const save = async () => {
    if (busy) return // Enter pressed twice
    const clean = name.trim()
    if (!clean) { setError('Give the list a name.'); return }
    if (rules.minRating != null && rules.maxRating != null && rules.minRating > rules.maxRating) { setError('The lowest rating is above the highest.'); return }
    if (rules.minLength != null && rules.maxLength != null && rules.minLength > rules.maxLength) { setError('The shortest length is above the longest.'); return }
    if (rules.yearFrom != null && rules.yearTo != null && rules.yearFrom > rules.yearTo) { setError('The first year is after the last.'); return }
    setBusy(true); setError('')
    try {
      await onSave({ id: initial?.id || newSmartListId(), realm, name: clean.slice(0, 40), rules, sort: initial?.sort || '' })
    } catch (err) {
      setError(err.message || 'Couldn’t save the smart list.')
      setBusy(false)
    }
  }
  const del = async () => {
    if (!armed) { setArmed(true); return }
    setBusy(true)
    try { await onDelete() } catch (err) { setError(err.message); setBusy(false) }
  }

  return createPortal(
    <div className="yf yf-overlay" style={themeVars(theme)} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="yf-dialog" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} ref={ref}>
        <div className="yf-dialog-h">
          <span className="yf-rune" aria-hidden="true">ᛚ</span>
          <div>
            <h2 id={`${id}-t`}>{initial ? 'Edit smart list' : 'New smart list'}</h2>
            <p>A saved filter that keeps itself up to date as your list changes.</p>
          </div>
          <button type="button" className="yf-icon-btn" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>

        <div className="yf-dialog-b">
          <div className="yf-field">
            <label htmlFor={`${id}-n`}>Name</label>
            <input id={`${id}-n`} data-autofocus className="yf-input" value={name} maxLength={40} placeholder="e.g. Short and great" onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save() }} />
          </div>

          <div className="yf-field">
            <span className="yf-label">Status</span>
            <div className="yf-chips">
              {statuses.map(s => <button key={s} type="button" className="yf-chip" aria-pressed={rules.statuses.includes(s)} onClick={() => toggleIn('statuses', s)}>{s}</button>)}
            </div>
          </div>

          {formats?.length > 0 && (
            <div className="yf-field">
              <span className="yf-label">Format or type</span>
              <div className="yf-chips">
                {formats.map(f => <button key={f} type="button" className="yf-chip" aria-pressed={rules.formats.includes(f)} onClick={() => toggleIn('formats', f)}>{f}</button>)}
              </div>
            </div>
          )}

          <div className="yf-grid2">
            <div className="yf-field">
              <span className="yf-label">Your rating</span>
              <div className="yf-pair">
                <NumberInput label="Lowest rating" min={0} max={10} step={0.5} value={rules.unrated ? null : rules.minRating} onChange={v => set({ minRating: v })} placeholder="Min" disabled={rules.unrated} />
                <span>to</span>
                <NumberInput label="Highest rating" min={0} max={10} step={0.5} value={rules.unrated ? null : rules.maxRating} onChange={v => set({ maxRating: v })} placeholder="Max" disabled={rules.unrated} />
              </div>
              <label className="yf-switch"><span>Only unrated titles</span><input type="checkbox" checked={rules.unrated} onChange={e => set(e.target.checked ? { unrated: true, minRating: null, maxRating: null } : { unrated: false })} /></label>
            </div>
            <div className="yf-field">
              <span className="yf-label">Length ({unit})</span>
              <div className="yf-pair">
                <NumberInput label={`Shortest, in ${unit}`} min={0} value={rules.minLength} onChange={v => set({ minLength: v })} placeholder="Min" />
                <span>to</span>
                <NumberInput label={`Longest, in ${unit}`} min={0} value={rules.maxLength} onChange={v => set({ maxLength: v })} placeholder="Max" />
              </div>
              <label className="yf-switch"><span>Only unfinished</span><input type="checkbox" checked={rules.unfinished} onChange={e => set({ unfinished: e.target.checked })} /></label>
            </div>
            <div className="yf-field">
              <span className="yf-label">Release year</span>
              <div className="yf-pair">
                <NumberInput label="From year" min={1900} max={2100} value={rules.yearFrom} onChange={v => set({ yearFrom: v })} placeholder="From" />
                <span>to</span>
                <NumberInput label="To year" min={1900} max={2100} value={rules.yearTo} onChange={v => set({ yearTo: v })} placeholder="To" />
              </div>
            </div>
            <div className="yf-field">
              <label htmlFor={`${id}-a`}>Added</label>
              <select id={`${id}-a`} className="yf-select" value={rules.addedWithinDays ?? ''} onChange={e => set({ addedWithinDays: e.target.value === '' ? null : Number(e.target.value) })}>
                {ADDED_CHOICES.map(([v, l]) => <option key={l} value={v ?? ''}>{l}</option>)}
              </select>
            </div>
          </div>

          {tags.length > 0 && (
            <div className="yf-field">
              <span className="yf-label">Tags & moods</span>
              <div className="yf-chips">
                {tags.map(t => <button key={t} type="button" className="yf-chip" aria-pressed={rules.tags.includes(t)} onClick={() => toggleIn('tags', t)}>#{t}</button>)}
              </div>
              {rules.tags.length > 1 && (
                <div className="yf-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Match tags">
                  <button type="button" role="radio" aria-checked={rules.tagMode === 'any'} onClick={() => set({ tagMode: 'any' })}>Any of these</button>
                  <button type="button" role="radio" aria-checked={rules.tagMode === 'all'} onClick={() => set({ tagMode: 'all' })}>All of these</button>
                </div>
              )}
            </div>
          )}

          {genres.length > 0 && (
            <div className="yf-field">
              <span className="yf-label">Genres (all must match)</span>
              <div className="yf-chips">
                {genres.map(g => <button key={g} type="button" className="yf-chip" aria-pressed={rules.genres.includes(g)} onClick={() => toggleIn('genres', g)}>{g}</button>)}
              </div>
            </div>
          )}

          <div className="yf-preview" role="status">
            <span><b>{matches.length}</b> {matches.length === 1 ? 'title matches' : 'titles match'} right now · {describeRules(rules, unit)}</span>
            {matches.length > 0 && (
              <ul>{matches.slice(0, 4).map(e => <li key={e._id}>{e.title}</li>)}{matches.length > 4 && <li>and {matches.length - 4} more</li>}</ul>
            )}
          </div>

          {error && <p className="yf-error" role="alert">{error}</p>}
        </div>

        <div className="yf-dialog-f">
          {onDelete && <button type="button" className="yf-btn is-danger" disabled={busy} onClick={del}>{I.trash}<span>{armed ? 'Tap again to delete' : 'Delete'}</span></button>}
          <span className="yf-spacer" />
          <button type="button" className="yf-btn" onClick={() => setRules({ ...EMPTY_RULES })} disabled={busy}>Reset rules</button>
          <button type="button" className="yf-btn is-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/**
 * realm: a REALM_META key; entries: its list
 * statuses / formats: the choices that realm uses (formats may include types
 *   such as Manhwa or Kdrama: either field matches)
 * unit: 'eps' or 'ch' for lengths
 * editing: the list to change, or 'new'
 * activeId / onSelect(id | null): which smart list is showing
 */
export default function SmartListDialog({ editing, activeId, onSelect, onClose, ...rest }) {
  const { upsert, remove } = useSmartLists(rest.realm)
  const list = editing === 'new' ? null : editing
  return (
    <SmartListEditor
      {...rest} initial={list} onClose={onClose}
      onSave={async saved => { await upsert(saved); onSelect(saved.id); onClose() }}
      onDelete={list && (async () => { await remove(list.id); if (activeId === list.id) onSelect(null); onClose() })}
    />
  )
}
