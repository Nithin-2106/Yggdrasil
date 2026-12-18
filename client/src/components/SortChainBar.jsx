// The "Sorted by" strip above My List: one chip per sort level, numbered,
// each with its direction (tap to flip) and a × to drop it, plus Reset.
// Colours come from the realm through `accent` and `ink`.
import './SortChainBar.css'

function Arrow({ dir }) {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
      <path d={dir === 'asc' ? 'M6 10V2M2.5 5.5 6 2l3.5 3.5' : 'M6 2v8M2.5 6.5 6 10l3.5-3.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * <SortChainBar chain={chain} labels={{ rating: 'My Score' }} dirLabel={(key, dir) => 'high → low'}
 *   onFlip={toggle} onRemove={remove} onReset={reset} isDefault={isDefault} accent="#6EE7A8" />
 */
export default function SortChainBar({ chain, labels, dirLabel, onFlip, onRemove, onReset, isDefault, accent = '#F3C969', ink = 'rgba(232,226,210,.75)', hint = true }) {
  const multi = chain.length > 1
  return (
    <div className="ysc" style={{ '--ysc-accent': accent, '--ysc-ink': ink }} aria-label="Sort order">
      <span className="ysc-label">Sorted by</span>
      <ol className="ysc-chain">
        {chain.map((s, i) => {
          const name = labels[s.key] || s.key
          const how = dirLabel ? dirLabel(s.key, s.dir) : (s.dir === 'asc' ? 'ascending' : 'descending')
          return (
            <li key={s.key} className="ysc-chip">
              {multi && <span className="ysc-n" aria-hidden="true">{i + 1}</span>}
              <button type="button" className="ysc-flip" onClick={() => onFlip(s.key)}
                aria-label={`${multi ? `Level ${i + 1}: ` : ''}${name}, ${how}. Tap to reverse.`}
                title={`${name}: ${how} (tap to reverse)`}>
                <span>{name}</span>
                <Arrow dir={s.dir} />
              </button>
              {!isDefault && (
                <button type="button" className="ysc-x" onClick={() => onRemove(s.key)} aria-label={`Stop sorting by ${name}`} title="Remove">
                  <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                </button>
              )}
              {i < chain.length - 1 && <span className="ysc-then" aria-hidden="true">then</span>}
            </li>
          )
        })}
      </ol>
      {!isDefault && (
        <button type="button" className="ysc-reset" onClick={onReset}>Reset</button>
      )}
      {hint && chain.length < 3 && (
        <span className="ysc-hint">{isDefault ? 'Tap a column to sort by it' : 'Tap another column to sort within these'}</span>
      )}
    </div>
  )
}
