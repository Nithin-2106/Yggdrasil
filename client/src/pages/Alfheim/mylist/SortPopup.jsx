// client/src/pages/Alfheim/mylist/SortPopup.jsx
import { useId, useRef } from 'react'
import { C, FONT } from '../theme'
import { Filigree, RuneStone, KnotRule } from '../ornaments'
import { useDialog } from '../useDialog'
import { SORT_OPTIONS, dirLabel, defaultDir } from './listConfig'
import { CloseIcon } from './icons'
import { SortOptions } from '../../../components/SortControls'

// ── Sort popup (glass sheet) ─────────────────────────────────────────────────
// Builds the same chain as the table headers
export default function SortPopup({ chain, onSort, onReset, onClose, isCompact }) {
  const headingId = useId()
  const sheetRef  = useRef(null)

  // Focus moves to the chosen order (or the first option) on open and back to the Sort button
  // on close; Escape closes
  useDialog(sheetRef, onClose, '[data-sort][aria-pressed="true"]', '[data-sort]')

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

        <KnotRule color={C.gold} style={{ marginBottom: 16 }} />

        <SortOptions
          options={SORT_OPTIONS} chain={chain} onSort={onSort} onReset={onReset}
          C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir}
        />
      </div>
    </div>
  )
}
