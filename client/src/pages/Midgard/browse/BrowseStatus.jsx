// client/src/pages/Midgard/browse/BrowseStatus.jsx
// Everything around the grid that reports how loading went: errors with
// Retry, the empty state, "Show more", the end of the results and the
// "Back to top" button.
import { useState, useEffect } from 'react'
import { C, FONT } from '../theme'
import { SerpentEmblem, Filigree, RuneStone } from '../ornaments'
import { TOP_BUTTON_AFTER } from './browseConfig'
import { tinyLabel } from './styles'

// ── Load failure with Retry ───────────────────────────────────────────────────
export function BrowseError({ text, detail, onRetry, isCompact, compact = false, busy = false }) {
  return (
    <div role="alert" style={{
      position: 'relative', borderRadius: 16,
      padding: compact ? '18px 20px 8px' : isCompact ? '40px 20px' : '56px 24px', textAlign: 'center',
      background: compact ? 'transparent' : 'linear-gradient(180deg, rgba(21,35,46,0.5), rgba(14,24,32,0.4))',
      border: compact ? 'none' : `1px solid ${C.red}33`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
    }}>
      {!compact && <Filigree color={C.red} size={12} opacity={0.4} />}
      {!compact && <RuneStone rune="ᚺ" color={C.red} size={isCompact ? 34 : 40} />}
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 17 : 19, color: C.textMuted, lineHeight: 1.4 }}>
        {text}
      </div>
      {detail && (
        <div style={{ fontSize: 12.5, color: C.textDim, maxWidth: 420, lineHeight: 1.5 }}>{detail}</div>
      )}
      <button type="button" onClick={onRetry} disabled={busy} style={{
        fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none', borderRadius: 999,
        padding: '0 28px', minHeight: 44, cursor: busy ? 'wait' : 'pointer', boxShadow: `0 0 18px ${C.gold}2e`,
        opacity: busy ? 0.7 : 1,
      }}>{busy ? 'Retrying…' : 'Retry'}</button>
    </div>
  )
}

export function Spinner({ size = 14 }) {
  return (
    <svg className="mid-br-spin" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.4" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

// "Back to top", once the page has scrolled well down (phones too). Focus
// goes to the top of the page so keyboard users land there as well.
export function BackToTop({ targetRef, isCompact }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => {
      if (frame) return
      frame = requestAnimationFrame(() => { frame = 0; setShow(window.scrollY > TOP_BUTTON_AFTER) })
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => { window.removeEventListener('scroll', check); cancelAnimationFrame(frame) }
  }, [])
  const goTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    targetRef.current?.focus({ preventScroll: true })
  }
  const size = isCompact ? 48 : 46
  return (
    <button
      type="button"
      onClick={goTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className="mid-br-top"
      style={{
        position: 'fixed', zIndex: 600,
        left: 'max(16px, env(safe-area-inset-left, 0px))',
        bottom: 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 12px))',
        width: size, height: size, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center', cursor: 'pointer',
        color: C.gold, background: 'rgba(9,16,21,0.88)',
        border: `1px solid ${C.gold}66`,
        boxShadow: `0 10px 28px rgba(0,0,0,0.5), 0 0 18px ${C.gold}22`,
        opacity: show ? 1 : 0, transform: show ? 'none' : 'translateY(12px)',
        pointerEvents: show ? 'auto' : 'none',
        transition: 'opacity .25s ease, transform .3s cubic-bezier(.16,1,.3,1)',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
      </svg>
    </button>
  )
}

export function EmptyResults({ noun, filtersOn, clearFilters, isCompact }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
      background: 'linear-gradient(180deg, rgba(21,35,46,0.5), rgba(14,24,32,0.4))',
      border: `1px dashed ${C.borderGold}`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
    }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      <SerpentEmblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
        No sagas wash ashore from these waters.
      </div>
      <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em', flexShrink: 1 }}>
        No {noun} match these filters
      </div>
      {filtersOn && (
        <button type="button" onClick={clearFilters} style={{
          fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}66`, borderRadius: 999,
          padding: '0 24px', minHeight: 44, cursor: 'pointer',
        }}>Clear filters</button>
      )}
    </div>
  )
}

export function ShowMore({ more, onShowMore, noun, count, isCompact }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0 56px' }}>
      <button
        type="button"
        className="mid-br-more"
        onClick={onShowMore}
        disabled={more === 'loading'}
        aria-busy={more === 'loading'}
        style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          minHeight: 48, minWidth: isCompact ? '100%' : 260, padding: '0 28px', boxSizing: 'border-box',
          borderRadius: 999, cursor: more === 'loading' ? 'wait' : 'pointer',
          fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: C.gold,
          background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}24, transparent 65%), rgba(9,16,21,0.75)`,
          border: `1px solid ${C.gold}66`,
          boxShadow: `0 0 18px ${C.gold}1c, inset 0 1px 0 rgba(255,255,255,0.05)`,
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
        }}
      >
        {more === 'loading' ? <><Spinner /> Loading…</> : <>Show more {noun}</>}
      </button>
      <span style={{ fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em' }}>
        Showing {count.toLocaleString()}
      </span>
    </div>
  )
}

export function EndOfResults() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      padding: '28px 0 64px', textAlign: 'center',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
        <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
        <SerpentEmblem size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
        <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
        End of the Realm, where the serpent’s sea begins.
      </div>
    </div>
  )
}
