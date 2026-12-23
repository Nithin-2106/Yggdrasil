// "Your history" for one list entry on an Info page: when you started, each
// stretch of episodes or chapters, status changes and ratings.
import { useEffect, useMemo, useState } from 'react'
import { fetchHistory, deleteHistoryEvent, describeEvent, mergeRuns } from '../utils/history'
import { fullDate, relativeTime } from '../utils/display'
import { isOfflineId } from '../utils/offline'
import { themeVars } from './featureTheme'
import { I } from './FeatureIcons'
import './Features.css'

const SHOWN = 8

/** realm, entryId: the list entry's _id. Renders nothing without one. */
export default function EntryHistory({ realm, entryId, theme }) {
  const [state, setState] = useState({ loading: true, events: [], more: false, error: '' })
  const [all, setAll] = useState(false)
  const [armed, setArmed] = useState(null)
  const [tick, setTick] = useState(0)
  const usable = entryId && !isOfflineId(entryId)

  useEffect(() => {
    if (!usable) return undefined
    let live = true
    setState(s => (s.loading ? s : { ...s, loading: true, error: '' }))
    fetchHistory({ realm, entryId, limit: 500 })
      .then(r => { if (live) setState({ loading: false, events: r.events, more: r.more, error: '' }) })
      .catch(() => { if (live) setState(s => ({ ...s, loading: false, error: 'Couldn’t load your history.' })) })
    return () => { live = false }
  }, [realm, entryId, usable, tick])

  // Refresh after a save on this page.
  useEffect(() => {
    let timer
    const fn = () => { clearTimeout(timer); timer = setTimeout(() => setTick(t => t + 1), 400) }
    window.addEventListener('ygg:saved', fn)
    return () => { clearTimeout(timer); window.removeEventListener('ygg:saved', fn) }
  }, [])

  const events = useMemo(() => mergeRuns(state.events), [state.events])
  const summary = useMemo(() => {
    const ev = state.events
    // With older ones missing, the first isn't known
    if (!ev.length || state.more) return null
    const oldest = ev[ev.length - 1]
    const finished = ev.find(e => e.kind === 'status' && e.to === 'Completed')
    const days = finished ? Math.max(1, Math.round((new Date(finished.at) - new Date(oldest.at)) / 86400000)) : null
    const sessions = new Set(ev.filter(e => e.kind === 'progress').map(e => new Date(e.at).toDateString())).size
    return { first: oldest.at, finished: finished?.at || null, days, sessions }
  }, [state.events, state.more])

  if (!usable) return null

  const remove = async ev => {
    if (armed !== ev._id) { setArmed(ev._id); return }
    setArmed(null)
    try {
      await deleteHistoryEvent(ev._id)
      setState(s => ({ ...s, events: s.events.filter(x => x._id !== ev._id) }))
    } catch {
      setState(s => ({ ...s, error: 'Couldn’t remove that line. Please try again.' }))
    }
  }

  const shown = all ? events : events.slice(0, SHOWN)
  return (
    <section className="yf yf-panel" style={themeVars(theme)} aria-labelledby={`hist-${entryId}`}>
      <div className="yf-panel-h">
        <span className="yf-rune" aria-hidden="true">ᛞ</span>
        <div>
          <h2 className="yf-title" id={`hist-${entryId}`}>Your history</h2>
          {summary && (
            <p className="yf-sub">
              First logged {fullDate(summary.first)}
              {summary.finished && <> · finished {fullDate(summary.finished)}{summary.days ? ` (${summary.days} ${summary.days === 1 ? 'day' : 'days'})` : ''}</>}
              {summary.sessions > 0 && <> · {summary.sessions} {summary.sessions === 1 ? 'session' : 'sessions'}</>}
            </p>
          )}
        </div>
      </div>
      {state.loading && <p className="yf-note" role="status">Reading the runes…</p>}
      {state.error && <p className="yf-error" role="alert">{state.error}</p>}
      {!state.loading && !state.error && events.length === 0 && (
        <p className="yf-empty">Nothing logged yet. Progress, status changes and ratings you save from now on appear here.</p>
      )}
      {events.length > 0 && (
        <ol className="yf-hist">
          {shown.map(ev => (
            <li key={ev._id}>
              <span className={`yf-hist-dot is-${ev.kind}`} aria-hidden="true" />
              <span className="yf-hist-txt">
                <b>{describeEvent(ev)}</b>
                <time dateTime={new Date(ev.at).toISOString()} title={fullDate(ev.at)}>{relativeTime(ev.at)} · {new Date(ev.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
              </span>
              {!ev.merged && (
                <button
                  type="button"
                  className={`yf-icon-btn${armed === ev._id ? ' is-armed' : ''}`}
                  onClick={() => remove(ev)}
                  onBlur={() => setArmed(a => (a === ev._id ? null : a))}
                  aria-label={armed === ev._id ? 'Tap again to remove this line' : `Remove “${describeEvent(ev)}” from your history`}
                  title={armed === ev._id ? 'Tap again to remove' : 'Remove from history'}
                >{I.x}</button>
              )}
            </li>
          ))}
        </ol>
      )}
      {events.length > SHOWN && (
        <button type="button" className="yf-btn is-small" style={{ justifySelf: 'start' }} onClick={() => setAll(v => !v)}>
          {all ? 'Show less' : `Show all ${events.length}`}
        </button>
      )}
    </section>
  )
}
