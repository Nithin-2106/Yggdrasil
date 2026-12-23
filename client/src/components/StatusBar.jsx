// App-wide status: an "offline" bar while the device has no connection, and
// a brief "Saved" tick after any change the server accepted. Mounted once in
// App; the tick listens to axios, so pages don't need to call anything.
// It also sends the app-wide `ygg:saved` event.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import axios from 'axios'
import { getOfflineStatus, subscribeOffline } from '../utils/offline'
import './StatusBar.css'

// Changes to the user's own data (not searches or lookups).
const SAVE_URL = /^\/api\/(media|top10|animetop10|mangatop10|account)\//
const WRITE = new Set(['post', 'put', 'patch', 'delete'])
// Account actions that only send an email or read data aren't "saved".
const NOT_A_SAVE = /^\/api\/account\/(email-start|export|summary)/

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])
  return online
}

export default function StatusBar() {
  const online = useOnline()
  const sync = useSyncExternalStore(subscribeOffline, getOfflineStatus)
  const [saved, setSaved] = useState(0) // bumps on each save
  const [savedOffline, setSavedOffline] = useState(false)
  const [report, setReport] = useState(null) // after an outbox sync
  const [back, setBack] = useState(false) // "Back online" for a moment
  const hide = useRef(null)
  const wasOffline = useRef(false)

  useEffect(() => {
    const id = axios.interceptors.response.use(res => {
      const method = (res.config?.method || '').toLowerCase()
      const url = (res.config?.url || '').split('?')[0]
      if (WRITE.has(method) && SAVE_URL.test(url) && !NOT_A_SAVE.test(url) && !res.config?._ygReplay) {
        setSavedOffline(!!res.offlineQueued)
        setSaved(n => n + 1)
        // The one place that announces saves: per-title history and the
        // Ctrl+K and franchise caches refresh on it.
        window.dispatchEvent(new CustomEvent('ygg:saved', { detail: { url, method } }))
      }
      return res
    })
    return () => axios.interceptors.response.eject(id)
  }, [])

  useEffect(() => {
    if (!saved) return
    clearTimeout(hide.current)
    hide.current = setTimeout(() => setSaved(0), 1600)
    return () => clearTimeout(hide.current)
  }, [saved])

  // After changes saved offline are sent: say how it went
  useEffect(() => {
    let timer = 0
    const onSynced = e => {
      setReport(e.detail)
      clearTimeout(timer)
      timer = setTimeout(() => setReport(null), e.detail?.failed?.length ? 9000 : 3500)
    }
    window.addEventListener('ygg:offline-synced', onSynced)
    return () => { clearTimeout(timer); window.removeEventListener('ygg:offline-synced', onSynced) }
  }, [])

  useEffect(() => {
    if (!online) { wasOffline.current = true; return }
    if (!wasOffline.current) return
    wasOffline.current = false
    setBack(true)
    const t = setTimeout(() => setBack(false), 2500)
    return () => clearTimeout(t)
  }, [online])

  return (
    <>
      <div className={`ygg-net${!online ? ' is-off' : (back || sync.pending || sync.syncing || report) ? ' is-back' : ''}${report?.failed?.length ? ' is-warn' : ''}`} role="status" aria-live="polite">
        {!online && (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 4.2-2.6M9.6 5.1A15 15 0 0 1 22 8.5M5 12a10 10 0 0 1 3.6-2.2M15.4 9.8A10 10 0 0 1 19 12M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3 3l18 18" /></svg>
            <span>
              You’re offline. Your lists still work{sync.pending ? ` · ${sync.pending} change${sync.pending === 1 ? '' : 's'} waiting to sync` : ' and changes will sync later'}.
            </span>
          </>
        )}
        {online && sync.syncing && <span>Syncing changes made offline…</span>}
        {online && !sync.syncing && report && (
          <span>
            {report.synced ? `${report.synced} offline change${report.synced === 1 ? '' : 's'} synced` : ''}
            {report.synced && report.failed.length ? ' · ' : ''}
            {report.failed.length ? `${report.failed.length} couldn’t be saved: ${report.failed[0].message}` : ''}
          </span>
        )}
        {online && !sync.syncing && !report && sync.pending > 0 && <span>{sync.pending} change{sync.pending === 1 ? '' : 's'} waiting to sync…</span>}
        {online && !sync.syncing && !report && !sync.pending && back && <span>Back online</span>}
      </div>
      <div className={`ygg-saved${saved ? ' is-on' : ''}`} role="status" aria-live="polite">
        {saved ? (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>
            <span>{savedOffline ? 'Saved · will sync' : 'Saved'}</span>
          </>
        ) : null}
      </div>
    </>
  )
}
