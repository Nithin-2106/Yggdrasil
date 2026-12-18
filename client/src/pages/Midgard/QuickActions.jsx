// "In my list" rune-chip and the ⋯ quick menu that sit on Midgard's poster
// cards (Search, Browse, Dashboard rails) and on My List rows and cards.
// The menu sets an entry's status at once (in the list) or adds the title as
// Plan to Watch / Watching (not in the list). It is a sibling of the card's
// link, never inside it, so using it never follows the link. Signed out,
// neither the chip nor the menu shows.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { C, FONT } from './theme'
import { STATUS_CONFIG, STATUSES, itemTitle, normKind } from './entryShared'
import { useMyList } from './myListStore'

// Small dark-glass chip with the status rune (and the status, when roomy).
// Decorative: the card's link names the status (cardLabel).
export function ListStatusChip({ entry, compact = false, style }) {
  if (!entry) return null
  const cfg = STATUS_CONFIG[entry.status] || { color: C.gold, rune: 'ᛗ' }
  return (
    <span aria-hidden="true" title={`In your list: ${entry.status}`} style={{
      position: 'absolute', display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: compact ? '2px 6px' : '3px 9px 3px 7px', borderRadius: 999,
      background: C.veil, border: `1px solid ${cfg.color}88`,
      boxShadow: `0 0 10px ${cfg.color}33`,
      fontFamily: FONT.display, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap',
      fontSize: compact ? 9 : 9.5, letterSpacing: '0.1em', color: cfg.color,
      maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
      ...style,
    }}>
      <span style={{ fontSize: compact ? 11 : 12, lineHeight: 1 }}>{cfg.rune}</span>
      {!compact && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.status}</span>}
    </span>
  )
}

function DotsIcon({ color }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  )
}

const MENU_W = 220

