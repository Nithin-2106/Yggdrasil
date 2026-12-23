// How My List is sorted, one blueprint for all three realms (only the
// palette differs): the table's column headers and the options in the Sort
// sheet. Both cycle a column the same way: sorted, reversed, not sorted.
import { useRef } from 'react'
import { sortButtonLabel } from './sortLabels'
import './SortControls.css'

const svg = { viewBox: '0 0 24 24', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }
const ArrowIcon = ({ dir }) => (
  <svg {...svg} strokeWidth="2.2">
    {dir === 'asc' ? <path d="M12 19V5M6 11l6-6 6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
  </svg>
)
const SortBothIcon = () => <svg {...svg} strokeWidth="2"><path d="M8 10l4-4 4 4M8 14l4 4 4-4" /></svg>

/** One <th>. `chain` and `onSort` come from useSortChain. */
export function SortHeaderCell({ col, chain, onSort, C, FONT, dirLabel, defaultDir }) {
  const level = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const dir = isActive ? chain[level].dir : null
  // aria-sort belongs on the column the table is primarily sorted by
  const ariaSort = col.sortable ? (level === 0 ? (dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
  const labelStyle = {
    fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.12em', fontWeight: 700, textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  }
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      style={{
        width: col.width, padding: 0, textAlign: col.align,
        borderBottom: `1px solid ${isActive ? C.gold + '66' : C.borderGold}`,
        background: isActive ? `linear-gradient(180deg, transparent, ${C.goldSoft})` : 'transparent',
      }}
    >
      {col.sortable ? (
        <button
          type="button"
          className="yms-th"
          onClick={() => onSort(col.key)}
          aria-label={sortButtonLabel(col.label, col.key, chain, dirLabel, defaultDir)}
          title={isActive
            ? `${dirLabel(col.key, dir)} (click to ${dir === defaultDir(col.key) ? 'reverse' : 'stop sorting'})`
            : 'Click to sort; click another column to sort within it'}
          style={{
            ...labelStyle, '--yms-text': C.text,
            width: '100%', minHeight: 50, padding: '0 12px',
            display: 'flex', alignItems: 'center', gap: 6,
            justifyContent: col.align === 'center' ? 'center' : 'flex-start',
            color: isActive ? C.gold : C.textMuted,
            background: 'transparent', border: 'none', cursor: 'pointer',
          }}
        >
          {col.label}
          <span className={isActive ? undefined : 'yms-th-hint'} style={{ display: 'inline-flex', color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={dir} /> : <SortBothIcon />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 12px', lineHeight: '50px', color: C.textMuted }}>{col.label}</span>
      )}
    </th>
  )
}

/** The Sort & filter sheet's options: hint, one pill per order, and Reset. */
export function SortOptions({ options, chain, onSort, onReset, C, FONT, dirLabel, defaultDir }) {
  const pill = {
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
    borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: 7,
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }
  const group = useRef(null)
  return (
    <>
      <p style={{ margin: '0 0 12px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.4 }}>
        {chain.length
          ? 'Tap a chosen one to reverse it, and once more to remove it.'
          : 'Tap one to sort by it, then another to sort within it.'}
      </p>
      <div ref={group} role="group" aria-label="Sort by" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {options.map((opt, i) => {
          const on = chain.find(s => s.key === opt.key)
          return (
            <button
              key={opt.key}
              type="button"
              // Where the sheet's focus starts: the chosen order, or the first
              data-autofocus={on || (!chain.length && i === 0) ? '' : undefined}
              onClick={() => onSort(opt.key)}
              aria-pressed={!!on}
              aria-label={sortButtonLabel(opt.label, opt.key, chain, dirLabel, defaultDir)}
              style={{
                ...pill,
                color: on ? C.bg : C.textMuted,
                background: on ? C.primary : 'rgba(255,255,255,0.03)',
                border: `1px solid ${on ? C.primary : 'rgba(255,255,255,0.1)'}`,
                boxShadow: on ? `0 0 16px ${C.primary}44` : 'none',
              }}
            >
              {opt.label}
              {on && <ArrowIcon dir={on.dir} />}
            </button>
          )
        })}
      </div>
      {chain.length > 0 && (
        <button
          type="button"
          // This button goes away once reset: keep the keyboard in the sheet
          onClick={() => { onReset(); group.current?.querySelector('button')?.focus({ preventScroll: true }) }}
          style={{ ...pill, marginTop: 14, color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55` }}
        >
          Reset
        </button>
      )}
    </>
  )
}
