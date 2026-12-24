// The building blocks every realm Dashboard is made of: poster badges,
// section headers, the horizontal rails, loading cards and stat cards.
// Colours and ornaments come from the realm's theme (see dashTheme.js).
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import Counter from '../Counter'
import { useDashTheme } from './dashTheme'
import { CARD_W, CARD_H, RADIUS, shimmerBg } from './dashKit'
import { useRailArrowTop } from './railArrows'

// Stand-in for a poster without art: the realm's emblem on a soft glow
export function Placeholder({ size = 30 }) {
  const { C, Emblem } = useDashTheme()
  return (
    <div style={{
      width: '100%', height: '100%', display: 'grid', placeItems: 'center',
      background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
    }}>
      <Emblem size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

// Small dark-glass badge that sits on posters.
export function PosterBadge({ color, children, style }) {
  const { C, FONT } = useDashTheme()
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.14em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

// Title + optional right-side content, always on one row (wraps only if the
// viewport is genuinely too narrow) so region tabs / refresh buttons sit
// next to the title on mobile instead of stacking below it.
export function SectionHeader({ title, rune, count, right, isCompact }) {
  const { C, FONT, RuneStone, KnotRule } = useDashTheme()
  return (
    <div style={{ marginBottom: isCompact ? 14 : 20 }}>
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: right ? 'space-between' : 'flex-start',
        flexWrap: 'wrap', gap: isCompact ? 10 : 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />
          <h2 style={{
            fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
            letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
            textTransform: 'uppercase',
            whiteSpace: isCompact ? 'normal' : 'nowrap', minWidth: 0, // "Trending Manhwa & Manhua" needs two lines on a phone
          }}>{title}</h2>
          {count > 0 && (
            <span style={{
              fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {/* A See all link that wraps under a long title keeps to the right */}
        {right && <div style={right.type === SeeAllLink ? { marginLeft: 'auto' } : undefined}>{right}</div>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

// "See all ›" in a section header's right side: a pill link to the fuller
// list the row is a taste of (Archive, Oracle, My List)
export function SeeAllLink({ to, label }) {
  const { C, FONT, glass } = useDashTheme()
  // A finger needs the bigger target, whatever the screen width
  const [coarse] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches)
  const [hover, setHover] = useState(false)
  return (
    <Link
      to={to}
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: coarse ? 44 : 36, padding: '0 12px',
        borderRadius: 999, fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.18em',
        textTransform: 'uppercase', whiteSpace: 'nowrap', textDecoration: 'none', color: C.primary,
        border: `1px solid ${hover ? C.primary : C.primary + '40'}`, background: `rgba(${glass},0.6)`,
        transition: 'border-color .2s ease', boxSizing: 'border-box',
      }}
    >See all <ChevronIcon dir={1} size={11} /></Link>
  )
}

export function ChevronIcon({ dir, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// Six-dot grip: "this can be dragged"
export function GripIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.7" /><circle cx="15" cy="6" r="1.7" />
      <circle cx="9" cy="12" r="1.7" /><circle cx="15" cy="12" r="1.7" />
      <circle cx="9" cy="18" r="1.7" /><circle cx="15" cy="18" r="1.7" />
    </svg>
  )
}

// ── Loading placeholders ─────────────────────────────────────────────────────
export function SkeletonCard({ isCompact }) {
  const { C } = useDashTheme()
  const w = isCompact ? CARD_W.compact : CARD_W.full
  const h = isCompact ? CARD_H.compact : CARD_H.full
  return (
    <div style={{ flexShrink: 0, width: w, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ width: w, height: h, borderRadius: RADIUS, ...shimmerBg(C) }} />
      <div style={{ height: 12, width: '80%', background: C.surface, borderRadius: 4 }} />
      <div style={{ height: 10, width: '50%', background: C.surface, borderRadius: 4 }} />
    </div>
  )
}

// A rail's worth of skeleton cards
export function RailSkeleton({ isCompact, count }) {
  return (
    <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
      {Array.from({ length: count ?? (isCompact ? 4 : 7) }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
    </div>
  )
}

// ── Horizontal scroll container with arrow buttons ────────────────────────────
// How far each rail was scrolled, for this tab, so Back from an Info page
// lands on the same posters (realms whose theme sets `railMemory`).
function readRailScroll(key) {
  if (!key) return 0
  try { return Number(window.sessionStorage.getItem(key)) || 0 } catch { return 0 }
}
function writeRailScroll(key, left) {
  if (!key) return
  try { window.sessionStorage.setItem(key, String(Math.round(left))) } catch { /* storage blocked */ }
}

// `memoryKey` names the rail for the scroll memory above; the saved spot is
// restored as soon as the rail's items are wide enough to reach it.
export function HorizontalScroll({
  children, isCompact, memoryKey,
  scrollAmount = 540, gap = '16px', paddingTop = '14px', paddingBottom = '14px',
}) {
  const { C, glass, railMemory } = useDashTheme()
  const storeKey = railMemory && memoryKey ? `${railMemory}${memoryKey}` : null
  const ref = useRef(null)
  const pending = useRef(null)
  const [canLeft,  setCanLeft]  = useState(false)
  const [canRight, setCanRight] = useState(false)
  // Level with the middle of the posters (see railArrows.js)
  const arrowTop = useRailArrowTop(ref)

  const check = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (pending.current === null) pending.current = readRailScroll(storeKey)
    const want = pending.current
    if (want > 0 && el.scrollWidth - el.clientWidth >= want) {
      el.scrollLeft = want
      pending.current = 0
    }
    setCanLeft(el.scrollLeft > 8)
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8)
  }, [storeKey])

  // A scroll by the reader replaces any spot still waiting to be restored
  const onScroll = () => {
    const el = ref.current
    if (!el) return
    if (pending.current && Math.abs(el.scrollLeft - pending.current) > 2) pending.current = 0
    if (!pending.current) writeRailScroll(storeKey, el.scrollLeft)
    check()
  }

  // Runs on mount and whenever content changes size, so the arrows never
  // linger (or fail to appear) between scroll events.
  useEffect(() => {
    check()
    const el = ref.current
    if (!el) return
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null
    ro?.observe(el)
    // Re-check when the rail's items change (scrollWidth changes, el size doesn't)
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(check) : null
    mo?.observe(el, { childList: true })
    window.addEventListener('resize', check)
    return () => {
      ro?.disconnect()
      mo?.disconnect()
      window.removeEventListener('resize', check)
    }
  }, [check])

  const scroll = dir => ref.current?.scrollBy({ left: dir * scrollAmount, behavior: 'smooth' })

  // Arrows are desktop-only; on mobile the strip is swipeable directly.
  const showArrows = !isCompact

  const arrow = side => ({
    position: 'absolute', top: arrowTop, [side]: 6, transform: 'translateY(-50%)', zIndex: 10,
    width: 40, height: 40, borderRadius: '50%',
    background: `rgba(${glass},0.92)`,
    border: `1px solid ${C.borderGold}`, color: C.gold,
    cursor: 'pointer', display: 'grid', placeItems: 'center',
    boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
    transition: 'border-color .2s ease, color .2s ease, box-shadow .2s ease',
  })
  const hoverOn  = e => { e.currentTarget.style.borderColor = C.gold; e.currentTarget.style.boxShadow = `0 0 18px ${C.gold}44` }
  const hoverOff = e => { e.currentTarget.style.borderColor = C.borderGold; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.6)' }

  return (
    <div style={{ position: 'relative', overflow: 'visible' }}>
      {showArrows && canLeft && (
        <button onClick={() => scroll(-1)} aria-label="Scroll left" style={arrow('left')} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <ChevronIcon dir={-1} />
        </button>
      )}
      <div
        ref={ref} onScroll={onScroll} className="hide-scroll"
        style={{
          display: 'flex', gap, overflowX: 'auto', overflowY: 'hidden',
          paddingBottom, paddingTop, paddingLeft: 2, paddingRight: 2,
          width: '100%', boxSizing: 'border-box',
          scrollbarWidth: 'none', msOverflowStyle: 'none',
          scrollSnapType: isCompact ? 'x proximity' : 'none',
        }}
      >
        {children}
      </div>
      {showArrows && canRight && (
        <button onClick={() => scroll(1)} aria-label="Scroll right" style={arrow('right')} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <ChevronIcon dir={1} />
        </button>
      )}
    </div>
  )
}

// ── Stats ─────────────────────────────────────────────────────────────────────
// The row of stat cards at the top of every Dashboard
export function StatsGrid({ isCompact, children }) {
  const { prefix } = useDashTheme()
  return (
    <div className={`${prefix}-section`} style={{ display: 'grid', gridTemplateColumns: isCompact ? 'repeat(3, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 40 : 60 }}>
      {children}
    </div>
  )
}

export function StatCard({ label, value, color, rune, isCompact, wide = false, loading = false }) {
  const { C, FONT, Filigree, RuneStone, panel, statMemory } = useDashTheme()
  // Rolls from the number shown last time this visit, not from 0
  const memoryKey = `${statMemory}${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const [hovered, setHovered] = useState(false)
  const isNumeric = typeof value === 'number' ||
    (typeof value === 'string' && !isNaN(parseFloat(value)) && value !== '—')
  const numericValue = isNumeric ? parseFloat(value) : 0
  // Keep the digit layout of pre-formatted strings (e.g. "8.0") — parseFloat
  // would drop the trailing zero and Counter would render just "8"
  const places = isNumeric && typeof value === 'string' && value.includes('.')
    ? [...value].map((ch, i, a) => {
        if (ch === '.') return '.'
        const dotIdx = a.indexOf('.')
        return 10 ** (i < dotIdx ? dotIdx - i - 1 : -(i - dotIdx))
      })
    : undefined

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        gridColumn: wide ? '1 / -1' : 'auto',
        padding: isCompact ? '16px 8px 14px' : '26px 18px 22px',
        borderRadius: 16,
        background: `radial-gradient(120% 90% at 50% 0%, ${color}${hovered ? '26' : '12'}, transparent 60%), linear-gradient(180deg, rgba(${panel[0]},0.8), rgba(${panel[1]},0.7))`,
        border: `1px solid ${hovered ? color + 'aa' : 'rgba(255,255,255,0.07)'}`,
        boxShadow: hovered ? `0 0 34px ${color}33, inset 0 1px 0 rgba(255,255,255,0.06)` : 'inset 0 1px 0 rgba(255,255,255,0.05)',
        transform: hovered ? 'translateY(-3px)' : 'none',
        transition: 'border-color .35s ease, box-shadow .35s ease, background .35s ease, transform .35s cubic-bezier(.16,1,.3,1)',
        cursor: 'default', position: 'relative', overflow: 'hidden', textAlign: 'center',
        minWidth: 0, boxSizing: 'border-box',
      }}
    >
      <Filigree color={color} size={isCompact ? 9 : 12} opacity={hovered ? 0.9 : 0.35} />
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: isCompact ? 6 : 10 }}>
        <RuneStone rune={rune} color={color} size={isCompact ? 22 : 28} />
      </div>
      <div style={{ marginBottom: isCompact ? 4 : 8, display: 'flex', justifyContent: 'center', alignItems: 'baseline' }}>
        {loading ? (
          // Until the list is in, a quiet placeholder of the counter's size:
          // a 0 here would be remembered and the real count would roll up from it
          <span aria-hidden="true" style={{ display: 'block', width: isCompact ? 30 : 46, height: isCompact ? 28 : 40, borderRadius: 8, ...shimmerBg(C) }} />
        ) : isNumeric ? (
          <Counter
            memoryKey={memoryKey}
            value={numericValue} places={places} fontSize={isCompact ? 24 : 36} padding={4} gap={1}
            horizontalPadding={0} borderRadius={0} gradientHeight={0}
            textColor={hovered ? color : C.text} fontWeight={700}
            counterStyle={{ fontFamily: FONT.display, transition: 'color .35s' }}
          />
        ) : (
          <span style={{ fontSize: isCompact ? 24 : 36, fontWeight: 700, lineHeight: 1, color: hovered ? color : C.text, fontFamily: FONT.display, transition: 'color .35s' }}>{value}</span>
        )}
      </div>
      <div style={{
        fontSize: isCompact ? 8.5 : 10, letterSpacing: isCompact ? '0.12em' : '0.24em', fontWeight: 600,
        color: hovered ? color : C.textMuted,
        textTransform: 'uppercase', fontFamily: FONT.display, transition: 'color .35s',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      }}>{label}</div>
    </div>
  )
}

/** In place of the Currently Watching rail when nothing is on the go. `planned`: the realm's plan, { label, to }, when it holds titles. */
export function NothingOnTheGo({ title, text, planned, isCompact }) {
  const { C, FONT, Emblem } = useDashTheme()
  const button = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 22px',
    borderRadius: 999, boxSizing: 'border-box', textDecoration: 'none', whiteSpace: 'nowrap',
    fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
  }
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center',
      padding: isCompact ? '28px 16px' : '36px 24px', borderRadius: 16,
      border: `1px dashed ${C.borderGold}`, background: `radial-gradient(80% 120% at 50% 0%, ${C.goldSoft}, transparent)`,
    }}>
      <Emblem size={36} color={C.gold} strokeWidth={1} style={{ opacity: 0.5 }} />
      <div style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.text }}>{title}</div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, lineHeight: 1.45, maxWidth: 440, color: C.textMuted }}>{text}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 4 }}>
        <Link to="?page=Archive" style={{ ...button, color: C.bg, background: C.gold }}>Open the Archive</Link>
        {planned && <Link to={planned.to} style={{ ...button, color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}` }}>{planned.label}</Link>}
      </div>
    </div>
  )
}
