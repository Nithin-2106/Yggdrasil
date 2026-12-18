// Recent searches under a search field: shown while the field is focused and
// empty. ArrowDown moves into the list, Up/Down move through it, Enter runs
// one, Escape closes (a second Escape reaches the page, e.g. closes the
// phone menu). Focus leaving the field and the list closes it.
import { C, FONT } from './theme'

function ClockIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
    </svg>
  )
}

function XIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/**
 * The list itself. `inline` puts it in the page flow (the phone menu, so it
 * pushes the realm links down instead of covering them); otherwise it drops
 * down under the field, aligned to `align` ('left' | 'right').
 */
export function RecentMenu({ menu, recent, forget, clear, inline = false, align = 'left', minWidth = 260 }) {
  if (!menu.open) return null
  const remove = q => { forget(q); menu.focusInput() }
  const clearAll = () => { clear(); menu.focusInput() }

  return (
    <div
      id={menu.listId}
      role="group"
      aria-label="Recent searches"
      className="mid-recent"
      onKeyDown={menu.onListKeyDown}
      // Clicking inside keeps focus in the field (no blur, no close)
      onMouseDown={e => { if (!e.target.closest('input')) e.preventDefault() }}
      style={{
        ...(inline
          ? { position: 'relative', marginTop: 8 }
          : { position: 'absolute', top: 'calc(100% + 6px)', [align]: 0, width: '100%', minWidth, zIndex: 130 }),
        maxWidth: inline ? '100%' : 'calc(100vw - 32px)',
        boxSizing: 'border-box', padding: 6, borderRadius: 14,
        background: 'rgba(9,16,21,0.98)',
        border: `1px solid ${C.borderGold}`,
        boxShadow: inline ? 'none' : '0 18px 44px rgba(0,0,0,0.6)',
        animation: 'mid-rise .2s ease-out',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 4px 0 10px' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.24em', color: C.textDim, textTransform: 'uppercase' }}>
          Recent
        </span>
        <button
          type="button"
          onClick={clearAll}
          className="mid-recent-clear"
          style={{
            minHeight: 44, padding: '0 10px', background: 'none', border: 'none', cursor: 'pointer',
            fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: C.textMuted, borderRadius: 10,
          }}
        >Clear</button>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {recent.map(q => (
          <li key={q} style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
            <button
              type="button"
              data-recent-pick=""
              className="mid-recent-item"
              onClick={() => menu.pick(q)}
              style={{
                flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 10,
                padding: '0 10px', borderRadius: 10, border: 'none', background: 'transparent',
                color: C.text, cursor: 'pointer', textAlign: 'left',
                fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16,
              }}
            >
              <span style={{ color: C.textDim, display: 'inline-flex' }}><ClockIcon /></span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q}</span>
            </button>
            <button
              type="button"
              className="mid-recent-x"
              onClick={() => remove(q)}
              aria-label={`Remove “${q}” from recent searches`}
              style={{
                width: 44, height: 44, flexShrink: 0, display: 'grid', placeItems: 'center',
                background: 'none', border: 'none', borderRadius: 10, cursor: 'pointer', color: C.textDim, padding: 0,
              }}
            ><XIcon /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
