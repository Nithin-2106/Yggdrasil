// The building blocks every realm Dashboard is made of: poster badges,
// section headers, the horizontal rails and loading cards.
// Colours and ornaments come from the realm's theme (see dashTheme.js).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Rail from '../Rail'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useDashTheme } from './dashTheme'
import { CARD_W, CARD_H, RADIUS, shimmerBg } from './dashKit'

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
      fontSize: 'max(9px, var(--fs-badge))', letterSpacing: 'min(0.14em, var(--ls-max))', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

// Title + optional right-side content. A See all link always shares the
// title's row (on a phone a long title takes two lines beside it, and the
// count makes way); tabs and refresh buttons wrap when they must.
export function SectionHeader({ title, rune, count, right, isCompact }) {
  const { C, FONT, RuneStone, KnotRule } = useDashTheme()
  const tight = isCompact && right?.type === SeeAllLink
  return (
    <div style={{ marginBottom: isCompact ? 8 : 20 }}>
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: right ? 'space-between' : 'flex-start',
        flexWrap: tight ? 'nowrap' : 'wrap', gap: isCompact ? 10 : 14, minHeight: isCompact ? 44 : undefined,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />
          <h2 style={{
            fontFamily: FONT.display, fontSize: 15, fontWeight: 700, lineHeight: isCompact ? 1.25 : undefined,
            letterSpacing: 'min(0.26em, var(--ls-max))', color: C.text, margin: 0,
            textTransform: 'uppercase',
            whiteSpace: isCompact ? 'normal' : 'nowrap', minWidth: 0, // "Trending Manhwa & Manhua" needs two lines on a phone
          }}>{title}</h2>
          {count > 0 && !tight && (
            <span style={{
              fontSize: 'max(11px, var(--fs-min))', color: C.primary, fontFamily: FONT.display, fontWeight: 600,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {/* A See all link that wraps under a long title keeps to the right */}
        {right && <div style={right.type === SeeAllLink ? { marginLeft: 'auto' } : undefined}>{right}</div>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: isCompact ? 6 : 12 }} />
    </div>
  )
}

// "See all ›" in a section header's right side: a pill link to the fuller
// list the row is a taste of (Archive, Oracle, My List)
export function SeeAllLink({ to, label }) {
  const { C, FONT, glass } = useDashTheme()
  // A finger needs the bigger target, whatever the screen width
  const [coarse] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches)
  const isCompact = useIsCompact()
  const [hover, setHover] = useState(false)
  return (
    <Link
      to={to}
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: coarse || isCompact ? 44 : 36, padding: isCompact ? '0 2px 0 8px' : '0 12px', flexShrink: 0,
        borderRadius: 999, fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.18em, var(--ls-max))',
        textTransform: 'uppercase', whiteSpace: 'nowrap', textDecoration: 'none', color: C.primary,
        border: isCompact ? 0 : `1px solid ${hover ? C.primary : C.primary + '40'}`, background: isCompact ? 'none' : `rgba(${glass},0.6)`,
        transition: 'border-color .2s ease', boxSizing: 'border-box',
      }}
    >See all <ChevronIcon dir={1} size={11} /></Link>
  )
}

function ChevronIcon({ dir, size = 14 }) {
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
    <div style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden', ...(isCompact && { padding: '14px 0', marginRight: -16 }) }}>
      {Array.from({ length: count ?? (isCompact ? 4 : 7) }).map((_, i) => <SkeletonCard key={i} isCompact={isCompact} />)}
    </div>
  )
}

// ── The rail ──────────────────────────────────────────────────────────────────
// `memoryKey` names it, so Back from an Info page finds it where it was left
// (in realms whose theme sets `railMemory`).
export function HorizontalScroll({ children, label, memoryKey, isCompact, gap = isCompact ? '10px' : '16px', paddingTop = '14px', paddingBottom = '14px' }) {
  const { C, glass, railMemory } = useDashTheme()
  return (
    <Rail bleed label={label} colors={{ C, glass }} storeKey={railMemory && memoryKey ? `${railMemory}${memoryKey}` : null} style={{ gap, paddingTop, paddingBottom }}>
      {children}
    </Rail>
  )
}

/** In place of the Currently Watching rail when nothing is on the go. `planned`: the realm's plan, { label, to }, when it holds titles. */
export function NothingOnTheGo({ title, text, planned, isCompact }) {
  const { C, FONT, Emblem } = useDashTheme()
  const button = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 22px',
    borderRadius: 999, boxSizing: 'border-box', textDecoration: 'none', whiteSpace: 'nowrap',
    fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.18em, var(--ls-max))', textTransform: 'uppercase',
  }
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center',
      padding: isCompact ? '28px 16px' : '36px 24px', borderRadius: 16,
      border: `1px dashed ${C.borderGold}`, background: `radial-gradient(80% 120% at 50% 0%, ${C.goldSoft}, transparent)`,
    }}>
      <Emblem size={36} color={C.gold} strokeWidth={1} style={{ opacity: 0.5 }} />
      <div style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: 'min(0.16em, var(--ls-max))', textTransform: 'uppercase', color: C.text }}>{title}</div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, lineHeight: 1.45, maxWidth: 440, color: C.textMuted }}>{text}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 4 }}>
        <Link to="?page=Archive" style={{ ...button, color: C.bg, background: C.gold }}>Open the Archive</Link>
        {planned && <Link to={planned.to} style={{ ...button, color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}` }}>{planned.label}</Link>}
      </div>
    </div>
  )
}
