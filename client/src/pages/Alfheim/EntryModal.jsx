// client/src/pages/Alfheim/EntryModal.jsx
// The add/edit form for one list entry. Used by the Info page (with fresh
// AniList data) and by My List (where `animeData` may be null: the form then
// falls back to the entry's own title, cover and episode total).
// State and actions live in ./entry/useEntryForm (pure rules in entryForm.js);
// this file lays the form out.
import { useState, useRef } from 'react'
import { C, FONT } from './theme'
import { Filigree, RuneStone, ElvenStar } from './ornaments'
import { STATUS_CONFIG, STATUSES } from './entryShared'
import { TagInput } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'
import { useEntryForm } from './entry/useEntryForm'
import RatingSlider from './entry/Rating'
import Stepper from './entry/Stepper'
import EntryModalStyles from './entry/EntryModalStyles'
import { radioKeys } from '../../utils/radioKeys'

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Add/Edit modal ────────────────────────────────────────────────────────────
// animeData:     fresh AniList media, or null (edit-only, e.g. from My List or
//                when AniList failed to load).
// existingEntry: the saved list entry, or null to add a new one.
// onSaved(entry) gets the server's response (the saved entry when the API
// returns it); onDeleted(id) gets the deleted entry's _id.
// onFoundExisting(entry), optional: adding hit "already in your list" (the
// page's lookup had failed), so the form switched to the stored entry.
export default function EntryModal({ animeData, existingEntry, onClose, onSaved, onDeleted, onFoundExisting, isCompact }) {
  const {
    existingEntry: shownEntry, notice, title, year, fid, dialogRef, listEntries,
    form, set, setEp, setStatus, setDate,
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat,
    saving, deleting, confirmDelete, error,
    requestClose, signedOut, goSignIn, handleSave, handleDelete,
  } = useEntryForm({ animeData, existingEntry, onClose, onSaved, onDeleted, onFoundExisting })
  const [focusedField, setFocused]  = useState('')
  const downOnBackdrop   = useRef(false)

  const inputStyle = (field) => ({
    width: '100%', minHeight: 42, padding: '9px 14px', background: C.input, borderRadius: 10,
    border: `1px solid ${focusedField === field ? C.primary + '99' : C.borderPrimary}`,
    color: C.text, fontSize: isCompact ? 16 : 14, fontFamily: 'inherit', outline: 'none', colorScheme: 'dark',
    boxSizing: 'border-box', transition: 'border-color .2s, box-shadow .2s',
    boxShadow: focusedField === field ? `0 0 0 3px ${C.primary}1a` : 'none',
    MozAppearance: 'textfield',
  })
  const focusProps = field => ({ onFocus: () => setFocused(field), onBlur: () => setFocused('') })

  const lbl = { fontSize: 10, letterSpacing: '0.24em', color: C.textMuted, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }
  const runeMark = r => <span aria-hidden="true" style={{ color: C.gold, fontSize: 12 }}>{r}</span>

  const pill = (color, solid) => ({
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em',
    color: solid ? C.bg : color,
    background: solid ? `linear-gradient(135deg, ${color}, ${color}cc)` : `${color}14`,
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 24px', minHeight: 44, width: isCompact ? '100%' : 'auto',
    cursor: 'pointer', transition: 'all .2s',
  })

  return (
    <>
      <EntryModalStyles />
      <div
        // Only a press that both starts and ends on the backdrop closes, so a
        // text selection dragged out of the dialog doesn't dismiss it.
        onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
        onClick={(e) => {
          const startedHere = downOnBackdrop.current
          downOnBackdrop.current = false
          if (startedHere && e.target === e.currentTarget) requestClose()
        }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(4,6,14,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? 'calc(64px + env(safe-area-inset-top, 0px)) 0 0' : '88px 24px 24px',
        }}
      >
        <div
          ref={dialogRef} tabIndex={-1}
          role="dialog" aria-modal="true" aria-labelledby={fid('heading')}
          className="alf-modal"
          style={{
            outline: 'none',
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
            border: `1px solid ${C.borderGold}`,
            borderRadius: isCompact ? '20px 20px 0 0' : 20,
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px - env(safe-area-inset-top, 0px))' : 'calc(100vh - 112px)',
            overflowY: 'auto', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'alf-rise .4s cubic-bezier(.16,1,.3,1)',
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᚨ" color={C.gold} size={28} />
              <span id={fid('heading')} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
                {shownEntry ? 'Edit Entry' : 'Add to My List'}
              </span>
            </div>
            <button
              type="button" onClick={requestClose} aria-label="Close"
              style={{ width: isCompact ? 44 : 38, height: isCompact ? 44 : 38, flexShrink: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
            >×</button>
          </div>

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — poster */}
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12, width: isCompact ? '100%' : 'auto', alignItems: isCompact ? 'center' : 'flex-start' }}>
              <div style={{ maxWidth: 170, textAlign: isCompact ? 'center' : 'left' }}>
                <div style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, letterSpacing: '0.04em', lineHeight: 1.4 }}>
                  {title}
                </div>
                {year && <div style={{ fontSize: 11, color: C.gold, fontFamily: FONT.display, marginTop: 4, letterSpacing: '0.12em' }}>{year}</div>}
              </div>
              <div style={{ width: 170, height: 244, background: C.bg, borderRadius: 12, border: `1px solid ${C.borderGold}`, overflow: 'hidden', position: 'relative', flexShrink: 0, boxShadow: '0 14px 40px rgba(0,0,0,0.6)' }}>
                <Filigree color={C.gold} size={11} opacity={0.6} />
                {coverSrc
                  ? <img src={coverSrc} alt="" onError={() => { if (coverTyped) setCoverBroken(true) }} onLoad={() => setCoverBroken(false)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : placeholder(32)
                }
              </div>
              <div style={{ width: 170 }}>
                <label htmlFor={fid('cover')} style={lbl}>{runeMark('ᛈ')} Cover URL</label>
                <input
                  id={fid('cover')}
                  placeholder="Paste image URL…"
                  value={coverOverride}
                  onChange={(e) => { setCover(e.target.value); setCoverBroken(false) }}
                  {...focusProps('cover')}
                  style={{ ...inputStyle('cover'), fontSize: isCompact ? 16 : 12 }}
                />
              </div>
            </div>

            {/* Right — fields */}
            <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

              {signedOut && (
                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 14px', borderRadius: 12, background: `${C.red}14`, border: `1px solid ${C.red}55`, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, lineHeight: 1.35 }}>
                  <span style={{ flex: '1 1 180px', minWidth: 0 }}>You were signed out — sign in again to save.</span>
                  <button
                    type="button" onClick={goSignIn}
                    style={{ fontFamily: FONT.display, fontStyle: 'normal', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, border: 'none', borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0 }}
                  >SIGN IN</button>
                </div>
              )}

              {notice && (
                <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, background: C.goldSoft, border: `1px solid ${C.borderGold}`, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, lineHeight: 1.35 }}>
                  <span aria-hidden="true" style={{ fontFamily: FONT.display, fontStyle: 'normal', color: C.gold, fontSize: 14 }}>ᛗ</span>
                  {notice}
                </div>
              )}

              {/* Status as rune chips */}
              <div>
                <div id={fid('status')} style={lbl}>{runeMark('ᛊ')} Status</div>
                <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={fid('status')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {STATUSES.map(s => {
                    const cfg = STATUS_CONFIG[s], on = form.status === s
                    return (
                      <button
                        key={s} type="button" role="radio" aria-checked={on}
                        onClick={() => setStatus(s)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 7,
                          minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
                          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                          color: on ? C.bg : cfg.color,
                          background: on ? cfg.color : `${cfg.color}10`,
                          border: `1px solid ${on ? cfg.color : cfg.color + '44'}`,
                          boxShadow: on ? `0 0 16px ${cfg.color}55` : 'none',
                          transition: 'all .2s',
                        }}
                      >
                        <span aria-hidden="true" style={{ fontSize: 13 }}>{cfg.rune}</span>{s}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div id={fid('eps')} style={lbl}>{runeMark('ᚹ')} Episodes</div>
                <div role="group" aria-labelledby={fid('eps')} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input type="number" min="0" aria-label="Episodes watched" placeholder="Watched" value={form.episodes?.current ?? ''} onChange={(e) => setEp('current', e.target.value)} {...focusProps('epCurrent')} style={{ ...inputStyle('epCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" aria-label="Total episodes" placeholder="Total" value={form.episodes?.total ?? ''} onChange={(e) => setEp('total', e.target.value)} {...focusProps('epTotal')} style={{ ...inputStyle('epTotal'), width: 96, textAlign: 'center' }} />
                  {form.episodes?.total > 0 && (
                    <button type="button" onClick={() => setEp('current', String(form.episodes.total))}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px', minHeight: isCompact ? 44 : 'auto', minWidth: isCompact ? 44 : 'auto' }}>
                      ALL
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div id={fid('rewatch')} style={lbl}>{runeMark('ᚲ')} No. of Times Rewatched</div>
                <Stepper labelId={fid('rewatch')} value={form.rewatchCount} onChange={(v) => set('rewatchCount', v)} isCompact={isCompact} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor={fid('start')} style={lbl}>{runeMark('ᛞ')} Date Started</label>
                  <input id={fid('start')} type="date" value={form.dateStarted?.split('T')[0] ?? ''} onChange={(e) => setDate('dateStarted', e.target.value)} {...focusProps('dateStart')} style={inputStyle('dateStart')} />
                </div>
                <div>
                  <label htmlFor={fid('end')} style={lbl}>{runeMark('ᛞ')} Date Completed</label>
                  <input id={fid('end')} type="date" value={form.dateCompleted?.split('T')[0] ?? ''} onChange={(e) => setDate('dateCompleted', e.target.value)} {...focusProps('dateEnd')} style={inputStyle('dateEnd')} />
                </div>
              </div>

              <div>
                <div style={lbl}>{runeMark('★')} My Rating</div>
                <RatingSlider value={form.rating} onChange={(v) => set('rating', v)} />
              </div>

              <div>
                <div style={lbl}>{runeMark('ᛚ')} Where to Watch</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(form.platforms || []).map((p, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10 }}>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                      {p.url && <span style={{ fontSize: 11, color: C.textDim, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</span>}
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: isCompact ? 44 : 30, height: isCompact ? 44 : 30, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 6, flexWrap: isCompact ? 'wrap' : 'nowrap' }}>
                    <input aria-label="Platform name" placeholder="Platform" value={platName} onChange={(e) => setPlatName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platName')} style={{ ...inputStyle('platName'), flex: 1, minWidth: 120 }} />
                    <input aria-label="Platform URL" placeholder="URL (optional)" value={platUrl} onChange={(e) => setPlatUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platUrl')} style={{ ...inputStyle('platUrl'), flex: 2, minWidth: 160 }} />
                    <button type="button" onClick={addPlat} style={{ ...pill(C.primary, false), width: isCompact ? '100%' : 'auto', padding: '0 16px', minHeight: 42 }}>+ Add</button>
                  </div>
                </div>
              </div>

              <div className="yf" style={themeVars(C)}>
                <TagInput value={form.customTags || []} onChange={(v) => set('customTags', v)} entries={listEntries} />
              </div>

              <div>
                <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
                <textarea id={fid('review')} value={form.review} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this anime…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
              </div>

              {error && <div role="alert" style={{ fontSize: 13, color: C.red }}>{error}</div>}
            </div>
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
              {shownEntry && (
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
              >{saving ? 'Saving…' : shownEntry ? '✓ Update' : '✓ Submit'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
