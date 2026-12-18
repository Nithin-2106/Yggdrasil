// Pieces shared by Valhalla's poster cards and list rows: the "in my list"
// rune chip, the "N behind" chip, and the ⋯ quick menu (set status, or add
// a title not in the list yet). The menu is a sibling of the card's link,
// never inside it, so using it never opens the Info page.
import { useState, useRef, useEffect, useLayoutEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import { STATUS_CONFIG } from './entryStatus'
import { useCachedList } from './listCache'
import { STATUSES, setEntryStatus, addFromMedia } from './listActions'

// ── Chips ────────────────────────────────────────────────────────────────────
/** Status rune chip for a poster whose title is already in the list. */
export function InListChip({ status, isCompact, style }) {
  const cfg = STATUS_CONFIG[status]
  if (!cfg) return null
  return (
    <span
      title={`In your list: ${status}`}
      style={{
        position: 'absolute', zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 4,
        maxWidth: 'calc(100% - 16px)', boxSizing: 'border-box',
        padding: isCompact ? '2px 7px' : '3px 8px', borderRadius: 999,
        background: C.veil, border: `1px solid ${cfg.color}88`,
        boxShadow: `0 0 10px ${cfg.color}33`,
        fontFamily: FONT.display, fontWeight: 700, lineHeight: 1.3,
        fontSize: isCompact ? 8 : 9, letterSpacing: '0.1em', color: cfg.color,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        ...style,
      }}
    >
      <span aria-hidden="true" style={{ fontSize: isCompact ? 10 : 11, lineHeight: 1 }}>{cfg.rune}</span>
      <span className="val-sr">In my list: </span>
      {status.toUpperCase()}
    </span>
  )
}

/** "12 behind" / "Caught up" for a Reading entry; nothing when unknown. */
export function BehindChip({ behind, small, style }) {
  if (behind == null) return null
  const caught = behind === 0
  const color = caught ? C.green : C.primary
  return (
    <span
      title={caught ? 'You have read the latest released chapter' : `${behind} released chapter${behind === 1 ? '' : 's'} still to read`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
        padding: small ? '2px 8px' : '3px 10px', borderRadius: 999,
        border: `1px solid ${color}55`, background: `${color}14`, color,
        fontFamily: FONT.display, fontSize: small ? 9.5 : 10.5, fontWeight: 700, letterSpacing: '0.08em',
        whiteSpace: 'nowrap', lineHeight: 1.4,
        ...style,
      }}
    >
      <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {caught ? <path d="M5 12.5l4.5 4.5L19 7" /> : <path d="M12 4v12M6 11l6 6 6-6M5 20h14" />}
      </svg>
      {caught ? 'Caught up' : `${behind} behind`}
    </span>
  )
}

// ── ⋯ quick menu ─────────────────────────────────────────────────────────────
function MoreIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" />
    </svg>
  )
}

const MENU_W = 216

/**
 * The ⋯ button and its popover. Pass `entry` (the reader's list entry, or
 * null) and, for titles that may not be in the list, `media` (the AniList
 * item used to add it). Hidden when signed out or before the list loads.
 * `ring` sizes the visible circle; the button itself is always 44×44.
 */
