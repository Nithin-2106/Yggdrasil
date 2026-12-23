// My List's Sort & filter sheet, one blueprint for all three realms (only
// the palette, the ornaments and the type names differ): what to sort by, and
// which types to show. A sheet from the bottom on phones, a centred panel on
// wider screens.
import { useId } from 'react'
import { useFeatureDialog } from './useFeatureDialog'
import { SortOptions } from './SortControls'

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }

/**
 * theme     { C, FONT }
 * ornaments { Filigree, RuneStone, KnotRule } (the realm's own)
 * sort      from useSortChain
 * options, dirLabel, defaultDir: the realm's sort orders
 * types     [{ type, label, color }], `selected` the ones shown
 */
export default function SortFilterSheet({ theme, ornaments, sort, options, dirLabel, defaultDir, types, selected, onToggleType, onClose, isCompact }) {
  const { C, FONT } = theme
  const { Filigree, RuneStone, KnotRule } = ornaments
  const headingId = useId()
  const typeId = useId()
  const ref = useFeatureDialog(true, onClose)
  const label = {
    fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em',
    color: C.textDim, marginBottom: 10,
  }

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, background: `${C.bg}DB`,
        display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
        padding: isCompact ? 0 : 24,
      }}
    >
      <div
        ref={ref} tabIndex={-1} className="yms-sheet"
        role="dialog" aria-modal="true" aria-labelledby={headingId}
        style={{
          outline: 'none', position: 'relative', boxSizing: 'border-box',
          width: '100%', maxWidth: 480,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 45%)`,
          border: `1px solid ${C.borderGold}`, ...(isCompact ? { borderBottom: 'none' } : {}),
          borderRadius: isCompact ? '20px 20px 0 0' : 20,
          padding: isCompact ? '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))' : '20px 22px 22px',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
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
          >
            <svg {...svg} width={15} height={15} strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <KnotRule color={C.gold} style={{ marginBottom: 16 }} />

        <div style={label}>SORT BY</div>
        <SortOptions
          options={options} chain={sort.chain} onSort={sort.toggle} onReset={sort.reset}
          C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir}
        />

        <div id={typeId} style={{ ...label, marginTop: 22 }}>TYPE</div>
        <div role="group" aria-labelledby={typeId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {types.map(({ type, label: name, color }) => {
            const on = selected.includes(type)
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleType(type)}
                aria-pressed={on}
                style={{
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                  color: on ? color : C.textDim,
                  background: on ? `${color}14` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${on ? color + '66' : 'rgba(255,255,255,0.1)'}`,
                }}
              >
                <span aria-hidden="true" style={{
                  width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: on ? color : 'transparent', color: C.bg,
                  border: `1px solid ${on ? color : C.textDim}`,
                }}>
                  {on && <svg {...svg} width={10} height={10} strokeWidth="2.4"><path d="M5 12.5l4.5 4.5L19 7" /></svg>}
                </span>
                {name}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
