// App-wide status: an "offline" bar while the device has no connection, and
// a brief "Saved" tick after any change the server accepted. Mounted once in
// App; the tick listens to axios, so pages don't need to call anything.
import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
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
  const [saved, setSaved] = useState(0) // bumps on each save
  const [back, setBack] = useState(false) // "Back online" for a moment
  const hide = useRef(null)
  const wasOffline = useRef(false)

  useEffect(() => {
    const id = axios.interceptors.response.use(res => {
      const method = (res.config?.method || '').toLowerCase()
      const url = (res.config?.url || '').split('?')[0]
      if (WRITE.has(method) && SAVE_URL.test(url) && !NOT_A_SAVE.test(url)) {
        setSaved(n => n + 1)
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
      <div className={`ygg-net${!online ? ' is-off' : back ? ' is-back' : ''}`} role="status" aria-live="polite">
        {!online && (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 4.2-2.6M9.6 5.1A15 15 0 0 1 22 8.5M5 12a10 10 0 0 1 3.6-2.2M15.4 9.8A10 10 0 0 1 19 12M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3 3l18 18" /></svg>
            <span>You’re offline. Changes won’t save until you reconnect.</span>
          </>
        )}
        {online && back && <span>Back online</span>}
      </div>
      <div className={`ygg-saved${saved ? ' is-on' : ''}`} role="status" aria-live="polite">
        {saved ? (
          <>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>
            <span>Saved</span>
          </>
        ) : null}
      </div>
    </>
  )
}
