// client/src/pages/Alfheim/mylist/SortPopup.jsx
import { useId, useRef } from 'react'
import { C, FONT } from '../theme'
import { Filigree, RuneStone, KnotRule } from '../ornaments'
import { useDialog } from '../useDialog'
import { SORT_OPTIONS, SORT_LABELS, dirLabel } from './listConfig'
import { ArrowIcon, CloseIcon } from './icons'
import { LevelBadge } from './cells'

// ── Sort popup (glass sheet) ─────────────────────────────────────────────────
// Builds the same chain as the table headers: each option tapped becomes
// the next level (the first replaces the default order), tapping one that's
// already in the chain reverses it.
export default function SortPopup({ chain, isDefault, onSort, onReset, onClose, isCompact }) {
  const headingId = useId()
  const hintId    = useId()
  const sheetRef  = useRef(null)

  // Focus moves to the first sort level on open and back to the Sort button
  // on close; Escape closes
  useDialog(sheetRef, onClose, '[aria-pressed="true"]')
  const multi = chain.length > 1

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(4,6,14,0.86)',
        // A sheet from the bottom on phones, a centred panel on desktop
        display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
        padding: isCompact ? 0 : 24,
      }}
    >
      <div
        ref={sheetRef} tabIndex={-1}
        role="dialog" aria-modal="true" aria-labelledby={headingId}
        style={{
          outline: 'none',
          position: 'relative', boxSizing: 'border-box',
          width: '100%', maxWidth: 480,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 45%)`,
          border: `1px solid ${C.borderGold}`, ...(isCompact ? { borderBottom: 'none' } : {}),
          borderRadius: isCompact ? '20px 20px 0 0' : 20,
          padding: isCompact ? '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))' : '20px 22px 22px',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
          animation: 'alf-rise .35s cubic-bezier(.16,1,.3,1)',
        }}
      >
        <Filigree color={C.gold} size={13} opacity={0.55} inset={8} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <RuneStone rune="ᚱ" color={C.gold} size={26} />
            <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: '0.26em', color: C.gold }}>
              SORT BY
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center',
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              color: C.textMuted, cursor: 'pointer', padding: 0, WebkitTapHighlightColor: 'transparent',
            }}
          ><CloseIcon size={15} /></button>
        </div>

        <KnotRule color={C.gold} style={{ marginBottom: 12 }} />

        <p id={hintId} style={{ margin: '0 0 14px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.35 }}>
          {isDefault
            ? 'Tap one to sort by it, then another to sort within it.'
            : 'Tap another to sort within these; tap a chosen one to reverse it.'}
        </p>

        <div role="group" aria-describedby={hintId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SORT_OPTIONS.map(opt => {
            const level  = chain.findIndex(c => c.key === opt.key)
            const active = level >= 0
            const dir    = active ? chain[level].dir : null
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSort(opt.key)}
                aria-pressed={active}
                aria-label={active
                  ? `${opt.label}${multi ? `, level ${level + 1}` : ''}, ${dirLabel(opt.key, dir)}. Tap to reverse.`
                  : opt.label}
                style={{
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  color: active ? C.bg : C.textMuted,
                  background: active ? C.primary : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${active ? C.primary : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: active ? `0 0 16px ${C.primary}44` : 'none',
                  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >
                {active && multi && <LevelBadge n={level + 1} inverted />}
                {opt.label}
                {active && <ArrowIcon dir={dir} size={12} />}
              </button>
            )
          })}
        </div>

        {!isDefault && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim, minWidth: 0, overflowWrap: 'anywhere' }}>
              {chain.map((c, i) => `${i ? 'then ' : ''}${SORT_LABELS[c.key]} (${dirLabel(c.key, c.dir)})`).join(', ')}
            </span>
            <button
              type="button"
              onClick={onReset}
              style={{
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
                color: C.textMuted, background: 'transparent',
                border: '1px solid rgba(255,255,255,0.14)', borderRadius: 999,
                padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >Reset</button>
          </div>
        )}
      </div>
    </div>
  )
}
