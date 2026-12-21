// Small building blocks shared by Midgard's newer sections: a horizontal
// rail of poster cards (Coming soon, Browse shelves, a person's "Known for",
// Info recommendations, Search's trending row), its header, skeleton and
// error notice. Every card is a real link to the title's Info page, so the
// app-wide hover preview, middle-click and "open in new tab" all work.
import { Children, useCallback, useEffect, useRef, useState } from 'react'
import { C, FONT, TYPE_COLOR } from './theme'
import { RuneStone, KnotRule, SerpentEmblem, Filigree } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, cardLabel, typeLabel } from './entryShared'
import { tmdbPosterProps } from '../../utils/display'
import { useMyList } from './myListStore'
import { ListStatusChip } from './ListChips'
import { realmType } from './midgardData'
import { reducedMotion } from './useInView'
import { shimmerBg } from './midStyles'
import { useRailArrowTop } from '../../components/dashboard/railArrows'

const CARD = { compact: { w: 112, h: 162 }, full: { w: 156, h: 225 } }


// ── Header ────────────────────────────────────────────────────────────────────
export function RailHeader({ title, rune, count, action, sub, isCompact, as: Tag = 'h2', id }) {
  return (
    <div style={{ marginBottom: isCompact ? 12 : 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          {rune && <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />}
          <div style={{ minWidth: 0 }}>
            <Tag id={id} style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.14em' : '0.24em', color: C.text, margin: 0,
              textTransform: 'uppercase', overflowWrap: 'anywhere',
            }}>{title}</Tag>
            {sub && <div style={{ marginTop: 3, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textMuted }}>{sub}</div>}
          </div>
          {count > 0 && (
            <span style={{
              fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600, flexShrink: 0,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {action}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 10 }} />
    </div>
  )
}

export function ArrowRight({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// ── Rail ──────────────────────────────────────────────────────────────────────
// Swipe on touch; arrow buttons on desktop while there's more to either side.
export function Rail({ children, isCompact, label }) {
  const ref = useRef(null)
  const count = Children.count(children)
  const [edges, setEdges] = useState({ left: false, right: false })
  // Level with the middle of the posters (see railArrows.js)
  const arrowTop = useRailArrowTop(ref, '40%')
  const check = useCallback(() => {
    const el = ref.current
    if (!el) return
    const left = el.scrollLeft > 8
    const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 8
    setEdges(e => (e.left === left && e.right === right ? e : { left, right }))
  }, [])
  useEffect(() => {
    check()
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [check, count])
  const scroll = dir => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  const arrow = side => ({
    position: 'absolute', top: arrowTop, [side]: 4, transform: 'translateY(-50%)', zIndex: 5,
    width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0,
    background: 'rgba(9,16,21,0.92)', border: `1px solid ${C.borderGold}`, color: C.gold,
    cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
  })
  return (
    <div style={{ position: 'relative', minWidth: 0 }}>
      {!isCompact && edges.left && (
        <button type="button" className="mid-rail-arrow" onClick={() => scroll(-1)} aria-label="Scroll left" style={arrow('left')}><Chevron dir={-1} /></button>
      )}
      <div
        ref={ref}
        onScroll={check}
        role="group"
        aria-label={label}
        className="hide-scroll"
        style={{
          display: 'flex', gap: isCompact ? 10 : 16, overflowX: 'auto', overflowY: 'hidden',
          padding: '10px 2px 12px', margin: '-10px 0 0', boxSizing: 'border-box', width: '100%',
          scrollSnapType: isCompact ? 'x proximity' : 'none', overscrollBehaviorX: 'contain',
        }}
      >
        {children}
      </div>
      {!isCompact && edges.right && (
        <button type="button" className="mid-rail-arrow" onClick={() => scroll(1)} aria-label="Scroll right" style={arrow('right')}><Chevron dir={1} /></button>
      )}
    </div>
  )
}

// ── Poster card ───────────────────────────────────────────────────────────────
// `item`: a TMDB list item; `kind` 'tv' | 'movie'. `badge` sits on the poster
// (top right), `sub` replaces the year/origin line.
export function PosterCard({ item, kind = 'tv', isCompact, badge, badgeColor = C.gold, sub, note, width, showType = true }) {
  const myList = useMyList()
  const entry = myList.find(kind, item.id)
  const size = isCompact ? CARD.compact : CARD.full
  const w = width || size.w
  const title = itemTitle(item)
  const year = itemDate(item).slice(0, 4)
  const type = realmType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const rating = item.vote_count >= 5 && item.vote_average > 0 ? item.vote_average.toFixed(1) : null
  return (
    <div className="mid-pcard mid-pcard-lift" style={{ position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start', '--pc': tColor }}>
      <InfoLink id={item.id} kind={kind} aria-label={note ? `${cardLabel(title, entry)}, ${note}` : cardLabel(title, entry)} style={{ width: w, borderRadius: 12 }}>
        <div className="mid-pcard-art" data-rail-art="" style={{
          position: 'relative', width: w, aspectRatio: '2 / 3', borderRadius: 12, overflow: 'hidden',
          background: C.surface, border: '1px solid rgba(255,255,255,0.07)', boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {item.poster_path
            ? <img {...tmdbPosterProps(item.poster_path, `${w}px`)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><SerpentEmblem size={28} color={C.textDim} strokeWidth={1.2} /></div>}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 28%, transparent 62%, rgba(6,12,16,0.75))' }} />
          {showType && type && (
            <span aria-hidden="true" style={{ ...chip(tColor), top: 7, left: 7 }}>{typeLabel(type, true)}</span>
          )}
          {badge && <span style={{ ...chip(badgeColor), bottom: 7, right: 7, fontSize: 9.5 }}>{badge}</span>}
          {!badge && rating && <span aria-hidden="true" style={{ ...chip(C.gold), bottom: 7, right: 7, fontWeight: 700 }}>★ {rating}</span>}
          <ListStatusChip entry={entry} compact style={{ bottom: 7, left: 7 }} />
          <span className="mid-pcard-glow" aria-hidden="true" />
          <span className="mid-pcard-corners" aria-hidden="true"><Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} /></span>
        </div>
        <div style={{ marginTop: 8, padding: '0 2px' }}>
          <div className="mid-pcard-title" style={{
            fontSize: isCompact ? 12 : 13, fontWeight: 600, color: C.textMuted, lineHeight: 1.35,
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
          }}>{title}</div>
          <div style={{ marginTop: 4, fontSize: 11, color: C.textDim, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
            {sub ?? [year, kind === 'movie' ? 'Film' : null].filter(Boolean).join(' · ')}
          </div>
        </div>
      </InfoLink>
    </div>
  )
}

const chip = color => ({
  position: 'absolute', padding: '2px 7px', borderRadius: 999, background: C.veil, border: `1px solid ${color}66`,
  fontSize: 8.5, letterSpacing: '0.12em', color, fontFamily: FONT.display, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap',
  maxWidth: 'calc(100% - 14px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
})

export function CardSkeleton({ isCompact, width }) {
  const w = width || (isCompact ? CARD.compact : CARD.full).w
  return (
    <div aria-hidden="true" style={{ flexShrink: 0, width: w, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ width: w, aspectRatio: '2 / 3', borderRadius: 12, ...shimmerBg }} />
      <div style={{ height: 11, width: '80%', borderRadius: 4, background: C.surface }} />
      <div style={{ height: 9, width: '45%', borderRadius: 4, background: C.surface }} />
    </div>
  )
}

export function RailSkeleton({ isCompact, count }) {
  return (
    <div role="status" aria-label="Loading" style={{ display: 'flex', gap: isCompact ? 10 : 16, overflow: 'hidden' }}>
      {Array.from({ length: count || (isCompact ? 4 : 7) }).map((_, i) => <CardSkeleton key={i} isCompact={isCompact} />)}
    </div>
  )
}

// ── Notices ───────────────────────────────────────────────────────────────────
export function Notice({ text, onRetry, tone = 'error', busy = false }) {
  const color = tone === 'error' ? C.red : C.gold
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: '12px 16px', borderRadius: 14, minWidth: 0,
      background: `linear-gradient(90deg, ${color}12, rgba(14,24,32,0.55) 60%)`,
      border: `1px solid ${color}33`,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={busy} style={{
          fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`,
          borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: busy ? 'wait' : 'pointer', flexShrink: 0,
        }}>{busy ? 'RETRYING…' : 'RETRY'}</button>
      )}
    </div>
  )
}

export function Spinner({ size = 14 }) {
  return (
    <svg className="mid-spin" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.4" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
