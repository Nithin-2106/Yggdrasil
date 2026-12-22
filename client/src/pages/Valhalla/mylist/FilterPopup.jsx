// client/src/pages/Valhalla/mylist/FilterPopup.jsx
import { useId, useRef } from 'react'
import { C, FONT, TYPE_COLOR } from '../theme'
import { Filigree, RuneStone, KnotRule } from '../ornaments'
import { useDialog } from '../a11y'
import { SORT_OPTIONS, TYPE_FILTERS, dirLabel, defaultDir } from './listModel'
import { SortOptions } from '../../../components/SortControls'
import { CloseIcon, CheckIcon } from './icons'

// ── Sort + type filter sheet (glass) ─────────────────────────────────────────
const sheetLabel = {
  fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em',
  color: C.textDim, marginBottom: 10,
}

export default function FilterPopup({ sort, selectedTypes, onToggleType, onClose, isCompact }) {
  const { chain, toggle, reset } = sort
  const headingId = useId()
  const typeLabelId = useId()
  const sheetRef  = useRef(null)

  // Focus moves to the active sort option, Escape closes, the page behind
  // stays put, and focus returns to the opener on close
  useDialog(sheetRef, onClose, () => sheetRef.current?.querySelector('[data-sort][aria-pressed="true"]') || sheetRef.current?.querySelector('[data-sort]'))

  const pill = {
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
    borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: 7,
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(7,4,3,0.86)',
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
          animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
        }}
      >
        <Filigree color={C.gold} size={13} opacity={0.55} inset={8} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <RuneStone rune="ᚱ" color={C.gold} size={26} />
            <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: '0.26em', color: C.gold }}>
              SORT &amp; FILTER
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

        <div style={sheetLabel}>SORT BY</div>
        <SortOptions
          options={SORT_OPTIONS} chain={chain} onSort={toggle} onReset={reset}
          C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir}
        />

        <div id={typeLabelId} style={{ ...sheetLabel, marginTop: 22 }}>TYPE</div>
        <div role="group" aria-labelledby={typeLabelId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TYPE_FILTERS.map(({ type, label }) => {
            const checked = selectedTypes.includes(type)
            const tc = TYPE_COLOR[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleType(type)}
                aria-pressed={checked}
                style={{
                  ...pill,
                  color: checked ? tc : C.textDim,
                  background: checked ? `${tc}14` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${checked ? tc + '66' : 'rgba(255,255,255,0.1)'}`,
                }}
              >
                <span aria-hidden="true" style={{
                  width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: checked ? tc : 'transparent', color: C.bg,
                  border: `1px solid ${checked ? tc : C.textDim}`,
                }}>
                  {checked && <CheckIcon size={10} />}
                </span>
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
