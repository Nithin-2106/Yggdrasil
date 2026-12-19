// The Dashboard's spotlight (a rotating banner of trending titles) and
// Coming soon (the most-anticipated titles not out yet). Both come from one
// AniList request, kept on this device for a few hours.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { detectMangaType, getTitle, getCover, formatScore } from '../../utils/anilistSearch'
import { plainText } from '../../utils/preview'
import { C, FONT, TYPE_COLOR } from './theme'
import { ErrorNotice } from './StatusNotes'
import { infoPath, pagePath, cardCover } from './links'
import { useListEntry } from './listIndex'
import { STATUS_CONFIG } from './entryStatus'
import { addFromMedia } from './listActions'
import { visibleMedia, startsText, fuzzyDateText, prefersReducedMotion } from './extraUtil'
import { SectionHead, CoverCard, Rail, RailSkeleton, MoreLink } from './extras'

const SLIDES = 5
const ROTATE_MS = 8000

// ── Spotlight ────────────────────────────────────────────────────────────────
function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

function HeroAction({ item }) {
  const { signedIn, ready, entry, user } = useListEntry(item.id)
  const [busy, setBusy] = useState(false)
  if (!signedIn || !ready) return null
  if (entry) {
    const cfg = STATUS_CONFIG[entry.status]
    return (
      <span className="val-x-hero-secondary" style={{ color: cfg?.color || C.gold, borderColor: `${cfg?.color || C.gold}66`, cursor: 'default' }}>
        <span aria-hidden="true">{cfg?.rune}</span>In your list · {entry.status}
      </span>
    )
  }
  return (
    <button
      type="button" className="val-x-hero-secondary" disabled={busy}
      onClick={async () => { setBusy(true); await addFromMedia(item, 'Plan to Read', user); setBusy(false) }}
      aria-label={`Add ${getTitle(item)} to Plan to Read`}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      {busy ? 'Adding…' : 'Plan to Read'}
    </button>
  )
}

function Slide({ item, isCompact }) {
  const type = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const title = getTitle(item)
  const score = formatScore(item.averageScore)
  const synopsis = plainText(item.description)
  const art = item.bannerImage || getCover(item)
  return (
    <>
      <div className={`val-x-hero-art${item.bannerImage ? '' : ' is-cover'}`} aria-hidden="true">
        {art && <img key={art} src={art} alt="" />}
      </div>
      <div className="val-x-hero-wash" aria-hidden="true" />
      <div className="val-x-hero-body val-x-hero-slide" key={item.id}>
        <Link to={infoPath(item.id)} className="val-x-hero-cover val-card" tabIndex={-1} aria-hidden="true">
          {cardCover(item) && <img src={cardCover(item)} alt="" />}
        </Link>
        <div className="val-x-hero-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontFamily: FONT.display, fontSize: 10.5, letterSpacing: '0.2em', fontWeight: 700, textTransform: 'uppercase' }}>
            <span style={{ color: C.primary }}>Spotlight · Trending</span>
            <span style={{ color: tColor }}>{type}</span>
            {score && parseFloat(score) > 0 && <span style={{ color: C.gold, letterSpacing: '0.06em', fontSize: 13 }}>★ {score}</span>}
          </div>
          <h2 className="val-x-hero-title">{title}</h2>
          {item.genres?.length > 0 && (
            <div style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.12em', color: C.textMuted }}>
              {item.genres.slice(0, isCompact ? 3 : 4).join(' · ')}
            </div>
          )}
          {synopsis && <p className="val-x-hero-syn">{synopsis}</p>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <Link to={infoPath(item.id)} className="val-x-hero-primary">View<span className="val-sr"> {title}</span></Link>
            <HeroAction item={item} />
          </div>
        </div>
      </div>
    </>
  )
}

export function HeroBanner({ extras, isCompact }) {
  const slides = visibleMedia(extras.data?.spotlight || [])
    .sort((a, b) => (b.bannerImage ? 1 : 0) - (a.bannerImage ? 1 : 0))
    .slice(0, SLIDES)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)  // hover or focus inside
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden)
  const [reduced] = useState(prefersReducedMotion)
  const touch = useRef(null)
  const count = slides.length
  const current = count ? index % count : 0

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (count < 2 || paused || hidden || reduced) return undefined
    const t = setTimeout(() => setIndex(i => (i + 1) % count), ROTATE_MS)
    return () => clearTimeout(t)
  }, [count, paused, hidden, reduced, current])

  const go = n => setIndex(((n % count) + count) % count)

  if (extras.status === 'loading') {
    return <div className="val-x-shimmer val-section" aria-hidden="true" style={{ height: isCompact ? 380 : 340, borderRadius: isCompact ? 18 : 24, marginBottom: isCompact ? 32 : 48 }} />
  }
  if (extras.status === 'error') {
    return <ErrorNotice compact message="Couldn't load the spotlight from AniList." onRetry={extras.retry} style={{ marginBottom: isCompact ? 32 : 48 }} />
  }
  if (!count) return null
  const item = slides[current]

  return (
    <section
      className="val-x-hero val-section"
      aria-roledescription="carousel"
      aria-label="Spotlight: trending manga"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false) }}
      onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
      onTouchEnd={e => {
        const s = touch.current
        touch.current = null
        if (!s || count < 2) return
        const dx = e.changedTouches[0].clientX - s.x
        const dy = e.changedTouches[0].clientY - s.y
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1))
      }}
      style={{ marginBottom: isCompact ? 32 : 48 }}
    >
      <div aria-live={paused ? 'polite' : 'off'} aria-atomic="true" role="group" aria-roledescription="slide" aria-label={`${current + 1} of ${count}: ${getTitle(item)}`}>
        <Slide item={item} isCompact={isCompact} />
      </div>
      {count > 1 && (
        <div className="val-x-hero-controls">
          <button type="button" className="val-x-hero-arrow" onClick={() => go(current - 1)} aria-label="Previous title"><Chevron dir={-1} /></button>
          <div className="val-x-hero-dots">
            {slides.map((s, i) => (
              <button key={s.id} type="button" className="val-x-hero-dot" aria-current={i === current ? 'true' : undefined}
                aria-label={`Show ${getTitle(s)} (${i + 1} of ${count})`} onClick={() => go(i)}>
                <span />
              </button>
            ))}
          </div>
          <button type="button" className="val-x-hero-arrow" onClick={() => go(current + 1)} aria-label="Next title"><Chevron dir={1} /></button>
        </div>
      )}
    </section>
  )
}

