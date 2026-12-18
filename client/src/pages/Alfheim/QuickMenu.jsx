// Quick list actions on poster cards and My List rows: a small ⋯ button that
// opens a compact menu. For a title already in the list it sets the status
// (saved at once); otherwise it adds the title as Plan to Watch or Watching.
// Also the "in my list" rune chip that sits on poster cards.
//
// The button is always a sibling of the card's link, never inside it, so
// using it never opens the title. The menu is drawn in the realm root with
// fixed positioning, so scrolling rails and clipped cards can't cut it off.
import { useEffect, useLayoutEffect, useRef, useState, useId } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { C, FONT } from './theme'
import { STATUS_CONFIG, STATUSES } from './entryShared'
import {
  useAnimeList, useListStatus, setEntryStatus, addEntry, fieldsFromMedia, showUndo, removeEntryLocal,
} from './listStore'

const API = '/api/media/anime'
const SHORT_STATUS = { 'Plan to Watch': 'Planned' }

export function DotsIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  )
}

function CheckIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function PlusIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

/** Small rune chip on a poster: "ᚹ Watching". Renders nothing when not in the list. */
export function InListChip({ anilistId, compact = false, style }) {
  const status = useListStatus(anilistId)
  if (!status) return null
  const cfg = STATUS_CONFIG[status] || { color: C.primary, rune: 'ᚨ' }
  const label = compact ? (SHORT_STATUS[status] || status) : status
  return (
    <span
      title={`In your list: ${status}`}
      style={{
        position: 'absolute', zIndex: 2,
        display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: 'calc(100% - 16px)', boxSizing: 'border-box',
        padding: compact ? '2px 7px 2px 5px' : '3px 9px 3px 6px', borderRadius: 999,
        background: C.veil, border: `1px solid ${cfg.color}88`,
        boxShadow: `0 0 12px ${cfg.color}33`,
        fontFamily: FONT.display, fontWeight: 600, fontSize: compact ? 8 : 9, letterSpacing: '0.1em',
        color: cfg.color, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        textTransform: 'uppercase', pointerEvents: 'none',
        ...style,
      }}
    >
      <span aria-hidden="true" style={{
        width: compact ? 13 : 15, height: compact ? 13 : 15, flexShrink: 0, display: 'inline-grid', placeItems: 'center',
        borderRadius: 3, transform: 'rotate(45deg)', border: `1px solid ${cfg.color}99`, background: `${cfg.color}1f`,
      }}>
        <span style={{ transform: 'rotate(-45deg)', fontSize: compact ? 8 : 9, lineHeight: 1 }}>{cfg.rune}</span>
      </span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </span>
  )
}

/**
 * The ⋯ button and its menu.
 *   media: AniList card data (for cards outside the list), or
 *   entry: a list entry (My List rows)
 * Hidden for signed-out users, and on cards until the list has loaded.
 */
