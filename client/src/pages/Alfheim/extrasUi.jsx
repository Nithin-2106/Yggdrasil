// Building blocks for Alfheim's newer pages: section headings, poster tiles
// (always real links, so the app-wide hover preview works on them),
// horizontal rails, skeletons, "Show more" and the safe description text.
import { useState, useRef, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, FORMAT_COLOR } from './theme'
import { RuneStone, KnotRule, ElvenStar, Filigree } from './ornaments'
import { infoTo } from './infoLink'
import { InListChip } from './ListChips'
import { useRailArrowTop } from '../../components/dashboard/railArrows'
import { anilistPosterProps } from '../../utils/display'
import { detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { titleOf, yearOf, scoreOf } from './extrasUtil'
import './extras.css'

export function ChevronIcon({ dir = 1, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

export function BackButton({ onBack }) {
  return (
    <button type="button" className="alf-x-btn" onClick={onBack} style={{ color: C.textMuted, borderColor: 'rgba(255,255,255,0.1)', background: 'rgba(14,21,38,0.6)', marginBottom: 24 }}>
      <ChevronIcon dir={-1} />
      Back
    </button>
  )
}

export function SectionHead({ title, rune, count, right, id }) {
  return (
    <div className="alf-x-head">
      <div className="alf-x-head-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          {rune && <RuneStone rune={rune} color={C.gold} size={28} />}
          <h2 id={id}>{title}</h2>
          {count > 0 && <span className="alf-x-count">{count}</span>}
        </div>
        {right}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

export function Panel({ children, style }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16, padding: '24px 28px',
      background: 'linear-gradient(180deg, rgba(21,32,57,0.72), rgba(14,21,38,0.6))',
      border: '1px solid rgba(255,255,255,0.07)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      {children}
    </div>
  )
}

export function ImageFallback({ size = 26 }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
      <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

// What a tile's art shows on hover: a glow from below and the corner
// filigree (opacity from extras.css, so it needs no state)
function TileHover({ color }) {
  return (
    <>
      <span className="alf-x-tile-glow" aria-hidden="true" />
      <span className="alf-x-tile-corners" aria-hidden="true"><Filigree color={color} size={13} opacity={0.9} /></span>
    </>
  )
}

/**
 * A title's poster as a link to its Info page. `sub` is a line under the
 * title (defaults to format · year), `badge` sits on the art (top left),
 * `corner` bottom right (defaults to the score).
 */
export function MediaTile({ media, width = 140, sub, badge, badgeColor = C.gold, corner, chip = true, style }) {
  const fluid = typeof width !== 'number'
  const title = titleOf(media)
  const format = detectAnimeFormat(media)
  const year = yearOf(media)
  const score = scoreOf(media)
  const line = sub !== undefined ? sub : [format, year].filter(Boolean).join(' · ')
  const bottom = corner !== undefined ? corner : (score ? `★ ${score}` : null)
  const tone = FORMAT_COLOR[format] || C.primary
  return (
    <Link to={infoTo(media.id)} className="alf-x-tile alf-x-lift" style={{ width, '--tc': tone, ...style }} aria-label={[title, line].filter(Boolean).join(', ')}>
      <div className="alf-x-tile-art" data-rail-art="" style={fluid ? { width: '100%', aspectRatio: '25 / 36' } : { width, height: Math.round(width * 1.44) }}>
        {media.coverImage ? <img {...anilistPosterProps(media.coverImage, fluid ? '170px' : `${width}px`)} alt="" loading="lazy" /> : <ImageFallback />}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.4), transparent 28%, transparent 65%, rgba(7,11,22,0.7))' }} />
        {badge && <span className="alf-x-badge" style={{ top: 7, left: 7, color: badgeColor, border: `1px solid ${badgeColor}66` }}>{badge}</span>}
        {chip && <InListChip anilistId={media.id} compact style={{ top: badge ? 30 : 7, left: 7 }} />}
        {bottom && <span className="alf-x-badge" style={{ bottom: 7, right: 7, color: C.gold, border: `1px solid ${C.gold}66` }}>{bottom}</span>}
        <TileHover color={tone} />
      </div>
      <div className="alf-x-tile-title">{title}</div>
      {line && <div className="alf-x-tile-sub">{line}</div>}
    </Link>
  )
}

/** A person or character portrait as a link (to) with an optional second link under it (subTo). */
export function PortraitTile({ image, name, sub, to, subTo, subLabel, badge, accent = C.primary, width }) {
  return (
    <div style={{ minWidth: 0, width, flexShrink: width ? 0 : undefined, scrollSnapAlign: 'start' }}>
      <Link to={to} className="alf-x-tile" style={{ width: '100%' }}>
        <div className="alf-x-tile-art" data-rail-art="" style={{ aspectRatio: '3 / 4' }}>
          {image ? <img src={image} alt="" loading="lazy" /> : <ImageFallback />}
          {badge && <span className="alf-x-badge" style={{ bottom: 7, left: 7, color: accent, border: `1px solid ${accent}66` }}>{badge}</span>}
        </div>
        <div className="alf-x-tile-title">{name}</div>
      </Link>
      {sub && (subTo ? (
        <Link to={subTo} className="alf-x-tile-sub" aria-label={subLabel} style={{ display: 'block', color: C.primary, textDecoration: 'none', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 13, letterSpacing: 0, minHeight: 24 }}>{sub}</Link>
      ) : (
        <div className="alf-x-tile-sub" style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 13, letterSpacing: 0 }}>{sub}</div>
      ))}
    </div>
  )
}

/** A horizontal strip that scrolls; arrows on devices with a mouse. */
export function Rail({ children, label }) {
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
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(check) : null
    if (ro) ro.observe(el)
    return () => ro?.disconnect()
  }, [check, children])
  const go = dir => {
    const el = ref.current
    if (!el) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.8), behavior: reduced ? 'auto' : 'smooth' })
  }
  return (
    <div className="alf-x-rail-wrap">
      {edges.left && <button type="button" className="alf-x-rail-arrow" style={{ left: 4, top: arrowTop }} onClick={() => go(-1)} aria-label={`Scroll ${label || 'row'} left`}><ChevronIcon dir={-1} /></button>}
      <div ref={ref} className="alf-x-rail" onScroll={check} role="group" aria-label={label}>
        {children}
      </div>
      {edges.right && <button type="button" className="alf-x-rail-arrow" style={{ right: 4, top: arrowTop }} onClick={() => go(1)} aria-label={`Scroll ${label || 'row'} right`}><ChevronIcon dir={1} /></button>}
    </div>
  )
}

