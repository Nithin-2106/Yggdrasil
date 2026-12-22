// client/src/pages/Alfheim/search/SearchParts.jsx
// The search box with its button, the format filter pills and "No results"
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from '../theme'
import { ElvenStar, Filigree, RuneStone } from '../ornaments'
import { RecentMenu } from '../RecentSearches'
import { EASE } from './searchUtil'
import { hintBtn } from './styles'

// ── Icons ─────────────────────────────────────────────────────────────────────
function SearchIcon({ size = 16, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}

// The search box (with recent searches under it) and the Search button
export function SearchBar({ menu, query, onQuery, onKeyDown, onSubmit, loading, isCompact }) {
  const [focused, setFocused]   = useState(false)
  const [btnHover, setBtnHover] = useState(false)
  const fieldH = isCompact ? 50 : 52

  return (
    <div className="alf-section" role="search" style={{ position: 'relative', zIndex: 5, display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
      <div {...menu.wrapProps} style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <span style={{
          position: 'absolute', left: isCompact ? 16 : 18, top: '50%',
          transform: 'translateY(-50%)', display: 'grid', placeItems: 'center',
          pointerEvents: 'none',
        }}>
          <SearchIcon size={17} color={focused ? C.primary : C.textMuted} />
        </span>
        <input
          type="search"
          aria-label="Search anime title"
          enterKeyHint="search"
          autoComplete="off"
          {...menu.inputProps}
          value={query}
          onChange={e => { onQuery(e.target.value); menu.onType() }}
          onKeyDown={onKeyDown}
          onFocus={() => { setFocused(true); menu.onFocus() }}
          onBlur={() => setFocused(false)}
          placeholder="Seek an anime title…"
          style={{
            width: '100%', height: fieldH,
            padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
            borderRadius: 999,
            background: focused ? 'rgba(14,21,38,0.95)' : 'rgba(10,17,32,0.78)',
            border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
            boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
            color: C.text,
            fontSize: isCompact ? 16 : 17,
            fontFamily: FONT.story, fontStyle: 'italic',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
        <RecentMenu menu={menu} />
      </div>
      <button
        type="button"
        onClick={() => onSubmit()}
        disabled={loading}
        onMouseEnter={() => setBtnHover(true)}
        onMouseLeave={() => setBtnHover(false)}
        style={{
          flexShrink: 0,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11.5, fontWeight: 700,
          letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase',
          color: C.bg,
          background: `linear-gradient(135deg, ${C.gold}, #D9A85C)`,
          border: 'none', borderRadius: 999,
          padding: isCompact ? '0 18px' : '0 30px',
          height: fieldH, minWidth: isCompact ? 0 : 140,
          boxShadow: `0 6px 20px rgba(0,0,0,0.45), 0 0 18px ${C.gold}2e, inset 0 1px 0 rgba(255,255,255,0.35)`,
          cursor: loading ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
          opacity: loading ? 0.65 : 1,
          transform: btnHover && !loading ? 'translateY(-2px)' : 'none',
          transition: `transform .3s ${EASE}, opacity .2s`,
        }}
      >
        {!isCompact && <ElvenStar size={13} color={C.bg} strokeWidth={2.4} />}
        {loading ? 'Searching…' : 'Search'}
      </button>
    </div>
  )
}

// ── Filter pill ───────────────────────────────────────────────────────────────
export function FilterPill({ label, count, active, color, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = color || C.primary
  const lit = active || hovered
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`${label}, ${count} result${count !== 1 ? 's' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        fontFamily: FONT.display, fontSize: isCompact ? 10 : 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: lit ? c : C.textMuted,
        background: active ? `${c}1f` : hovered ? `${c}10` : 'rgba(10,17,32,0.7)',
        border: `1px solid ${active ? c : hovered ? `${c}66` : 'rgba(255,255,255,0.08)'}`,
        boxShadow: active ? `0 0 18px ${c}2e, inset 0 1px 0 rgba(255,255,255,0.06)` : 'none',
        borderRadius: 999,
        padding: isCompact ? '0 8px 0 16px' : '0 7px 0 16px',
        minHeight: isCompact ? 44 : 38,
        cursor: 'pointer',
        opacity: count === 0 && !active ? 0.55 : 1,
        transform: hovered && !active ? 'translateY(-1px)' : 'none',
        transition: `transform .25s ${EASE}, opacity .2s`,
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', background: c,
        opacity: lit ? 1 : 0.45, boxShadow: active ? `0 0 8px ${c}` : 'none',
      }} />
      {label}
      <span style={{
        minWidth: 22, height: 22, padding: '0 6px', boxSizing: 'border-box', borderRadius: 999,
        display: 'inline-grid', placeItems: 'center',
        fontSize: 10, letterSpacing: '0.04em', fontWeight: 700,
        color: active ? C.bg : lit ? c : C.textDim,
        background: active ? c : 'rgba(255,255,255,0.06)',
      }}>
        {count}
      </span>
    </button>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
// query:  the search that ran (not whatever is in the box now)
// format: the active format filter, when the results exist but none match it
export function EmptyResults({ query, format, hasNext, isCompact, onShowAll }) {
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(21,32,57,0.6), rgba(14,21,38,0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `alf-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <ElvenStar size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune="ᚨ" color={C.gold} size={isCompact ? 34 : 40} />
        <ElvenStar size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        No results found
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {format ? (
          <>No {format} results in what’s loaded{hasNext ? ' — Load more to look further' : ''}</>
        ) : (
          <>No anime found for <span style={{ color: C.primary }}>“{query}”</span>. Check the spelling, or try its English or Japanese title.</>
        )}
      </div>
      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center' }}>
        {format ? (
          <button type="button" onClick={onShowAll} style={hintBtn}>Show all formats</button>
        ) : (
          <Link to="/alfheim?page=Archive" style={hintBtn}>
            <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
            Open the Archive
          </Link>
        )}
      </div>
    </div>
  )
}
