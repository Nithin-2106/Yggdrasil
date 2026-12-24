// A small toast with an Undo button, shown after something is removed
// (a list entry, a Top 10 slot). It closes itself after `duration` ms, but
// not while an Undo is on its way; a failed one gets the full time again.
//
//   const undo = useUndoToast()
//   undo.show('Removed “Frieren” from your list', () => restore())
//   ...
//   <UndoToast {...undo.props} accent="#7DF2C4" />
import { useCallback, useEffect, useState } from 'react'
import './UndoToast.css'

export function useUndoToast(duration = 6000) {
  const [toast, setToast] = useState(null) // { id, message, onUndo }

  // close(id) leaves a newer toast alone; close() closes whatever is showing
  const close = useCallback(id => {
    setToast(t => (typeof id === 'number' && t?.id !== id ? t : null))
  }, [])

  const show = useCallback((message, onUndo) => {
    setToast({ id: Date.now() + Math.random(), message, onUndo })
  }, [])

  return { show, props: { toast, onClose: close, duration } }
}

export default function UndoToast({ toast, ...rest }) {
  return toast ? <Toast key={toast.id} toast={toast} {...rest} /> : null
}

function Toast({ toast, onClose, duration = 6000, accent = '#c9a84c' }) {
  const [busy, setBusy] = useState(false)
  const [failures, setFailures] = useState(0)
  useEffect(() => {
    if (busy) return undefined
    const t = setTimeout(() => onClose(toast.id), duration)
    return () => clearTimeout(t)
  }, [busy, failures, toast.id, duration, onClose])

  const undo = async () => {
    if (busy) return
    setBusy(true)
    try {
      await toast.onUndo?.()
      onClose(toast.id)
    } catch {
      setFailures(n => n + 1)
      setBusy(false)
    }
  }

  return (
    <div className="ygg-undo" role="status" aria-live="polite" style={{ '--undo-accent': accent }}>
      <span className="ygg-undo-msg">{failures ? 'Couldn’t undo. Please try again.' : toast.message}</span>
      {toast.onUndo && (
        <button type="button" className="ygg-undo-btn" onClick={undo} disabled={busy}>
          {busy ? 'Restoring…' : 'Undo'}
        </button>
      )}
      <button type="button" className="ygg-undo-x" onClick={() => onClose(toast.id)} aria-label="Dismiss">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <span key={failures} className="ygg-undo-bar" style={{ animationDuration: `${duration}ms`, animationPlayState: busy ? 'paused' : 'running' }} aria-hidden="true" />
    </div>
  )
}