export function TileSkeletons({ count = 7, width = 140, ratio = 1.44 }) {
  return (
    <div style={{ display: 'flex', gap: 14, overflow: 'hidden', padding: '10px 2px 14px' }} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ flexShrink: 0, width }}>
          <div className="alf-x-shimmer" style={{ width, height: Math.round(width * ratio) }} />
          <div className="alf-x-shimmer" style={{ height: 11, width: '80%', marginTop: 9 }} />
        </div>
      ))}
    </div>
  )
}

export function MoreButton({ onClick, loading, label = 'Show more' }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '22px 0 6px' }}>
      <button type="button" className="alf-x-btn" onClick={onClick} disabled={loading} aria-busy={loading || undefined} style={{ minHeight: 46, minWidth: 200 }}>
        <span className={loading ? 'alf-busy-spin' : undefined} style={{ display: 'inline-flex' }}>
          <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />
        </span>
        {loading ? 'Loading…' : label}
      </button>
    </div>
  )
}

export function EmptyLine({ children }) {
  return <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted, padding: '8px 2px' }}>{children}</div>
}

// ── Description text (see anilistMarkdown.js) ────────────────────────────────
function Spoiler({ tokens }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button type="button" className="alf-x-spoiler" onClick={() => setOpen(true)} aria-expanded="false">
        Show spoiler
      </button>
    )
  }
  return <span className="alf-x-spoiler-open"><Tokens tokens={tokens} /></span>
}

export function Tokens({ tokens }) {
  return tokens.map((tok, i) => {
    if (tok.t === 'text') return <span key={i}>{tok.v}</span>
    if (tok.t === 'b') return <strong key={i} style={{ color: C.text }}><Tokens tokens={tok.c} /></strong>
    if (tok.t === 'i') return <em key={i}><Tokens tokens={tok.c} /></em>
    if (tok.t === 'spoiler') return <Spoiler key={i} tokens={tok.c} />
    if (tok.t === 'link') return tok.to ? <Link key={i} to={tok.to}><Tokens tokens={tok.c} /></Link> : <span key={i}><Tokens tokens={tok.c} /></span>
    return null
  })
}

/** A long description, clamped until "Read more". */
export function Description({ tokens, length = 0 }) {
  const [open, setOpen] = useState(false)
  const long = length > 900
  return (
    <div>
      <div className="alf-x-desc" style={{
        fontSize: 15.5, color: C.textMuted, lineHeight: 1.85, whiteSpace: 'pre-line', maxWidth: '78ch', overflowWrap: 'anywhere',
        ...(long && !open ? { maxHeight: '13em', overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg, #000 70%, transparent)', maskImage: 'linear-gradient(180deg, #000 70%, transparent)' } : {}),
      }}>
        <Tokens tokens={tokens} />
      </div>
      {long && (
        <button type="button" className="alf-x-btn" onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ marginTop: 14 }}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  )
}