// ── Coming soon ──────────────────────────────────────────────────────────────
export function ComingSoon({ extras, isCompact }) {
  const width = isCompact ? 116 : 156
  const items = visibleMedia(extras.data?.upcoming || []).slice(0, 18)
  if (extras.status === 'idle' && !items.length) return null
  return (
    <section className="val-section" style={{ marginBottom: isCompact ? 44 : 64 }}>
      <SectionHead title="Coming soon" rune="ᛃ" count={items.length} isCompact={isCompact} />
      {extras.status === 'loading' ? <RailSkeleton width={width} count={isCompact ? 3 : 7} /> : extras.status === 'error' ? (
        <ErrorNotice compact message="Couldn't load upcoming titles." onRetry={extras.retry} />
      ) : (
        <Rail label="Coming soon" gap={isCompact ? 10 : 16}>
          {items.map(m => {
            const when = startsText(m.startDate)
            const exact = fuzzyDateText(m.startDate)
            return (
              <CoverCard
                key={m.id} item={m} width={width} isCompact={isCompact}
                label={`starts ${when}`}
                corner={<span style={{ position: 'absolute', bottom: 8, left: 8, right: 8, textAlign: 'center', padding: '3px 6px', borderRadius: 999, background: C.veil, border: `1px solid ${C.aurora}66`, color: C.aurora, fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{when}</span>}
                sub={exact && exact !== when ? exact : m.popularity ? `${m.popularity.toLocaleString()} waiting` : null}
              />
            )
          })}
        </Rail>
      )}
    </section>
  )
}

// ── Links to Rankings and Compare ────────────────────────────────────────────
const icon = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export function RealmLinks({ isCompact }) {
  return (
    <nav aria-label="More of Valhalla" className="val-section" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: isCompact ? 26 : 34 }}>
      <Link to={pagePath('Rankings')} className="val-x-chip">
        <svg {...icon} style={{ color: C.gold }}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></svg>
        Rankings
      </Link>
      <Link to={pagePath('Compare')} className="val-x-chip">
        <svg {...icon} style={{ color: C.aurora }}><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>
        Compare
      </Link>
      <MoreLink to={`${pagePath('Rankings')}&tab=trending`}>Trending now</MoreLink>
    </nav>
  )
}
