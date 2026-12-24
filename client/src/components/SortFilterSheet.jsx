// My List's Sort & filter window, the same in every realm but for its colours:
// a carved board with the order spelled out in words, a plank for each thing
// to sort by, and a painted shield for each type to show. A sheet from the
// bottom on phones.
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import '@fontsource/metamorphous/400.css'
import { useFeatureDialog } from './useFeatureDialog'
import { themeVars } from './featureTheme'
import { sortButtonLabel } from './sortLabels'
import { SortArrow } from './SortControls'
import './carved.css'
import './SortFilterSheet.css'

const svg = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }
// What each order is about, as a small carving
const MARK = {
  createdAt:     'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4M12 12.500v5M9.500 15h5',
  title:         'M6 20V4M6 4l10 5M6 11l10 5',
  rating:        'M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6zM12 8v8M8 12h8',
  progress:      'M4 20V14M10 20V10M16 20V6M22 20H2',
  year:          'M7 3h10M7 21h10M8 3c0 5 8 5.500 8 9s-8 4-8 9M16 3c0 5-8 5.500-8 9s8 4 8 9',
  format:        'M4 5h16v14H4zM8 5v14M16 5v14M4 9.500h4M4 14.500h4M16 9.500h4M16 14.500h4',
  dateCompleted: 'M6 21V4M6 5h12l-3 4 3 4H6',
  rewatchCount:  'M20 12a8 8 0 1 1-2.300-5.600M20 4v5h-5',
  rereadCount:   'M20 12a8 8 0 1 1-2.300-5.600M20 4v5h-5',
  updatedAt:     'M12 3.500a8.500 8.500 0 1 0 .010 0M12 7.500V12l3.500 2',
  country:       'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7.500a2 2 0 1 0 .010 0',
  type:          'M4 6c3-1.500 5.500-1.500 8 .500 2.500-2 5-2 8-.500V19c-3-1.500-5.500-1.500-8 .500-2.500-2-5-2-8-.500zM12 6.500v13',
  behind:        'M5 5l7 7-7 7M13 5l7 7-7 7',
}

function TypeShield({ color, on }) {
  return (
    <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true" focusable="false" className="sfs-shield" style={{ '--c': on ? color : '#4a4852' }}>
      <circle cx="20" cy="20" r="19" fill="#0a0a0e" />
      <circle cx="20" cy="20" r="15.500" fill="#1b1920" />
      <path d="M20 4.500A15.500 15.500 0 0 1 35.500 20H20zM20 35.500A15.500 15.500 0 0 1 4.500 20H20z" className="sfs-paint" />
      <circle cx="20" cy="20" r="16.500" className="sfs-rim" />
      <circle cx="20" cy="20" r="5.500" className="sfs-boss" />
    </svg>
  )
}

/**
 * C        the realm's palette
 * sort     from useSortChain
 * options, dirLabel, defaultDir: the realm's sort orders
 * types    [{ type, label, color, n }], `selected` the ones shown
 * found    how many titles the list shows now
 */
export default function SortFilterSheet({ C, sort, options, dirLabel, defaultDir, types, selected, onToggleType, onAllTypes, found, onClose }) {
  const ref = useFeatureDialog(true, onClose)
  const first = useRef(null)
  const { chain } = sort
  const named = chain.map(s => ({ ...s, label: options.find(o => o.key === s.key)?.label }))
  const changed = chain.length > 0 || selected.length < types.length
  const reset = () => {
    sort.reset()
    if (selected.length < types.length) onAllTypes()
    first.current?.focus({ preventScroll: true }) // Reset goes away: keep the keyboard in the window
  }

  return createPortal(
    <div className="sfs-back" style={themeVars(C)} onClick={e => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} className="sfs cv-board" role="dialog" aria-modal="true" aria-labelledby="sfs-title">
        <header>
          <h2 id="sfs-title" className="cv-head">Sort &amp; filter</h2>
          <button type="button" className="sfs-x" onClick={onClose} aria-label="Close"><svg {...svg} strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        </header>

        <div className="sfs-scroll">
          <p className="sfs-say" aria-live="polite">
            {named.length
              ? named.map((s, i) => <span key={s.key}>{i ? ', then ' : ''}<b>{s.label}</b> {dirLabel(s.key, s.dir)}</span>)
              : <>Newest added first</>}
          </p>

          <section aria-labelledby="sfs-order">
            <h3 id="sfs-order">Order</h3>
            <p className="sfs-hint">{chain.length ? 'Choose it again to reverse it, and once more to take it off.' : 'Choose one, then another to sort within it.'}</p>
            <div className="sfs-planks" role="group" aria-label="Sort by">
              {options.map((o, i) => {
                const on = chain.find(s => s.key === o.key)
                return (
                  <button
                    key={o.key} type="button" ref={i ? undefined : first}
                    // Where the window's focus starts: the chosen order, or the first
                    data-autofocus={on || (!chain.length && !i) ? '' : undefined}
                    aria-pressed={!!on} aria-label={sortButtonLabel(o.label, o.key, chain, dirLabel, defaultDir)}
                    onClick={() => sort.toggle(o.key)}
                  >
                    <svg {...svg}><path d={MARK[o.key]} /></svg>
                    <span>{o.label}{on && <small>{dirLabel(o.key, on.dir)}</small>}</span>
                    {on && <SortArrow dir={on.dir} />}
                  </button>
                )
              })}
            </div>
          </section>

          <section aria-labelledby="sfs-type">
            <h3 id="sfs-type">Type</h3>
            <div className="sfs-types" role="group" aria-labelledby="sfs-type">
              {types.map(({ type, label, color, n }) => (
                <button key={type} type="button" aria-pressed={selected.includes(type)} onClick={() => onToggleType(type)}>
                  <TypeShield color={color} on={selected.includes(type)} />
                  <span>{label}<small>{n} {n === 1 ? 'title' : 'titles'}</small></span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <footer>
          {changed && <button type="button" className="cv-btn" onClick={reset}>Reset</button>}
          <button type="button" className="cv-btn is-main" onClick={onClose}>Show {found} {found === 1 ? 'title' : 'titles'}</button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
