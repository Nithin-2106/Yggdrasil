// Small shared pieces for Valhalla's pages: relative dates, the reader's own
// score colour, short empty-state hints and the recent-searches dropdown.
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from './theme'
import { ShieldEmblem } from './ornaments'
import { relativeTime, fullDate } from '../../utils/display'
import { hintActionStyle } from './uiShared'

// ── Dates ────────────────────────────────────────────────────────────────────
/** "Added 3 days ago", with the full date as a tooltip and for screen readers. */
export function RelTime({ date, prefix = '', style, className }) {
  const rel = relativeTime(date)
  if (!rel) return null
  const full = fullDate(date)
  return (
    <time dateTime={new Date(date).toISOString()} title={full} className={className} style={style}>
      {prefix}{rel}
      {full && <span className="val-sr"> ({full})</span>}
    </time>
  )
}

// ── Offline ──────────────────────────────────────────────────────────────────
function CloudWaitIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18z" />
      <path d="M12 11v3l2 1.2" />
    </svg>
  )
}

/** "Waiting to sync" on an entry changed offline that the server hasn't seen yet. */
export function PendingSyncMark({ entry, small = false, style }) {
  if (!entry?.pendingSync) return null
  return (
    <span
      title="Saved on this device. It will sync when you’re back online."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, whiteSpace: 'nowrap',
        fontFamily: FONT.story, fontStyle: 'italic', fontSize: small ? 12 : 13, lineHeight: 1.2,
        color: C.aurora, opacity: 0.9,
        ...style,
      }}
    >
      <CloudWaitIcon size={small ? 11 : 12} />
      Waiting to sync
    </span>
  )
}

/** The small note shown when the list on screen is this device's offline copy. */
export function OfflineCopyNote({ style }) {
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%',
        fontFamily: FONT.story, fontStyle: 'italic', fontSize: 13.5, lineHeight: 1.3,
        letterSpacing: 0, textTransform: 'none', color: C.textMuted,
        ...style,
      }}
    >
      <CloudWaitIcon size={13} />
      Offline copy — changes will sync
    </span>
  )
}

// ── Empty-state hint ─────────────────────────────────────────────────────────

/**
 * A short themed line plus one action: `action` is { label, to } (a link)
 * or { label, onClick } (a button).
 */
export function EmptyHint({ message, sub, action, compact = false, style }) {
  return (
    <div style={{
      padding: compact ? '36px 16px' : '52px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, ...style,
    }}>
      <ShieldEmblem size={compact ? 36 : 44} color={C.gold} strokeWidth={1} style={{ opacity: 0.5 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: compact ? 18 : 20, color: C.textMuted, maxWidth: 440, overflowWrap: 'anywhere', lineHeight: 1.4 }}>
        {message}
      </div>
      {sub && (
        <div style={{ fontFamily: FONT.story, fontSize: 15, color: C.textDim, maxWidth: 420, lineHeight: 1.4 }}>{sub}</div>
      )}
      {action && (action.to
        ? <Link to={action.to} style={{ ...hintActionStyle, marginTop: 4 }}>{action.label}</Link>
        : <button type="button" onClick={action.onClick} style={{ ...hintActionStyle, marginTop: 4 }}>{action.label}</button>
      )}
    </div>
  )
}

// ── Recent searches ──────────────────────────────────────────────────────────
function ClockIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

function XIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/** The dropdown itself. `inline` renders it in the flow (inside the phone menu). */
export function RecentSearchList({ id, recent, active, optionId, onPick, onForget, setActive, inline = false, style }) {
  const headId = useId()
  const row = {
    display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 6px 0 12px',
    borderRadius: 10, cursor: 'pointer', boxSizing: 'border-box',
  }
  return (
    <div
      // Clicks inside keep focus in the field (so blur doesn't close it first)
      onMouseDown={e => e.preventDefault()}
      style={{
        ...(inline
          ? { position: 'static', marginTop: 8 }
          : { position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: 280, maxWidth: 'calc(100vw - 32px)', zIndex: 5 }),
        background: 'rgba(16,11,8,0.98)', border: `1px solid ${C.borderGold}`, borderRadius: 14,
        boxShadow: inline ? 'none' : '0 18px 40px rgba(0,0,0,0.55)', padding: 6, boxSizing: 'border-box',
        animation: 'val-qm-in .16s ease-out', ...style,
      }}
    >
      <div id={headId} style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.24em', color: C.textDim, padding: '6px 12px 4px', textTransform: 'uppercase' }}>
        Recent searches
      </div>
      <ul id={id} role="listbox" aria-labelledby={headId} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {recent.map((q, i) => (
          <li
            key={q}
            id={optionId(i)}
            role="option"
            aria-selected={active === i}
            onClick={() => onPick(i)}
            onMouseEnter={() => setActive(i)}
            style={{ ...row, background: active === i ? 'rgba(255,255,255,0.06)' : 'transparent', color: active === i ? C.text : C.textMuted }}
          >
            <span style={{ color: C.textDim, display: 'inline-flex' }}><ClockIcon /></span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>{q}</span>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Remove "${q}" from recent searches`}
              onClick={e => { e.stopPropagation(); onForget(q) }}
              style={{ width: 36, height: 36, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'none', border: 'none', color: C.textDim, cursor: 'pointer', padding: 0 }}
            ><XIcon /></button>
          </li>
        ))}
        <li
          id={optionId(recent.length)}
          role="option"
          aria-selected={active === recent.length}
          onClick={() => onPick(recent.length)}
          onMouseEnter={() => setActive(recent.length)}
          style={{
            ...row, justifyContent: 'center', marginTop: 2, borderTop: '1px solid rgba(255,255,255,0.06)', borderRadius: '0 0 10px 10px',
            fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: active === recent.length ? C.gold : C.textDim,
            background: active === recent.length ? 'rgba(255,255,255,0.05)' : 'transparent',
          }}
        >
          Clear
        </li>
      </ul>
    </div>
  )
}
