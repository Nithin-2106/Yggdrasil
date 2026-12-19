// client/src/pages/Valhalla/entry/EntryFooter.jsx
import { C } from '../theme'

export default function EntryFooter({ entry, onDelete, deleting, confirmDelete, onCancel, onSave, saving, signedOut, pill, isCompact }) {
  return (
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
        {entry && (
          <button
            type="button" onClick={onDelete} disabled={deleting}
            style={{ ...pill(C.red, confirmDelete), padding: '0 20px' }}
          >{deleting ? 'Deleting…' : confirmDelete ? 'Tap again to delete' : '✕ Delete'}</button>
        )}
      </div>
      <div style={{ display: 'flex', gap: 10, flexDirection: isCompact ? 'column' : 'row', width: isCompact ? '100%' : 'auto' }}>
        <button type="button" onClick={onCancel} style={{ ...pill(C.textMuted, false), background: 'transparent', borderColor: 'rgba(255,255,255,0.12)' }}>Cancel</button>
        <button
          type="button" onClick={onSave} disabled={saving || signedOut}
          title={signedOut ? 'Sign in again to save' : undefined}
          style={{ ...pill(C.gold, true), padding: '0 30px', cursor: saving ? 'wait' : signedOut ? 'not-allowed' : 'pointer', opacity: saving || signedOut ? 0.6 : 1, boxShadow: `0 0 24px ${C.gold}33` }}
        >{saving ? 'Saving…' : entry ? '✓ Update' : '✓ Submit'}</button>
      </div>
    </div>
  )
}