export function QuickMenu({ entry, media, title, ring = 28, style, buttonStyle }) {
  const { user } = useAuth()
  const list = useCachedList(user)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pos, setPos] = useState(null)
  const btnRef  = useRef(null)
  const menuRef = useRef(null)
  const menuId  = useId()

  const name = title || entry?.title || ''
  const canAdd = !entry && !!media

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) btnRef.current?.focus({ preventScroll: true })
  }

  // Placed under the button (above it if there's no room below), kept on
  // screen at any width
  useLayoutEffect(() => {
    if (!open) return
    const b = btnRef.current?.getBoundingClientRect()
    const m = menuRef.current
    if (!b || !m) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    const w = Math.min(MENU_W, vw - 16)
    const h = m.offsetHeight
    const left = Math.max(8, Math.min(b.right - w, vw - w - 8))
    const below = b.bottom + 4
    const top = below + h > vh - 8 && b.top - h - 4 > 8 ? b.top - h - 4 : Math.max(8, Math.min(below, vh - h - 8))
    setPos({ left, top, width: w })
  }, [open])

  // Focus goes to the current status (or the first option) on open; a
  // click elsewhere, a scroll or a resize closes the menu
  useEffect(() => {
    if (!open || !pos) return
    const items = [...(menuRef.current?.querySelectorAll('[role^="menuitem"]') || [])]
    ;(items.find(el => el.getAttribute('aria-checked') === 'true') || items[0])?.focus({ preventScroll: true })
  }, [open, pos])

  useEffect(() => {
    if (!open) return
    const onDown = e => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onMove = e => { if (!menuRef.current?.contains(e.target)) setOpen(false) }
    const onResize = () => setOpen(false)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  if (!user || !list || (!entry && !media)) return null

  // One handler for every option: the option's status is on its button
  const onPick = async (e) => {
    const status = e.currentTarget.dataset.status
    if (busy || !status) return
    setBusy(true)
    close()
    try {
      if (canAdd) await addFromMedia(media, status, user)
      else await setEntryStatus(entry, status)
    } finally {
      setBusy(false)
    }
  }

  const onMenuKey = e => {
    const items = [...menuRef.current.querySelectorAll('[role^="menuitem"]')]
    const i = items.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'Tab') { e.preventDefault(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus() }
  }

  const stop = e => e.stopPropagation()

  const itemStyle = (color, active) => ({
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44,
    padding: '0 12px', boxSizing: 'border-box', borderRadius: 10, textAlign: 'left',
    background: active ? `${color}1f` : 'transparent',
    border: `1px solid ${active ? color + '66' : 'transparent'}`,
    color: active ? color : C.text, cursor: 'pointer',
    fontFamily: FONT.display, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.08em',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })

  const menu = open && createPortal(
    <div className="val-root val-qm-layer" onClick={stop} onKeyDown={stop}>
      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={canAdd ? `Add ${name} to your list` : `Set status for ${name}`}
        onKeyDown={onMenuKey}
        style={{
          position: 'fixed', zIndex: 1100,
          left: pos?.left ?? -9999, top: pos?.top ?? 0, width: pos?.width ?? MENU_W,
          visibility: pos ? 'visible' : 'hidden',
          padding: 6, boxSizing: 'border-box', borderRadius: 14,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface})`,
          border: `1px solid ${C.borderGold}`,
          boxShadow: `0 18px 50px rgba(0,0,0,0.7), 0 0 30px ${C.gold}14`,
          animation: 'val-qm-in .18s ease-out',
        }}
      >
        <div aria-hidden="true" style={{
          padding: '6px 10px 8px', fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700,
          letterSpacing: '0.22em', color: C.textDim, textTransform: 'uppercase',
        }}>{canAdd ? 'Add to My List' : 'Set status'}</div>
        {canAdd ? (
          ['Plan to Read', 'Reading'].map(s => {
            const cfg = STATUS_CONFIG[s]
            return (
              <button key={s} type="button" role="menuitem" style={itemStyle(cfg.color, false)}
                data-status={s} onClick={onPick}>
                <span aria-hidden="true" style={{ color: cfg.color, width: 16, textAlign: 'center', fontSize: 14 }}>{cfg.rune}</span>
                Add as {s}
              </button>
            )
          })
        ) : (
          STATUSES.map(s => {
            const cfg = STATUS_CONFIG[s]
            const active = entry.status === s
            return (
              <button key={s} type="button" role="menuitemradio" aria-checked={active} style={itemStyle(cfg.color, active)}
                data-status={s} onClick={onPick}>
                <span aria-hidden="true" style={{ color: cfg.color, width: 16, textAlign: 'center', fontSize: 14 }}>{cfg.rune}</span>
                <span style={{ flex: 1 }}>{s}</span>
                {active && (
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7" />
                  </svg>
                )}
              </button>
            )
          })
        )}
      </div>
    </div>,
    document.body,
  )

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="val-qm-btn"
        aria-label={canAdd ? `Add ${name} to your list` : `Change status of ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-busy={busy || undefined}
        onClick={e => { e.stopPropagation(); e.preventDefault(); if (busy) return; if (open) close(); else { setPos(null); setOpen(true) } }}
        onPointerDown={stop}
        onKeyDown={e => {
          e.stopPropagation()
          if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setPos(null); setOpen(true) }
        }}
        style={{
          position: 'absolute', zIndex: 4, width: 44, height: 44, padding: 0,
          display: 'grid', placeItems: 'center', background: 'none', border: 'none',
          cursor: busy ? 'wait' : 'pointer', color: open ? C.gold : C.text,
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          ...style, ...buttonStyle,
        }}
      >
        <span style={{
          width: ring, height: ring, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: C.veil, border: `1px solid ${open ? C.gold : C.borderGold}`,
          boxShadow: '0 4px 12px rgba(0,0,0,0.45)', opacity: busy ? 0.6 : 1,
        }}>
          <MoreIcon size={Math.round(ring * 0.54)} />
        </span>
      </button>
      {menu}
    </>
  )
}