// The ⋯ button and its popover. Pass `entry` (a list entry) or `item` + `kind`
// (a TMDB list item, looked up in the list). `disc` is the visible circle;
// the hit area is always at least 44px.
export function QuickMenu({ item, entry: entryProp, kind = 'tv', disc = 28, hit = 44, style, solid = false }) {
  const list = useMyList()
  const k = entryProp ? normKind(entryProp.tmdbKind) : normKind(kind)
  const entry = entryProp || (item ? list.find(k, item.id) : null)
  const title = entry?.title || itemTitle(item)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pos, setPos] = useState(null)
  // Rendered inside .mid-root (realm focus styles, reduced motion), not clipped by rails
  const [root, setRoot] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)
  const menuId = useId()

  const close = useCallback((refocus = true) => {
    setOpen(false)
    if (refocus) btnRef.current?.focus({ preventScroll: true })
  }, [])

  // Placed under the button (or above it when there's no room), inside the viewport
  const place = useCallback(() => {
    const btn = btnRef.current
    if (!btn) return
    const r = btn.getBoundingClientRect()
    const vw = window.innerWidth, vh = window.innerHeight
    const w = Math.min(MENU_W, vw - 16)
    const left = Math.min(Math.max(8, r.right - w), vw - w - 8)
    const h = menuRef.current?.offsetHeight || 0
    let top = r.bottom + 4
    if (h && top + h > vh - 8) top = Math.max(8, r.top - 4 - h)
    setPos({ left, top, width: w, maxHeight: vh - 16 })
  }, [])

  useLayoutEffect(() => { if (open) place() }, [open, place])

  // Outside press, scrolling and resizing close it
  useEffect(() => {
    if (!open) return
    const onDown = e => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      close(false)
    }
    const onScroll = e => { if (!menuRef.current?.contains(e.target)) close(false) }
    const onResize = () => close(false)
    document.addEventListener('pointerdown', onDown, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open, close])

  // Focus the current status (or the first option) once placed
  useEffect(() => {
    if (!open || !pos) return
    const items = [...(menuRef.current?.querySelectorAll('[role^="menuitem"]') || [])]
    const target = items.find(el => el.getAttribute('aria-checked') === 'true') || items[0]
    target?.focus({ preventScroll: true })
  }, [open, pos])

  if (!list.signedIn) return null

  const options = entry
    ? STATUSES.map(s => ({ key: s, label: s, status: s, checked: entry.status === s }))
    : ['Plan to Watch', 'Watching'].map(s => ({ key: s, label: `Add as ${s}`, status: s }))

  const choose = async opt => {
    close(true)
    if (entry && opt.status === entry.status) return
    setBusy(true)
    try {
      if (entry) {
        await list.setStatus(entry, opt.status)
        list.showMessage(`“${title}” is now ${opt.status}`)
      } else {
        const saved = await list.add(item, k, opt.status)
        list.showMessage(saved ? `Added “${title}” as ${opt.status}` : `“${title}” was already in your list`)
      }
    } catch (err) {
      console.error('Midgard quick action error:', err)
      list.showMessage(err.response?.data?.message || `Couldn’t update “${title}”. Try again.`)
    } finally {
      setBusy(false)
    }
  }

  const onMenuKey = e => {
    e.stopPropagation()
    const items = [...menuRef.current.querySelectorAll('[role^="menuitem"]')]
    const i = items.indexOf(document.activeElement)
    if (e.key === 'Escape') { e.preventDefault(); close(true) }
    else if (e.key === 'Tab') { e.preventDefault(); close(true) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus() }
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="mid-qa-btn"
        aria-label={entry ? `Change status of ${title} (now ${entry.status})` : `Add ${title} to your list`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-busy={busy || undefined}
        onClick={e => {
          e.preventDefault(); e.stopPropagation()
          if (busy) return
          setRoot(e.currentTarget.closest('.mid-root') || document.body)
          setPos(null)
          setOpen(o => !o)
        }}
        onKeyDown={e => {
          e.stopPropagation()
          if (e.key === 'ArrowDown' && !open && !busy) {
            e.preventDefault()
            setRoot(e.currentTarget.closest('.mid-root') || document.body)
            setPos(null)
            setOpen(true)
          }
        }}
        onPointerDown={e => e.stopPropagation()}
        onTouchStart={e => e.stopPropagation()}
        style={{
          width: hit, height: hit, padding: 0, display: 'grid', placeItems: 'center',
          background: 'none', border: 'none', cursor: busy ? 'wait' : 'pointer', zIndex: 4,
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          ...style,
        }}
      >
        <span style={{
          width: disc, height: disc, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: solid ? 'rgba(9,16,21,0.7)' : C.veil,
          border: `1px solid ${open ? C.gold : C.borderGold}`,
          boxShadow: open ? `0 0 12px ${C.gold}55` : 'none',
          opacity: busy ? 0.55 : 1, transition: 'border-color .2s, box-shadow .2s, opacity .2s',
        }}>
          <DotsIcon color={open ? C.gold : C.text} />
        </span>
      </button>

      {open && root && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={entry ? `Status of ${title}` : `Add ${title}`}
          className="mid-qa-menu"
          onKeyDown={onMenuKey}
          onClick={e => e.stopPropagation()}
          onPointerDown={e => e.stopPropagation()}
          style={{
            position: 'fixed', zIndex: 650,
            left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: pos?.width ?? MENU_W,
            maxHeight: pos?.maxHeight, overflowY: 'auto', boxSizing: 'border-box',
            visibility: pos ? 'visible' : 'hidden',
            padding: 6, borderRadius: 14,
            background: `linear-gradient(180deg, ${C.surfaceHover}, rgba(9,16,21,0.98))`,
            border: `1px solid ${C.borderGold}`,
            boxShadow: `0 18px 48px rgba(0,0,0,0.7), 0 0 30px ${C.gold}14`,
            animation: 'mid-rise .22s cubic-bezier(.16,1,.3,1)',
          }}
        >
          <div aria-hidden="true" style={{
            padding: '6px 10px 8px', fontFamily: FONT.display, fontSize: 9, fontWeight: 700,
            letterSpacing: '0.22em', color: C.textDim, textTransform: 'uppercase',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{entry ? 'Set status' : 'Add to My List'}</div>
          {options.map(opt => {
            const cfg = STATUS_CONFIG[opt.status]
            return (
              <button
                key={opt.key}
                type="button"
                role={entry ? 'menuitemradio' : 'menuitem'}
                aria-checked={entry ? !!opt.checked : undefined}
                tabIndex={-1}
                className="mid-qa-item"
                onClick={() => choose(opt)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44,
                  padding: '0 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left',
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                  color: opt.checked ? cfg.color : C.text,
                  background: opt.checked ? `${cfg.color}18` : 'transparent',
                  border: `1px solid ${opt.checked ? cfg.color + '55' : 'transparent'}`,
                }}
              >
                <span aria-hidden="true" style={{
                  width: 22, height: 22, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  fontSize: 12, color: cfg.color, border: `1px solid ${cfg.color}55`, background: `${cfg.color}12`,
                }}>{cfg.rune}</span>
                <span style={{ flex: 1, minWidth: 0 }}>{opt.label}</span>
                {opt.checked && (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>,
        root,
      )}
    </>
  )
}
