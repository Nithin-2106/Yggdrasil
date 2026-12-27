// One sortable column header of My List's table. A click sorts by it, a second
// reverses it, a third stops (useSortChain); the arrow shows which.
import { sortButtonLabel } from './sortLabels'
import './SortControls.css'

const svg = { viewBox: '0 0 24 24', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }

/** Up or down for a sorted column, both ways for one that isn't. */
export function SortArrow({ dir }) {
  return <svg {...svg} className={dir ? undefined : 'is-idle'}><path d={dir === 'asc' ? 'M12 19V5M6 11l6-6 6 6' : dir ? 'M12 5v14M6 13l6 6 6-6' : 'M8 10l4-4 4 4M8 14l4 4 4-4'} /></svg>
}

/** One <th>. `chain` and `onSort` come from useSortChain. */
export function SortHeaderCell({ col, chain, onSort, dirLabel, defaultDir }) {
  const level = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const dir = level >= 0 ? chain[level].dir : undefined
  return (
    <th
      scope="col" className={`yms-th is-${col.align}`} style={{ width: col.width }} data-on={dir ? '' : undefined}
      // aria-sort belongs on the column the table is first sorted by
      aria-sort={col.sortable ? (level === 0 ? (dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
    >
      {col.sortable ? (
        <button
          type="button" onClick={() => onSort(col.key)}
          aria-label={sortButtonLabel(col.label, col.key, chain, dirLabel, defaultDir)}
          title={dir
            ? `${dirLabel(col.key, dir)} (click to ${dir === defaultDir(col.key) ? 'reverse' : 'stop sorting'})`
            : 'Click to sort; click another column to sort within it'}
        >{col.label}<SortArrow dir={dir} /></button>
      ) : <span>{col.label}</span>}
    </th>
  )
}
