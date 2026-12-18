// Recent searches dropdown for Alfheim's search boxes (navbar and Search
// page), shown while the box is focused and empty. Wired up by useRecentMenu.
import { C, FONT } from './theme'

function ClockIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
    </svg>
  )
}

function CrossIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/**
 * The menu itself. `inline` puts it in the page flow (the phone realm menu,
 * so it never covers the links); otherwise it hangs below the input.
 */
export function RecentMenu({ menu, inline = false, style }) {
  if (!menu.open) return null
  const { recent, forget, clear } = menu.recents
  const row = {
    display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 4px 0 12px',
    borderRadius: 10, cursor: 'pointer', boxSizing: 'border-box',
  }
  return (
    <div
      // Taps here keep focus in the input (no blur-close before the click)
      onMouseDown={e => e.preventDefault()}
      style={{
        ...(inline ? { position: 'relative', marginTop: 8 } : { position: 'absolute', top: 'calc(100% + 8px)', left: 0, right: 0, zIndex: 20 }),
        minWidth: inline ? 0 : 240, boxSizing: 'border-box',
        background: 'rgba(9,14,28,0.98)', border: `1px solid ${C.borderGold}`, borderRadius: 14,
        boxShadow: inline ? 'none' : '0 18px 44px rgba(0,0,0,0.55)',
        padding: 6, textAlign: 'left',
        ...style,
      }}
    >
      <style>{`
        .alf-recent-opt:hover, .alf-recent-opt[aria-selected="true"] { background: ${C.primarySoft}; color: ${C.text}; }
        .alf-recent-x:hover, .alf-recent-x:focus-visible { color: ${C.red}; background: ${C.redSoft}; }
        .alf-recent-clear:hover, .alf-recent-clear:focus-visible { color: ${C.gold}; }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '2px 4px 4px 12px' }}>
        <span id={`${menu.listId}-label`} style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.24em', color: C.gold, textTransform: 'uppercase' }}>
          Recent searches
        </span>
        <button
          type="button"
          className="alf-recent-clear"
          onClick={() => clear()}
          style={{
            minHeight: 44, minWidth: 44, padding: '0 10px', background: 'none', border: 'none', borderRadius: 8,
            fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: C.textMuted, cursor: 'pointer',
          }}
        >Clear</button>
      </div>
      <ul role="listbox" id={menu.listId} aria-labelledby={`${menu.listId}-label`} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {recent.map((q, i) => (
          <li
            key={q}
            id={menu.optionId(i)}
            role="option"
            aria-selected={i === menu.idx}
            className="alf-recent-opt"
            onClick={() => menu.pick(q)}
            style={{ ...row, color: C.textMuted }}
          >
            <span style={{ color: C.textDim, display: 'inline-flex' }}><ClockIcon size={14} /></span>
            <span style={{
              flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16,
            }}>{q}</span>
            {/* Mouse/touch remove; from the keyboard, Delete removes the highlighted one */}
            <button
              type="button"
              tabIndex={-1}
              className="alf-recent-x"
              aria-label={`Remove ${q} from recent searches`}
              onClick={e => { e.stopPropagation(); forget(q) }}
              style={{
                width: 44, height: 44, flexShrink: 0, borderRadius: 10, padding: 0,
                display: 'grid', placeItems: 'center',
                background: 'none', border: 'none', color: C.textDim, cursor: 'pointer',
              }}
            ><CrossIcon size={12} /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
