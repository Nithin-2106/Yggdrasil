// The gap check, opened from My List: sequels you haven't added, earlier
// parts you skipped, and totals that changed since you saved them.
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { findGaps } from '../utils/gaps'
import { isTmdbRealm } from '../utils/tmdbRules'
import { themeVars } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { I } from './FeatureIcons'
import './Features.css'

// The last check per realm, with what you already acted on, so reopening the
// dialog is instant and doesn't offer the same "Add" twice.
const lastResult = new Map()
const lastDone = new Map()
if (typeof window !== 'undefined') window.addEventListener('ygg:account-changed', () => { lastResult.clear(); lastDone.clear() })

// A title can be both next up and skipped: adding it marks both rows
const addKey = node => `a${node.kind || ''}${node.id}`

/**
 * realm: key for remembering results; entries: the realm's list
 * run({ onProgress, signal }): optional custom checker (the TMDB realms); default is
 *   the AniList check over `entries`
 * nodeHref(node) / entryHref(entry): Info links
 * onAdd(node): adds a title to Plan to Watch/Read (resolve on success)
 * onFixTotal(entry, newTotal): saves the new total (resolve on success)
 * unit: 'episodes' or 'chapters'; plan: 'Plan to Watch' or 'Plan to Read'
 */
export default function GapsDialog({ realm, theme, entries, run, nodeHref, entryHref, onAdd, onFixTotal, unit = 'episodes', plan = 'Plan to Watch', onClose }) {
  const id = useId()
  const ref = useFeatureDialog(true, onClose)
  const [res, setRes] = useState(() => lastResult.get(realm) || null)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [done, setDoneState] = useState(() => lastDone.get(realm) || {}) // key -> 'busy' | 'ok' | 'error'
  // Remembered first: a save can finish after the dialog closed
  const setDone = fn => { const next = fn(lastDone.get(realm) || {}); lastDone.set(realm, next); setDoneState(next) }
  const ctrl = useRef(null)

  const start = async () => {
    ctrl.current?.abort()
    const c = new AbortController()
    ctrl.current = c
    setError(''); setRes(null); setDone(() => ({})); setProgress({ done: 0, total: 0 })
    try {
      const onProgress = (d, t) => setProgress({ done: d, total: t })
      const r = run ? await run({ onProgress, signal: c.signal }) : await findGaps(entries, { onProgress, signal: c.signal })
      if (c.signal.aborted) return
      lastResult.set(realm, r)
      setRes(r)
    } catch {
      if (!c.signal.aborted) setError('The check couldn’t finish. Please try again in a minute.')
    } finally {
      if (!c.signal.aborted) setProgress(null)
    }
  }
  useEffect(() => () => ctrl.current?.abort(), [])

  const act = async (key, fn) => {
    setDone(d => ({ ...d, [key]: 'busy' }))
    try { await fn(); setDone(d => ({ ...d, [key]: 'ok' })) }
    catch { setDone(d => ({ ...d, [key]: 'error' })) }
  }

  const total = res ? res.nextUp.length + res.skipped.length + res.totals.length : 0
  return createPortal(
    <div className="yf yf-overlay" style={themeVars(theme)} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="yf-dialog is-wide" role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} ref={ref}>
        <div className="yf-dialog-h">
          <span className="yf-rune" aria-hidden="true">{I.gap}</span>
          <div>
            <h2 id={`${id}-t`}>Gaps in your list</h2>
            <p>Sequels you haven’t added, earlier parts you skipped, and {String(unit).replace(/s$/, '')} counts that changed since you saved them.</p>
          </div>
          <button type="button" className="yf-icon-btn" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>

        <div className="yf-dialog-b">
          {!res && !progress && (
            <div className="yf-preview">
              <span>Checks each title in your list against {isTmdbRealm(realm) ? 'TMDB' : 'AniList'}. Large lists take a minute.</span>
              <div><button type="button" className="yf-btn is-primary" data-autofocus onClick={start}>{I.search}<span>Run the check</span></button></div>
            </div>
          )}
          {progress && (
            <div className="yf-progress" role="status">
              <div className="yf-progress-bar" aria-hidden="true"><span style={{ width: progress.total ? `${Math.round((progress.done / progress.total) * 100)}%` : '4%' }} /></div>
              <span className="yf-progress-t">Checking {progress.total ? <><b>{progress.done}</b> of {progress.total}</> : 'your list'}…</span>
            </div>
          )}
          {error && <p className="yf-error" role="alert">{error}</p>}

          {res && (
            <>
              <p className="yf-note" role="status">
                {total === 0 ? res.failed > 0 ? 'No gaps found in the rest.' : 'No gaps found. Your list is in order.' : `${total} ${total === 1 ? 'thing' : 'things'} to look at.`}
                {res.failed > 0 && ` ${res.failed} ${res.failed === 1 ? 'title' : 'titles'} couldn’t be checked.`}
                {res.skippedForCap > 0 && ` Only your ${res.checked} most recently updated titles were checked.`}
              </p>
              {res.nextUp.length > 0 && (
                <Section title="Next up" count={res.nextUp.length} hint="Sequels of things you finished">
                  {res.nextUp.map(({ entry, node }) => {
                    const key = addKey(node)
                    return (
                      <Row key={key} cover={node.cover} title={node.title} href={nodeHref?.(node)}
                        text={<>After <em>{entry.title}</em>{node.year ? ` · ${node.year}` : ''}{node.status === 'NOT_YET_RELEASED' ? ' · not out yet' : ''}{node.note ? ` · ${node.note}` : ''}</>}
                        action={onAdd && <ActBtn state={done[key]} label={`Add to ${plan}`} doneLabel="Added" onClick={() => act(key, () => onAdd(node))} />} />
                    )
                  })}
                </Section>
              )}
              {res.skipped.length > 0 && (
                <Section title="Skipped" count={res.skipped.length} hint="Earlier parts of things you’re on">
                  {res.skipped.map(({ entry, node }) => {
                    const key = addKey(node)
                    return (
                      <Row key={key} cover={node.cover} title={node.title} href={nodeHref?.(node)}
                        text={<>Before <em>{entry.title}</em>{node.year ? ` · ${node.year}` : ''}{node.note ? ` · ${node.note}` : ''}</>}
                        action={onAdd && <ActBtn state={done[key]} label={`Add to ${plan}`} doneLabel="Added" onClick={() => act(key, () => onAdd(node))} />} />
                    )
                  })}
                </Section>
              )}
              {res.totals.length > 0 && (
                <Section title={`${unit[0].toUpperCase()}${unit.slice(1)} changed`} count={res.totals.length} hint="The count now differs from what you saved">
                  {res.totals.map(t => {
                    const key = `t${t.entry._id}`
                    const text = t.newTotal != null
                      ? <>Now <em>{t.newTotal}</em> {unit}{t.oldTotal != null ? `, you saved ${t.oldTotal}` : ', you had no total'}{t.newSince ? ' · new since you finished' : ''}{t.note ? ` · ${t.note}` : ''}</>
                      : <><em>{t.aired}</em> {unit} out now{t.newSince ? ' · new since you finished' : ''}{t.note ? ` · ${t.note}` : ''}</>
                    return (
                      <Row key={key} cover={t.entry.coverImage} title={t.entry.title} href={entryHref?.(t.entry)} text={text}
                        action={onFixTotal && t.newTotal != null && <ActBtn state={done[key]} label={`Update to ${t.newTotal}`} doneLabel="Updated" onClick={() => act(key, () => onFixTotal(t.entry, t.newTotal))} />} />
                    )
                  })}
                </Section>
              )}
            </>
          )}
        </div>

        <div className="yf-dialog-f">
          <span className="yf-spacer" />
          {res && <button type="button" className="yf-btn" onClick={start}>Check again</button>}
          <button type="button" className="yf-btn is-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Section({ title, count, hint, children }) {
  return (
    <section className="yf-gap-sec">
      <h3>{title} <b>{count}</b></h3>
      <p className="yf-note">{hint}</p>
      <ul className="yf-gap-rows">{children}</ul>
    </section>
  )
}

function Row({ cover, title, href, text, action }) {
  return (
    <li className="yf-gap-row">
      {cover ? <img src={cover} alt="" loading="lazy" /> : <span className="yf-gap-cover" />}
      <span className="yf-gap-txt">
        {href ? <Link to={href}>{title}</Link> : <strong>{title}</strong>}
        <span>{text}</span>
      </span>
      <span>{action}</span>
    </li>
  )
}

function ActBtn({ state, label, doneLabel, onClick }) {
  if (state === 'ok') return <span className="yf-gap-done">{doneLabel}</span>
  return (
    <button type="button" className="yf-btn is-small" disabled={state === 'busy'} onClick={onClick}>
      {state === 'busy' ? 'Saving…' : state === 'error' ? 'Failed · retry' : <>{I.plus}<span>{label}</span></>}
    </button>
  )
}
