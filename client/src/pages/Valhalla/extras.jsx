// Building blocks for Valhalla's newer pages and panels: section headings,
// cover cards (real links to the Info page, so the app-wide hover preview
// and "open in new tab" work), horizontal rails, portraits and skeletons.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, TYPE_COLOR } from './theme'
import { RuneStone, KnotRule, ShieldEmblem, Filigree } from './ornaments'
import { infoPath, apiPosterProps, cardCover } from './links'
import { detectMangaType, getTitle, formatScore } from '../../utils/anilistSearch'
import { useListEntry } from './listIndex'
import { InListChip } from './quickActions'
import { useRailArrowTop } from '../../components/dashboard/railArrows'
import './extras.css'

// ── Section heading ──────────────────────────────────────────────────────────
export function SectionHead({ title, rune, count, right, isCompact, id, as: H = 'h2' }) {
  return (
    <div style={{ marginBottom: isCompact ? 14 : 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 10 : 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          {rune && <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />}
          <H id={id} style={{
            fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
            letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
            textTransform: 'uppercase', minWidth: 0, overflowWrap: 'anywhere',
          }}>{title}</H>
          {count > 0 && (
            <span style={{
              fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {right && <div style={{ minWidth: 0 }}>{right}</div>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

/** A small gold "See all" style link. */
export function MoreLink({ to, children, label }) {
  return (
    <Link to={to} className="val-x-more" aria-label={label}>
      {children}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </Link>
  )
}

export function PosterPlaceholder({ size = 28 }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
      <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

function Badge({ color, children, style }) {
  return (
    <span style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${color}66`,
      fontSize: 9, letterSpacing: '0.12em', color, fontFamily: FONT.display, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap',
      maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
      ...style,
    }}>{children}</span>
  )
}

// ── Cover card ───────────────────────────────────────────────────────────────
/**
 * A poster that links to the title's Info page. `width` fixes the card
 * width (rails); without it the card fills its grid cell. `sub` is a line
 * under the title; `corner` replaces the score badge (e.g. a rating).
 */
export function CoverCard({ item, width, sub, corner, isCompact, label }) {
  const { entry } = useListEntry(item.id)
  const type = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const title = getTitle(item)
  const score = formatScore(item.averageScore)
  const cover = cardCover(item)
  return (
    <div className="val-x-card" style={{ position: 'relative', width: width || 'auto', flexShrink: 0, minWidth: 0, scrollSnapAlign: 'start', '--tc': tColor }}>
      <Link
        to={infoPath(item.id)}
        className="val-card val-x-card-link"
        aria-label={[title, label, entry ? `in your list: ${entry.status}` : ''].filter(Boolean).join(', ')}
        style={{ display: 'block', color: 'inherit', textDecoration: 'none', borderRadius: 12 }}
      >
        <div className="val-x-poster" data-rail-art="" style={{ aspectRatio: '2 / 3' }}>
          {cover
            ? <img {...apiPosterProps(item, width ? `${width}px` : '(max-width: 1023px) 45vw, 180px')} alt="" loading="lazy" />
            : <PosterPlaceholder size={isCompact ? 24 : 30} />}
          <span className="val-x-shade" aria-hidden="true" />
          {/* Under the badges, so the hover glow never covers them */}
          <span className="val-x-card-glow" aria-hidden="true" />
          <Badge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</Badge>
          {entry && <InListChip status={entry.status} isCompact={isCompact} style={{ top: isCompact ? 29 : 33, left: 8 }} />}
          {corner ?? (score && parseFloat(score) > 0 && (
            <Badge color={C.gold} style={{ bottom: 8, right: 8, fontSize: isCompact ? 9 : 10 }}>★ {score}</Badge>
          ))}
          <span className="val-x-card-corners" aria-hidden="true"><Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} /></span>
        </div>
        <div style={{ marginTop: 9, padding: '0 2px' }}>
          <div className="val-x-card-title" style={{ fontSize: isCompact ? 12 : 13.5 }}>{title}</div>
          {sub && <div className="val-x-card-sub">{sub}</div>}
        </div>
      </Link>
    </div>
  )
}

export function SkeletonCard({ width }) {
  return (
    <div style={{ width: width || 'auto', flexShrink: 0, minWidth: 0 }} aria-hidden="true">
      <div className="val-x-shimmer" style={{ aspectRatio: '2 / 3', borderRadius: 12 }} />
      <div className="val-x-shimmer" style={{ height: 12, width: '80%', borderRadius: 6, marginTop: 10 }} />
      <div className="val-x-shimmer" style={{ height: 10, width: '45%', borderRadius: 6, marginTop: 6 }} />
    </div>
  )
}

// ── Horizontal rail ──────────────────────────────────────────────────────────
function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

/** A swipeable row; arrow buttons on devices with a mouse. */
export function Rail({ children, label, gap = 14 }) {
  const ref = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  // Level with the middle of the posters (the CSS 40% until measured)
  const arrowTop = useRailArrowTop(ref, null)
  const check = useCallback(() => {
    const el = ref.current
    if (!el) return
    setEdges({ left: el.scrollLeft > 8, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 8 })
  }, [])
  useEffect(() => {
    check()
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [check])
  const scroll = dir => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' })
  }
  return (
    <div className="val-x-rail-wrap">
      {edges.left && (
        <button type="button" className="val-x-rail-arrow is-left" style={{ top: arrowTop }} onClick={() => scroll(-1)} aria-label={`Scroll ${label || 'row'} left`}><Chevron dir={-1} /></button>
      )}
      <div ref={ref} onScroll={check} className="val-x-rail hide-scroll" role="list" aria-label={label} style={{ gap }}>
        {Array.isArray(children)
          ? children.map((c, i) => <div role="listitem" key={c?.key ?? i} style={{ display: 'contents' }}>{c}</div>)
          : children}
      </div>
      {edges.right && (
        <button type="button" className="val-x-rail-arrow is-right" style={{ top: arrowTop }} onClick={() => scroll(1)} aria-label={`Scroll ${label || 'row'} right`}><Chevron dir={1} /></button>
      )}
    </div>
  )
}

export function RailSkeleton({ count = 7, width = 150, gap = 14 }) {
  return (
    <div style={{ display: 'flex', gap, overflow: 'hidden', padding: '6px 2px' }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} width={width} />)}
    </div>
  )
}

// ── Portrait link (characters and people) ────────────────────────────────────
export function PortraitLink({ to, image, name, sub, badge, accent = C.primary, round = false, width }) {
  return (
    <Link to={to} className="val-x-portrait" style={{ width: width || 'auto', '--ac': accent }}>
      <span className={`val-x-portrait-img${round ? ' is-round' : ''}`} data-rail-art="">
        {image ? <img src={image} alt="" loading="lazy" /> : <PosterPlaceholder size={22} />}
        {badge && <Badge color={accent} style={{ bottom: 6, left: 6, fontSize: 8.5 }}>{badge}</Badge>}
      </span>
      <span className="val-x-portrait-name">{name}</span>
      {sub && <span className="val-x-portrait-sub">{sub}</span>}
    </Link>
  )
}

// ── Buttons ──────────────────────────────────────────────────────────────────
export function ShowMoreButton({ onClick, busy, children = 'Show more' }) {
  return (
    <button type="button" className="val-x-btn" onClick={onClick} disabled={busy} aria-busy={busy || undefined}>
      <ShieldEmblem size={13} color={C.gold} strokeWidth={2} style={busy ? { animation: 'val-x-turn 2.4s linear infinite' } : undefined} />
      {busy ? 'Seeking more…' : children}
    </button>
  )
}

export function BackButton({ onBack }) {
  if (!onBack) return null
  return (
    <div style={{ marginBottom: 26 }}>
      <button type="button" className="val-x-back" onClick={onBack}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        BACK
      </button>
    </div>
  )
}

/** A small fact tile (label over value), as on the Info page. */
export function FactTile({ label, rune, children }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
      <div style={{ fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display, fontWeight: 600, textTransform: 'uppercase', marginBottom: 6, display: 'flex', gap: 6 }}>
        {rune && <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>}{label}
      </div>
      <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  )
}
