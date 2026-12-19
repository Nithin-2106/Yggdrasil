// One Top 10 slot, the same card with the same controls in the same places
// in every realm: ⋯ at the top right; on hover (or after ⋯ / a long press)
// move left and right arrows over the poster, the drag grip at the poster's
// bottom centre, and Edit / Clear under it. A mouse can drag the poster
// itself; on touch screens only the grip starts a drag, so the rail still
// scrolls. The grip also takes the arrow keys. Plus the skeleton shown
// while a Top 10 loads.
import { useState, useEffect, useRef } from 'react'
import { useDashTheme } from './dashTheme'
import { CARD_W, CARD_H, RADIUS, BUSY_BTN, shimmerBg, clickable } from './dashKit'
import { PosterBadge, ChevronIcon, MoreIcon, GripIcon, Placeholder } from './DashUI'

// adapter: the realm's Top 10 adapter (see Top10Board.jsx); the card uses
// idKey, labels.noun, cardTone, cardBadge, PosterLink and Cover.
export function Top10Card({ adapter, entry, index, onEdit, onClear, onMove, onDragStart, dragStyle, dragActive, slotRef, canMove, busy, isCompact }) {
  const { C, FONT, RANK_COLOR, Filigree, prefix, glass, panel, shade } = useDashTheme()
  const { PosterLink, Cover } = adapter
  const [hovered,     setHovered]     = useState(false)
  const [showActions, setActions]     = useState(false)
  const [confirming,  setConfirming]  = useState(false)
  const menuBtnRef = useRef(null)
  // Closing the actions also backs out of a half-done Clear
  const setShowActions = open => { setActions(open); if (!open) setConfirming(false) }
  const id        = entry[adapter.idKey]
  const isEmpty   = !id
  const tColor    = adapter.cardTone(entry, C)
  const badge     = isEmpty ? null : adapter.cardBadge(entry, isCompact)
  const rankColor = index < 3 ? RANK_COLOR[index] : index <= 5 ? C.primary : C.aurora

  const wrapperRef     = useRef(null)
  const longPressTimer = useRef(null)
  const longPressFired = useRef(false)
  const touching       = useRef(false)
  // The kind of pointer that last pressed here. Touch browsers fire a
  // made-up mouseenter after a tap, so hover only counts for a real mouse.
  const pointerType    = useRef('mouse')

  const posterW      = isCompact ? CARD_W.compact : CARD_W.full
  const posterH      = isCompact ? CARD_H.compact : CARD_H.full
  const rankFontSize = isCompact ? 112 : 160
  const actionsGap   = isCompact ? 50 : 44

  // Long press (touch) reveals the action buttons without opening the title
  const startLongPress = () => {
    if (isEmpty) return
    touching.current = true
    longPressFired.current = false
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true
      setShowActions(true)
    }, 450)
  }
  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }
  const endTouch = () => { touching.current = false; cancelLongPress() }
  // The tap that ends a long press only opens the actions, not the title
  const handlePosterClick = e => {
    if (longPressFired.current) { longPressFired.current = false; e.preventDefault() }
  }

  // Clear a pending long-press timer on unmount
  useEffect(() => () => clearTimeout(longPressTimer.current), [])

  // A tap or click elsewhere closes the actions; Escape closes them and
  // returns focus to the ⋯ button
  useEffect(() => {
    if (!showActions) return
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setActions(false); setConfirming(false)
      }
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setActions(false); setConfirming(false)
      menuBtnRef.current?.focus()
    }
    document.addEventListener('pointerdown', handleOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', handleOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [showActions])

  const moveBtn = pos => ({
    position: 'absolute', width: 44, height: 44, padding: 0, border: 'none', background: 'none',
    display: 'grid', placeItems: 'center', cursor: 'pointer', pointerEvents: 'auto',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
    ...pos,
  })
  const moveDisc = {
    width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center',
    background: C.veil, border: `1px solid ${C.borderGold}`, color: C.text,
    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
  }

  const actionBtn = (color, solid) => ({
    fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em',
    color: solid ? C.bg : color, background: solid ? color : `rgba(${glass},0.96)`,
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 14px', minHeight: isCompact ? 44 : 30, cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  })

  const posterStyle = {
    width: posterW, height: posterH, flexShrink: 0,
    position: 'relative', zIndex: 2, borderRadius: RADIUS,
    background: isEmpty ? `rgba(${panel[1]},0.6)` : C.bg,
    border: isEmpty
      ? `1px dashed ${hovered ? C.gold + 'aa' : C.borderGold}`
      : `1px solid ${hovered ? tColor + 'aa' : 'rgba(255,255,255,0.06)'}`,
    overflow: 'hidden', cursor: 'pointer',
    transform: hovered ? 'translateY(-10px)' : 'none',
    transformOrigin: 'bottom center', transition: 'transform .45s cubic-bezier(.16,1,.3,1), border-color .3s, box-shadow .3s',
    boxShadow: hovered && !isEmpty
      ? `0 24px 54px rgba(0,0,0,0.75), 0 0 30px ${rankColor}33`
      : '0 8px 22px rgba(0,0,0,0.45)',
  }

  // Edit from the menu: focus parks on ⋯ first, so it comes back there when
  // the picker closes (the menu itself disappears)
  const editFromMenu = () => { menuBtnRef.current?.focus(); setShowActions(false); onEdit() }
  // Clear takes two presses: the first asks, the second clears
  const clearFromMenu = () => {
    if (!confirming) { setConfirming(true); return }
    menuBtnRef.current?.focus()
    setShowActions(false)
    onClear()
  }

  return (
    <div
      ref={el => { wrapperRef.current = el; slotRef?.(el) }}
      className={`${prefix}-top10`}
      style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', paddingBottom: actionsGap, scrollSnapAlign: 'start', ...dragStyle }}
      onPointerDown={e => {
        pointerType.current = e.pointerType
        // With a mouse, the poster itself can be dragged to a new place
        if (!isEmpty && canMove && e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('button')) onDragStart(e, false)
      }}
      onPointerEnter={e => { if (e.pointerType === 'mouse' && !dragActive) { setHovered(true); setActions(true) } }}
      onPointerLeave={e => { if (e.pointerType === 'mouse' && !dragActive) { setHovered(false); setShowActions(false) } }}
      // A long press opens the actions, not the browser's menu; a mouse
      // right-click still gets the menu (with "Open in new tab")
      onContextMenu={isEmpty ? undefined : e => { if (touching.current) e.preventDefault() }}
      onTouchStart={startLongPress}
      onTouchEnd={endTouch}
      onTouchCancel={endTouch}
      onTouchMove={cancelLongPress}
    >
      {/* the rank numeral, carved in outline behind the poster */}
      <div aria-hidden="true" style={{
        height: posterH, display: 'flex', alignItems: 'flex-end',
        overflow: 'hidden', marginRight: isCompact ? -18 : -26, zIndex: 1,
      }}>
        <div style={{
          fontFamily: FONT.deco,
          fontSize: rankFontSize, fontWeight: 900, lineHeight: 0.86,
          color: isEmpty ? 'transparent' : `${rankColor}${hovered ? '22' : '10'}`,
          WebkitTextStroke: `2.5px ${isEmpty ? rankColor + '26' : rankColor + (hovered ? 'ee' : '88')}`,
          textShadow: hovered && !isEmpty ? `0 0 26px ${rankColor}55` : 'none',
          userSelect: 'none', transition: 'all .35s ease', letterSpacing: '-0.06em',
        }}>{index + 1}</div>
      </div>

      {isEmpty ? (
        <div
          {...clickable(onEdit, true, 'button')}
          aria-label={`Add ${adapter.labels.noun} to Top 10 slot ${index + 1}`}
          style={posterStyle}
        >
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', border: `1px solid ${C.borderGold}`, display: 'grid', placeItems: 'center', color: C.gold, fontSize: 22, opacity: hovered ? 1 : .6, transition: 'opacity .3s' }}>+</div>
            <div style={{ fontSize: 9, letterSpacing: '0.2em', fontFamily: FONT.display, color: C.textDim, textAlign: 'center', padding: '0 12px' }}>
              {isCompact ? 'TAP' : 'CLICK'} TO ADD
            </div>
          </div>
        </div>
      ) : (
        // A real link to the title; the ⋯ button below is its sibling
        <PosterLink
          entry={entry}
          onClick={handlePosterClick}
          draggable={false}
          aria-label={`${index + 1}. ${entry.title}`}
          style={posterStyle}
        >
          {entry.coverImage
            ? <Cover src={entry.coverImage} width={posterW} />
            : <Placeholder size={28} />
          }
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${shade},0.45), transparent 28%)` }} />
          {badge && <PosterBadge color={tColor} style={{ top: 8, left: 8, ...badge.style }}>{badge.text}</PosterBadge>}
          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(to top, ${rankColor}40, transparent 60%)`,
            opacity: hovered ? 1 : 0, transition: 'opacity .3s',
          }} />
          {index < 3 && (
            <div style={{ opacity: hovered ? 1 : .55, transition: 'opacity .3s' }}>
              <Filigree color={rankColor} size={isCompact ? 10 : 13} opacity={1} />
            </div>
          )}
        </PosterLink>
      )}

      {/* Visible ⋯ on every filled slot: Edit / Clear without a long press */}
      {!isEmpty && (
        <button
          ref={menuBtnRef}
          type="button"
          aria-label={`Options for ${entry.title}`}
          aria-expanded={showActions}
          // With a mouse, hovering already opened the actions — a click must
          // keep them open, not toggle them shut again. A tap toggles.
          onClick={e => { e.stopPropagation(); setShowActions(hovered && pointerType.current === 'mouse' ? true : !showActions) }}
          style={{
            position: 'absolute', top: 0, right: 0, zIndex: 11,
            width: 44, height: 44, padding: 0, border: 'none', background: 'none',
            display: 'grid', placeItems: 'center', cursor: 'pointer', color: C.text,
            transform: hovered ? 'translateY(-10px)' : 'none',
            transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
            WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          }}
        >
          <span style={{
            width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center',
            background: C.veil, border: `1px solid ${showActions ? C.gold : C.borderGold}`,
            color: showActions ? C.gold : C.text, boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
          }}>
            <MoreIcon size={15} />
          </span>
        </button>
      )}

      {/* Reorder controls over the poster: move left / right a place, and a
          grip to drag from (on phones the drag starts only here, so the
          rail still scrolls normally). The grip also takes arrow keys. */}
      {!isEmpty && canMove && (
        <div className={`${prefix}-top10-actions`} style={{
          position: 'absolute', right: 0, bottom: actionsGap, width: posterW, height: posterH,
          display: showActions ? 'block' : 'none', zIndex: 9, pointerEvents: 'none',
          transform: hovered ? 'translateY(-10px)' : 'none',
          transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
        }}>
          {index > 0 && (
            <button
              type="button"
              data-t10={`${id}-up`}
              aria-label={`Move ${entry.title} up to number ${index}`}
              onClick={e => { e.stopPropagation(); onMove(-1, 'up') }}
              style={moveBtn({ left: 0, top: '50%', marginTop: -22 })}
            ><span style={moveDisc}><ChevronIcon dir={-1} /></span></button>
          )}
          {index < 9 && (
            <button
              type="button"
              data-t10={`${id}-down`}
              aria-label={`Move ${entry.title} down to number ${index + 2}`}
              onClick={e => { e.stopPropagation(); onMove(1, 'down') }}
              style={moveBtn({ right: 0, top: '50%', marginTop: -22 })}
            ><span style={moveDisc}><ChevronIcon dir={1} /></span></button>
          )}
          <button
            type="button"
            data-t10={`${id}-grip`}
            aria-label={`Reorder ${entry.title}, number ${index + 1} of 10. Drag, or use the arrow keys.`}
            onPointerDown={e => { e.stopPropagation(); pointerType.current = e.pointerType; onDragStart(e, true) }}
            onTouchStart={e => e.stopPropagation()}
            onContextMenu={e => e.preventDefault()}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')    { e.preventDefault(); e.stopPropagation(); onMove(-1, 'grip') }
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); onMove(1, 'grip') }
            }}
            style={moveBtn({ left: '50%', bottom: 4, marginLeft: -22, cursor: dragActive ? 'grabbing' : 'grab', touchAction: 'none' })}
          ><span style={{ ...moveDisc, color: C.gold }}><GripIcon size={16} /></span></button>
        </div>
      )}

      {!isEmpty && (
        <div className={`${prefix}-top10-actions`} style={{
          position: 'absolute', bottom: 0, left: '50%',
          transform: 'translateX(-50%)', display: showActions ? 'flex' : 'none', gap: 6, zIndex: 10, whiteSpace: 'nowrap',
        }}>
          {/* Off while a new order saves, so they can't act on a slot mid-move */}
          <button type="button" disabled={busy} onClick={e => { e.stopPropagation(); editFromMenu() }} style={{ ...actionBtn(C.primary), ...(busy && BUSY_BTN) }}>Edit</button>
          <button
            type="button"
            disabled={busy}
            onClick={e => { e.stopPropagation(); clearFromMenu() }}
            aria-label={confirming ? `Confirm: clear slot ${index + 1}` : `Clear slot ${index + 1}`}
            style={{ ...actionBtn(C.red, confirming), ...(busy && BUSY_BTN) }}
          >{confirming ? 'Confirm' : 'Clear'}</button>
        </div>
      )}
    </div>
  )
}

// Skeleton mirrors the real number+poster geometry so switching regions or
// loading fresh never feels like a broken/static state.
export function Top10Skeleton({ isCompact }) {
  const { C } = useDashTheme()
  const posterW = isCompact ? CARD_W.compact : CARD_W.full
  const posterH = isCompact ? CARD_H.compact : CARD_H.full
  const rankW   = isCompact ? 48 : 64

  return (
    <div style={{ display: 'flex', gap: 6, paddingTop: 16, overflow: 'hidden' }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'flex-end', flexShrink: 0 }}>
          <div style={{ width: rankW, height: posterH * 0.6, marginRight: isCompact ? -18 : -26, zIndex: 1, borderRadius: 8, opacity: 0.5, ...shimmerBg(C) }} />
          <div style={{ width: posterW, height: posterH, position: 'relative', zIndex: 2, borderRadius: RADIUS, ...shimmerBg(C) }} />
        </div>
      ))}
    </div>
  )
}
