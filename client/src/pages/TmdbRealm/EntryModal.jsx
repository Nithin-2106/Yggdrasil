// Add/edit modal for a list entry. Works with TMDB data (from the Info page)
// or without it (My List, Dashboard, or when TMDB fails) — then it falls back
// to the entry's own title, cover, type and episode total.
// The form's state lives in ./entry/useEntryForm, its fields in ./entry/.
import { useId, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { RuneStone } from './ornaments'
import { useDialog } from './useDialog'
import { useEntryForm } from './entry/useEntryForm'
import { useFieldStyles } from './entry/fieldStyles'
import CoverColumn from './entry/CoverColumn'
import EntryFields from './entry/EntryFields'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// ── Add/Edit modal ────────────────────────────────────────────────────────────
// `tmdbData` may be null: the modal then edits the entry with what it already
// stores. onSaved receives the saved entry (from the API) when available.
// `onConflict` (optional) is called when adding fails because the title is
// already in the list (409) and resolves to the stored entry, or null; the
// form then switches to editing that one.
// `kind` is 'movie' for a film (tmdbData is then the film's details, with the
// series field names: name, first_air_date…); entries carry their own tmdbKind.
// Saves and deletes also update the realm's shared list; a delete offers Undo.
export default function EntryModal({ tmdbData = null, existingEntry: existingProp = null, kind, onConflict, onClose, onSaved, onDeleted, isCompact }) {
  const { C } = useRealm()
  const entry = useEntryForm({ tmdbData, existingEntry: existingProp, kind, onConflict, onClose, onSaved, onDeleted })
  const { existingEntry, notice, saving, deleting, confirmDelete, isDirty, requestClose, handleSave, handleDelete } = entry
  const uid    = useId()
  const fid    = name => `${uid}-${name}`
  const styles = useFieldStyles(isCompact)
  const { pill } = styles

  // A backdrop click only closes if the pointer also went down on the
  // backdrop — a text selection dragged out of the dialog must not close it.
  const downOnBackdrop = useRef(false)

  // Escape closes; the page behind doesn't scroll while the form is open.
  // Focus moves into the dialog, Tab stays inside it, and focus returns to
  // whatever opened it on close. (useDialog always calls the latest
  // requestClose without re-binding its key listener.)
  const dialogRef = useDialog(requestClose)

  // The session can end while the form is open (a 401 elsewhere signs the
  // user out). The form stays as typed; this offers a way back in.
  const { user, loading: authLoading } = useAuth()
  const signedOut = !authLoading && !user
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = () => {
    if (isDirty && !window.confirm('Discard your unsaved changes?')) return
    navigate('/profile', { state: { from: location.pathname + location.search } })
  }

  return (
    <>
      <style>{`
        .mid-modal input[type=number]::-webkit-inner-spin-button,
        .mid-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .mid-modal:focus { outline: none; }
        .mid-modal::-webkit-scrollbar { width: 6px; }
        .mid-modal::-webkit-scrollbar-thumb { background: rgba(${C.rgb.gold},.25); border-radius: 6px; }
      `}</style>
      <div
        onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
        onClick={(e) => {
          const startedHere = downOnBackdrop.current
          downOnBackdrop.current = false
          if (startedHere && e.target === e.currentTarget) requestClose()
        }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: `rgba(${C.rgb.deep},0.86)`,
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? 'calc(64px + env(safe-area-inset-top, 0px)) 0 0' : '88px 24px 24px',
        }}
      >
        <div
          ref={dialogRef} tabIndex={-1}
          role="dialog" aria-modal="true" aria-labelledby={fid('heading')}
          className="mid-modal"
          style={{
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
            border: `1px solid ${C.borderGold}`,
            borderRadius: isCompact ? '20px 20px 0 0' : 20,
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px - env(safe-area-inset-top, 0px))' : 'calc(100vh - 112px)',
            overflowY: 'auto', overflowX: 'hidden', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'mid-rise .4s cubic-bezier(.16,1,.3,1)',
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᚨ" color={C.gold} size={28} />
              <span id={fid('heading')} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
                {existingEntry ? 'Edit Entry' : 'Add to My List'}
              </span>
            </div>
            <button
              type="button" onClick={requestClose} aria-label="Close"
              style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
            >×</button>
          </div>

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — poster */}
            <CoverColumn entry={entry} fid={fid} isCompact={isCompact} {...styles} />

            {/* Right — fields */}
            <EntryFields entry={entry} fid={fid} isCompact={isCompact} notice={notice} signedOut={signedOut} signIn={signIn} styles={styles} />
          </div>

          {/* Footer */}
          <div
            style={{
              padding: isCompact ? '14px 18px calc(18px + env(safe-area-inset-bottom))' : '16px 28px 22px',
              borderTop: `1px solid ${C.borderGold}`,
              display: 'flex',
              flexDirection: isCompact ? 'column-reverse' : 'row',
              justifyContent: 'space-between',
              alignItems: isCompact ? 'stretch' : 'center',
              gap: 10,
              position: 'sticky',
              bottom: 0,
              background: C.surface,
            }}
          >
            <div>
              {existingEntry && (
                <button
                  type="button" onClick={handleDelete} disabled={deleting}
                  style={{ ...pill(C.red, confirmDelete), padding: '0 20px' }}
                >{deleting ? 'Deleting…' : confirmDelete ? 'Tap again to delete' : '✕ Delete'}</button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, flexDirection: isCompact ? 'column' : 'row', width: isCompact ? '100%' : 'auto' }}>
              <button type="button" onClick={requestClose} style={{ ...pill(C.textMuted, false), background: 'transparent', borderColor: 'rgba(255,255,255,0.12)' }}>Cancel</button>
              <button
                type="button" onClick={handleSave} disabled={saving}
                style={{ ...pill(C.gold, true), padding: '0 30px', cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1, boxShadow: `0 0 24px ${C.gold}33` }}
              >{saving ? 'Saving…' : existingEntry ? '✓ Update' : '✓ Submit'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
