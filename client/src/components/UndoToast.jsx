// A small toast with an Undo button, shown after something is removed
// (a list entry, a Top 10 slot). It closes itself after `duration` ms.
//
//   const undo = useUndoToast()
//   undo.show('Removed “Frieren” from your list', () => restore())
//   ...
//   <UndoToast {...undo.props} accent="#7DF2C4" />
import { useCallback, useEffect, useRef, useState } from 'react'
import './UndoToast.css'

export function useUndoToast(duration = 6000) {
  const [toast, setToast] = useState(null) // { id, message, onUndo }
  const timer = useRef(null)

  // close(id) leaves a newer toast alone; close() closes whatever is showing
  const close = useCallback(id => {
    setToast(t => (typeof id === 'number' && t?.id !== id ? t : null))
  }, [])

  const show = useCallback((message, onUndo) => {
    clearTimeout(timer.current)
    const id = Date.now() + Math.random()
    setToast({ id, message, onUndo })
    timer.current = setTimeout(() => setToast(t => (t?.id === id ? null : t)), duration)
  }, [duration])

  useEffect(() => () => clearTimeout(timer.current), [])

  return { show, close, props: { toast, onClose: close, duration } }
}

export default function UndoToast({ toast, onClose, duration = 6000, accent = '#c9a84c' }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const showing = useRef(null)
  useEffect(() => { showing.current = toast?.id; setBusy(false); setFailed(false) }, [toast?.id])
  if (!toast) return null

  const undo = async () => {
    if (busy) return
    setBusy(true)
    try {
      await toast.onUndo?.()
      onClose(toast.id)
    } catch {
      if (showing.current !== toast.id) return
      setFailed(true)
      setBusy(false)
    }
  }

  return (
    <div className="ygg-undo" role="status" aria-live="polite" style={{ '--undo-accent': accent }} key={toast.id}>
      <span className="ygg-undo-msg">{failed ? 'Couldn’t undo. Please try again.' : toast.message}</span>
      {toast.onUndo && (
        <button type="button" className="ygg-undo-btn" onClick={undo} disabled={busy}>
          {busy ? 'Restoring…' : 'Undo'}
        </button>
      )}
      <button type="button" className="ygg-undo-x" onClick={() => onClose(toast.id)} aria-label="Dismiss">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <span className="ygg-undo-bar" style={{ animationDuration: `${duration}ms` }} aria-hidden="true" />
    </div>
  )
}