export default function QuickMenu({ media, entry: entryProp, style, visual = 28, tone = 'veil' }) {
  const { signedIn, status, byAnilistId, entries } = useAnimeList()
  const [open, setOpen] = useState(null) // the realm root the menu is drawn in
  const btnRef  = useRef(null)
  const menuRef = useRef(null)
  const menuId  = useId()

  const anilistId = media?.id ?? entryProp?.anilistId ?? null
  const entry = entryProp
    ? (entries.find(e => e._id === entryProp._id) || entryProp)
    : (status === 'ready' && anilistId != null ? byAnilistId.get(Number(anilistId)) || null : null)
  const title = entry?.title || fieldsFromMediaSafe(media).title || 'this title'

  const close = (refocus = true) => {
    setOpen(null)
    if (refocus) btnRef.current?.focus({ preventScroll: true })
  }

  // Place the menu next to the button (below, or above when there's no room)
  // and move focus into it
  useLayoutEffect(() => {
    if (!open) return
    const btn = btnRef.current, menu = menuRef.current
    if (!btn || !menu) return
    const r  = btn.getBoundingClientRect()
    const vw = document.documentElement.clientWidth || window.innerWidth
    const vh = window.innerHeight
    const mw = menu.offsetWidth, mh = menu.offsetHeight
    const left = Math.max(8, Math.min(r.right - mw, vw - mw - 8))
    let top = r.bottom + 4
    if (top + mh > vh - 8 && r.top - mh - 4 >= 8) top = r.top - mh - 4
    menu.style.left = `${left}px`
    menu.style.top  = `${Math.max(8, top)}px`
    menu.style.visibility = 'visible'
    const items = [...menu.querySelectorAll('[role^="menuitem"]')]
    ;(items.find(i => i.getAttribute('aria-checked') === 'true') || items[0])?.focus({ preventScroll: true })
  }, [open])

  // A press elsewhere, scrolling or resizing closes it
  useEffect(() => {
    if (!open) return
    const outside = e => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      setOpen(null)
    }
    const dismiss = e => { if (!menuRef.current?.contains(e.target)) setOpen(null) }
    const onResize = () => setOpen(null)
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  if (!signedIn) return null
  if (!entryProp && status !== 'ready') return null

  const toggle = e => {
    e.preventDefault(); e.stopPropagation()
    if (open) { close(false); return }
    setOpen(btnRef.current?.closest('.alf-root') || document.body)
  }

  const chooseStatus = s => {
    close()
    if (!entry || entry.status === s) return
    setEntryStatus(entry, s).catch(err => {
      console.error('Quick status error:', err)
      showUndo(`Couldn’t change “${entry.title}” to ${s}. Try again.`)
    })
  }

  const add = s => {
    close()
    if (!media) return
    const fields = fieldsFromMedia(media)
    addEntry(fields, s)
      .then(created => {
        if (!created?._id) return
        showUndo(`Added “${fields.title}” as ${s}`, async () => {
          await axios.delete(`${API}/${created._id}`)
          removeEntryLocal(created._id)
        })
      })
      .catch(err => {
        console.error('Quick add error:', err)
        showUndo(`Couldn’t add “${fields.title}”. Try again.`)
      })
  }

  const onMenuKey = e => {
    e.stopPropagation()
    const items = [...menuRef.current.querySelectorAll('[role^="menuitem"]')]
    const i = items.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus() }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close() }
  }

  const itemStyle = (color, checked) => ({
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 44,
    padding: '0 12px 0 10px', borderRadius: 10, boxSizing: 'border-box',
    background: checked ? `${color}1a` : 'transparent',
    border: `1px solid ${checked ? color + '55' : 'transparent'}`,
    color: checked ? color : C.text, textAlign: 'left', cursor: 'pointer',
    fontFamily: FONT.display, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.1em',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })

  const rune = (r, color) => (
    <span aria-hidden="true" style={{
      width: 22, height: 22, flexShrink: 0, display: 'inline-grid', placeItems: 'center',
      fontSize: 12, color, border: `1px solid ${color}66`, borderRadius: 6, background: `${color}14`,
    }}>{r}</span>
  )

  const menu = open && createPortal(
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-label={entry ? `Status of ${title}` : `Add ${title} to your list`}
      className="alf-quickmenu"
      onKeyDown={onMenuKey}
      onClick={e => e.stopPropagation()}
      style={{
        position: 'fixed', top: 0, left: 0, zIndex: 700, visibility: 'hidden',
        width: 224, maxWidth: 'calc(100vw - 16px)', boxSizing: 'border-box', padding: 6,
        borderRadius: 14,
        background: 'linear-gradient(180deg, rgba(21,32,57,0.98), rgba(10,16,30,0.98))',
        border: `1px solid ${C.borderGold}`,
        boxShadow: `0 18px 44px rgba(0,0,0,0.6), 0 0 26px ${C.gold}14`,
        animation: 'fadeIn .18s ease-out',
      }}
    >
      <div aria-hidden="true" style={{
        padding: '6px 10px 8px', fontFamily: FONT.display, fontSize: 9, letterSpacing: '0.26em',
        color: C.gold, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>
        {entry ? 'Set status' : 'Add to my list'}
      </div>
      {entry
        ? STATUSES.map(s => {
            const cfg = STATUS_CONFIG[s]
            const checked = entry.status === s
            return (
              <button
                key={s} type="button" role="menuitemradio" aria-checked={checked}
                onClick={() => chooseStatus(s)}
                style={itemStyle(cfg.color, checked)}
              >
                {rune(cfg.rune, cfg.color)}
                <span style={{ flex: 1 }}>{s}</span>
                {checked && <CheckIcon />}
              </button>
            )
          })
        : ['Plan to Watch', 'Watching'].map(s => {
            const cfg = STATUS_CONFIG[s]
            return (
              <button key={s} type="button" role="menuitem" onClick={() => add(s)} style={itemStyle(cfg.color, false)}>
                {rune(cfg.rune, cfg.color)}
                <span style={{ flex: 1 }}>Add as {s}</span>
                <span style={{ color: cfg.color, display: 'inline-flex' }}><PlusIcon /></span>
              </button>
            )
          })
      }
    </div>,
    open,
  )

  const veil = tone === 'veil'
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={entry ? `Change status of ${title} (now ${entry.status})` : `Add ${title} to your list`}
        aria-haspopup="menu"
        aria-expanded={!!open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
        onKeyDown={e => {
          e.stopPropagation()
          if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(btnRef.current?.closest('.alf-root') || document.body) }
        }}
        onPointerDown={e => e.stopPropagation()}
        onTouchStart={e => e.stopPropagation()}
        className="alf-quickbtn"
        style={{
          width: 44, height: 44, padding: 0, border: 'none', background: 'none', flexShrink: 0,
          display: 'grid', placeItems: 'center', cursor: 'pointer', color: C.text, zIndex: 4,
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          ...style,
        }}
      >
        <span style={{
          width: visual, height: visual, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: veil ? C.veil : 'rgba(10,17,32,0.7)',
          border: `1px solid ${open ? C.gold : C.borderGold}`,
          color: open ? C.gold : C.text,
          boxShadow: veil ? '0 4px 12px rgba(0,0,0,0.5)' : 'none',
          transition: 'border-color .2s, color .2s',
        }}>
          <DotsIcon size={Math.round(visual * 0.54)} />
        </span>
      </button>
      {menu}
    </>
  )
}

function fieldsFromMediaSafe(media) {
  try { return media ? fieldsFromMedia(media) : {} } catch { return {} }
}
