// client/src/pages/Midgard/info/InfoLoadFailed.jsx
// The title couldn't load (or the id is malformed): Retry, Back, and the
// user's own entry can still be edited or deleted.
import { C, FONT } from '../theme'
import { SerpentEmblem } from '../ornaments'
import EntryModal from '../EntryModal'
import { useMyList } from '../myListStore'

export default function InfoLoadFailed({ info, tmdbId, kind, validId, isFilm, onBack, isCompact }) {
  const { resolve } = useMyList()
  const { retry, myEntry, openModal, showModal, modalEntry, closeModal, handleSaved, handleDeleted } = info
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 16px', textAlign: 'center' }}>
      <SerpentEmblem size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>The tide carried this tale away. Failed to load {isFilm ? 'film' : 'drama'} information.</div>
      {(validId || onBack) && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {/* A malformed id can't load however often it's retried */}
          {validId && <button type="button" onClick={retry} style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.22em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9A856)`, border: 'none', borderRadius: 999, padding: '0 24px', minHeight: 44, cursor: 'pointer' }}>RETRY</button>}
          {onBack && (
            <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer' }}>← BACK</button>
          )}
          {myEntry && (
            <button
              type="button" onClick={openModal}
              style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
              EDIT MY ENTRY
            </button>
          )}
        </div>
      )}
      {showModal && modalEntry && (
        <EntryModal
          key={modalEntry._id}
          tmdbData={null}
          existingEntry={resolve(modalEntry)}
          kind={kind}
          onClose={closeModal}
          onSaved={(saved) => handleSaved(saved, tmdbId)}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
