// client/src/pages/Midgard/mylist/FilterPopup.jsx
import { useEffect, useId } from 'react'
import { C, FONT, TYPE_COLOR } from '../theme'
import { Filigree, RuneStone, KnotRule } from '../ornaments'
import { useDialog } from '../useDialog'
import { CloseIcon, ArrowIcon, CheckIcon } from './icons'
import { SORT_OPTIONS, COUNTRY_FILTERS, dirLabel } from './listConfig'

// ── Sort + country filter popup (glass sheet) ────────────────────────────────
const sheetLabel = {
  fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em',
  color: C.textDim, marginBottom: 10,
}

export default function FilterPopup({ chain, isDefault, onSort, onReset, selectedCountries, onToggleCountry, onClose, isCompact }) {
  const headingId = useId()
  // Focus moves into the sheet on open and back to the opener on close;
  // Escape closes; the page behind doesn't scroll.
  const sheetRef  = useDialog(onClose)
  useEffect(() => {
    sheetRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }, [sheetRef])

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(3,7,10,0.86)',
        // A sheet from the bottom on phones, a centred panel on desktop
        display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
        padding: isCompact ? 0 : 24,
      }}
    >
      <div
        ref={sheetRef} tabIndex={-1}
        role="dialog" aria-modal="true" aria-labelledby={headingId}
        style={{
          position: 'relative', boxSizing: 'border-box', outline: 'none',
          width: '100%', maxWidth: 480,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 45%)`,
          border: `1px solid ${C.borderGold}`, ...(isCompact ? { borderBottom: 'none' } : {}),
          borderRadius: isCompact ? '20px 20px 0 0' : 20,
          padding: isCompact ? '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))' : '20px 22px 22px',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
          animation: 'mid-rise .35s cubic-bezier(.16,1,.3,1)',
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
          <div style={{ ...sheetLabel, marginBottom: 0 }}>SORT BY</div>
          {!isDefault && (
            <button
              type="button"
              onClick={onReset}
              style={{
                fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em',
                color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >RESET</button>
          )}
        </div>
        <p style={{ margin: '0 0 12px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.4 }}>
          {isDefault
            ? 'Tap one to sort by it, then another to sort within it (e.g. Country, then My Score).'
            : 'Tap another to add it as the next level; tap a numbered one to reverse it.'}
        </p>
        <div role="group" aria-label="Sort by" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
          {SORT_OPTIONS.map(opt => {
            const level = chain.findIndex(s => s.key === opt.key)
            const active = level >= 0
            const dir = active ? chain[level].dir : null
            const multi = chain.length > 1
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSort(opt.key)}
                aria-pressed={active}
                aria-label={active
                  ? `${opt.label}, ${multi ? `level ${level + 1}, ` : ''}${dirLabel(opt.key, dir)}. Tap to reverse.`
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
                {active && multi && (
                  <span aria-hidden="true" style={{
                    display: 'inline-grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%',
                    fontSize: 10, fontWeight: 700, letterSpacing: 0, color: C.primary, background: C.bg,
                  }}>{level + 1}</span>
                )}
                {opt.label}
                {active && <ArrowIcon dir={dir} size={12} />}
              </button>
            )
          })}
        </div>

        <div style={sheetLabel}>COUNTRY</div>
        <div role="group" aria-label="Country" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {COUNTRY_FILTERS.map(({ type, label }) => {
            const checked = selectedCountries.includes(type)
            const tc = TYPE_COLOR[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleCountry(type)}
                aria-pressed={checked}
                style={{
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  color: checked ? tc : C.textDim,
                  background: checked ? `${tc}14` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${checked ? tc + '66' : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: checked ? `0 0 14px ${tc}22` : 'none',
                  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >
                <span aria-hidden="true" style={{
                  width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  border: `1px solid ${checked ? tc : C.textDim + '88'}`,
                  background: checked ? tc : 'transparent', color: C.bg,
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
