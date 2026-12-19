// The Dashboard's spotlight: five of this week's trending dramas, one at a
// time over their TMDB backdrop, with score, genres, a short overview, a
// "View" link and the quick add/status menu. It turns every 8 seconds; it
// waits while hovered or focused, while the tab is hidden, when paused, and
// never turns on its own with reduced motion. Prev/next, dots and a swipe on
// phones move it by hand. It shares the Trending rail's (cached) request.
//
// Also here: the row of links to the realm's other pages (Rankings, Compare).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT, TYPE_COLOR } from './theme'
import { Filigree } from './ornaments'
import { MID_NAV, infoPath, itemTitle, itemDate, tmdbImg, typeLabel } from './entryShared'
import { useMyList } from './myListStore'
import { QuickMenu } from './QuickActions'
import { Notice } from './MidRail'
import { GENRE_NAME, realmType } from './midgardData'
import { reducedMotion } from './useInView'
import { readCompareSet, compareHref } from '../../utils/compare'
import { srOnly } from './midStyles'

const SLIDES = 5
const TURN_MS = 8000

function useReducedMotion() {
  const [reduce, setReduce] = useState(reducedMotion)
  useEffect(() => {
    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mql) return undefined
    const on = e => setReduce(e.matches)
    mql.addEventListener('change', on)
    return () => mql.removeEventListener('change', on)
  }, [])
  return reduce
}

export default function DashHero({ load, isCompact }) {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [hold, setHold] = useState({ hover: false, focus: false, hidden: false })
  const [paused, setPaused] = useState(false)
  const reduce = useReducedMotion()
  const swipe = useRef(null)
  const loadRef = useRef(load)

  useEffect(() => {
    let live = true
    loadRef.current()
      .then(list => {
        if (!live) return
        const items = (list || []).filter(it => it.backdrop_path || it.poster_path).slice(0, SLIDES)
        setState({ status: 'ready', items })
      })
      .catch(err => {
        console.error('Spotlight load error:', err)
        if (live) setState({ status: 'error', items: [] })
      })
    return () => { live = false }
  }, [attempt])

  useEffect(() => {
    const onVis = () => setHold(h => ({ ...h, hidden: document.hidden }))
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const count = state.items.length
  const go = useCallback(step => setIndex(i => (count ? (i + step + count) % count : 0)), [count])
  const rotating = count > 1 && !reduce && !paused && !hold.hover && !hold.focus && !hold.hidden

  useEffect(() => {
    if (!rotating) return undefined
    const t = setTimeout(() => go(1), TURN_MS)
    return () => clearTimeout(t)
  }, [rotating, index, go])

  if (state.status === 'loading') {
    return <div className="mid-section" role="status" aria-label="Loading the spotlight" style={{ ...frame(isCompact), background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`, backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite' }} />
  }
  if (state.status === 'error') {
    return (
      <div className="mid-section" style={{ marginBottom: isCompact ? 36 : 52 }}>
        <Notice text="Couldn’t load this week’s spotlight." onRetry={() => { setState({ status: 'loading', items: [] }); setAttempt(a => a + 1) }} />
      </div>
    )
  }
  if (!count) return null

  const item = state.items[Math.min(index, count - 1)]
  const onTouchStart = e => {
    const t = e.touches[0]
    swipe.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = e => {
    const s = swipe.current
    swipe.current = null
    if (!s || count < 2) return
    const t = e.changedTouches[0]
    const dx = t.clientX - s.x, dy = t.clientY - s.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }

  return (
    <section
      className="mid-section mid-hero"
      aria-roledescription="carousel"
      aria-label="Trending spotlight"
      onMouseEnter={() => setHold(h => ({ ...h, hover: true }))}
      onMouseLeave={() => setHold(h => ({ ...h, hover: false }))}
      onFocus={() => setHold(h => ({ ...h, focus: true }))}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setHold(h => ({ ...h, focus: false })) }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ ...frame(isCompact), position: 'relative', overflow: 'hidden', border: `1px solid ${C.borderGold}` }}
    >
      <style>{`
        .mid-hero-slide { animation: mid-hero-in .7s cubic-bezier(.16,1,.3,1) both; }
        @keyframes mid-hero-in { from { opacity: 0; transform: scale(1.02); } to { opacity: 1; transform: none; } }
        .mid-hero-btn { transition: border-color .2s ease, background .2s ease, color .2s ease; }
        @media (hover: hover) { .mid-hero-btn:hover { border-color: ${C.gold} !important; color: ${C.gold} !important; } }
        @media (pointer: coarse) { .mid-hero-ctl { width: 44px !important; height: 44px !important; } .mid-hero-dot { width: 44px !important; height: 44px !important; } }
        @media (prefers-reduced-motion: reduce) { .mid-hero-slide { animation: none; } }
      `}</style>
      <Slide key={`${item.id}`} item={item} index={index} count={count} isCompact={isCompact} />

      {/* Controls */}
      <div style={{
        position: 'absolute', zIndex: 3, bottom: isCompact ? 8 : 20,
        ...(isCompact ? { left: 0, right: 0, justifyContent: 'center' } : { right: 22 }),
        display: 'flex', alignItems: 'center', gap: isCompact ? 0 : 6,
      }}>
        {count > 1 && (
          <>
            {!isCompact && (
              <button type="button" className="mid-hero-ctl mid-hero-btn" onClick={() => go(-1)} aria-label="Previous title" style={ctl}>
                <Chevron dir={-1} />
              </button>
            )}
            <div role="group" aria-label="Choose a title" style={{ display: 'flex', alignItems: 'center' }}>
              {state.items.map((it, i) => (
                <button
                  key={it.id}
                  type="button"
                  className="mid-hero-dot"
                  onClick={() => setIndex(i)}
                  aria-label={`${i + 1}: ${itemTitle(it)}`}
                  aria-current={i === index ? 'true' : undefined}
                  style={{ width: 22, height: 30, padding: 0, border: 'none', background: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  <span aria-hidden="true" style={{
                    width: i === index ? 18 : 7, height: 7, borderRadius: 999,
                    background: i === index ? C.gold : 'rgba(238,244,247,0.35)', boxShadow: i === index ? `0 0 10px ${C.gold}` : 'none',
                    transition: 'width .3s ease, background .3s ease',
                  }} />
                </button>
              ))}
            </div>
            {!isCompact && (
              <button type="button" className="mid-hero-ctl mid-hero-btn" onClick={() => go(1)} aria-label="Next title" style={ctl}>
                <Chevron dir={1} />
              </button>
            )}
            {!reduce && (
              <button type="button" className="mid-hero-ctl mid-hero-btn" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Resume the spotlight' : 'Pause the spotlight'} aria-pressed={paused} style={ctl}>
                {paused
                  ? <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                  : <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>}
              </button>
            )}
          </>
        )}
      </div>
      {/* On phones prev/next sit at the image's edges, so the bottom row fits at 375px */}
      {isCompact && count > 1 && (
        <>
          <button type="button" className="mid-hero-ctl mid-hero-btn" onClick={() => go(-1)} aria-label="Previous title" style={{ ...ctl, ...sideBtn('left') }}>
            <Chevron dir={-1} />
          </button>
          <button type="button" className="mid-hero-ctl mid-hero-btn" onClick={() => go(1)} aria-label="Next title" style={{ ...ctl, ...sideBtn('right') }}>
            <Chevron dir={1} />
          </button>
        </>
      )}
      <div aria-live={rotating ? 'off' : 'polite'} style={srOnly}>{`${index + 1} of ${count}: ${itemTitle(item)}`}</div>
    </section>
  )
}

function Slide({ item, index, count, isCompact }) {
  const myList = useMyList()
  const entry = myList.find('tv', item.id)
  const title = itemTitle(item)
  const type = realmType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const art = item.backdrop_path ? tmdbImg(item.backdrop_path, isCompact ? 'w780' : 'w1280') : tmdbImg(item.poster_path, 'w780')
  const score = item.vote_count >= 5 && item.vote_average > 0 ? item.vote_average.toFixed(1) : null
  const genres = (item.genre_ids || []).map(g => GENRE_NAME[g]).filter(Boolean).slice(0, 3)
  const year = itemDate(item).slice(0, 4)
  const overview = (item.overview || '').trim()
  return (
    <div className="mid-hero-slide" role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${count}`} style={{ position: 'absolute', inset: 0 }}>
      <img src={art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 22%', opacity: item.backdrop_path ? 0.78 : 0.4 }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: isCompact
        ? 'linear-gradient(180deg, rgba(6,12,16,0.15) 0%, rgba(6,12,16,0.55) 38%, rgba(6,12,16,0.96) 78%)'
        : 'linear-gradient(90deg, rgba(6,12,16,0.95) 0%, rgba(6,12,16,0.78) 38%, rgba(6,12,16,0.15) 75%), linear-gradient(0deg, rgba(6,12,16,0.75), transparent 40%)' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(60% 80% at 0% 100%, ${tColor}26, transparent 60%)` }} />
      <Filigree color={C.gold} size={16} opacity={0.6} inset={12} />

      <div style={{
        position: 'absolute', left: 0, bottom: 0, zIndex: 2, boxSizing: 'border-box',
        width: isCompact ? '100%' : 'min(640px, 62%)', padding: isCompact ? '0 16px 64px' : '0 44px 44px',
        display: 'flex', flexDirection: 'column', gap: isCompact ? 8 : 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em', color: C.gold, textTransform: 'uppercase' }}>
            Trending #{index + 1}
          </span>
          {type && (
            <span style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.16em', color: tColor, padding: '3px 10px', borderRadius: 999, border: `1px solid ${tColor}66`, background: C.veil }}>
              {typeLabel(type)}
            </span>
          )}
          {entry && (
            <span style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em', color: C.crystal, padding: '3px 10px', borderRadius: 999, border: `1px solid ${C.crystal}66`, background: C.veil }}>
              {entry.status}
            </span>
          )}
        </div>
        <h2 style={{
          margin: 0, fontFamily: FONT.display, fontWeight: 700, color: C.text, lineHeight: 1.1, letterSpacing: '0.03em',
          fontSize: isCompact ? 24 : 'clamp(28px, 3vw, 44px)', textShadow: '0 2px 24px rgba(0,0,0,0.7)', overflowWrap: 'anywhere',
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{title}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px 12px', flexWrap: 'wrap', fontSize: 12.5, color: C.textMuted }}>
          {score && <span style={{ fontFamily: FONT.display, fontWeight: 700, color: C.gold, fontSize: 14 }}>★ {score}</span>}
          {year && <span>{year}</span>}
          {genres.length > 0 && <span style={{ overflowWrap: 'anywhere' }}>{genres.join(' · ')}</span>}
        </div>
        {overview && (
          <p style={{
            margin: 0, fontSize: isCompact ? 13.5 : 15, lineHeight: 1.6, color: C.textMuted, maxWidth: '60ch',
            display: '-webkit-box', WebkitLineClamp: isCompact ? 2 : 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere',
          }}>{overview}</p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
          <Link
            to={infoPath(item.id, 'tv')}
            state={MID_NAV}
            aria-label={`View ${title}`}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 22px', borderRadius: 999, boxSizing: 'border-box',
              fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', textDecoration: 'none',
              color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9A856)`, boxShadow: `0 0 24px ${C.gold}44`,
            }}
          >
            View
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
          <QuickMenu item={item} kind="tv" disc={40} hit={44} solid />
        </div>
      </div>
    </div>
  )
}

function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

const frame = isCompact => ({
  borderRadius: isCompact ? 18 : 24, marginBottom: isCompact ? 28 : 40,
  height: isCompact ? 'min(440px, 115vw)' : 'clamp(340px, 36vw, 470px)',
  boxShadow: '0 30px 80px rgba(0,0,0,0.45)', boxSizing: 'border-box',
})

// Prev/next on phones: vertically centred on the image, at its edges
const sideBtn = side => ({ position: 'absolute', zIndex: 3, [side]: 8, top: '20%' })

const ctl = {
  width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0, cursor: 'pointer',
  color: C.text, background: 'rgba(9,16,21,0.78)', border: `1px solid ${C.borderGold}`,
}

// ── Links to the realm's other pages ─────────────────────────────────────────
const LINK_ICONS = {
  rank: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 20v-6M12 20V6M19 20v-9" /><path d="M3 20h18" /></svg>,
  compare: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>,
  browse: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
}

export function RealmLinks({ isCompact }) {
  const compareTo = compareHref('drama', readCompareSet('drama'))
  const pill = color => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxSizing: 'border-box',
    minHeight: 44, padding: isCompact ? '0 14px' : '0 18px', borderRadius: 999,
    fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
    color, background: 'rgba(9,16,21,0.7)', border: `1px solid ${color}55`, textDecoration: 'none', whiteSpace: 'nowrap',
    flex: isCompact ? '1 1 auto' : 'none',
  })
  return (
    <nav aria-label="More of Midgard" className="mid-section" style={{ display: 'flex', flexWrap: 'wrap', gap: isCompact ? 8 : 10, marginBottom: isCompact ? 36 : 52 }}>
      <Link to="?page=Rankings" state={MID_NAV} className="mid-pill-link" style={pill(C.gold)}>{LINK_ICONS.rank}Rankings</Link>
      <Link to="?page=Rankings&tab=trending" state={MID_NAV} className="mid-pill-link" style={pill(C.aurora)}>{LINK_ICONS.rank}Trending chart</Link>
      <Link to={compareTo} state={MID_NAV} className="mid-pill-link" style={pill(C.crystal)}>{LINK_ICONS.compare}Compare</Link>
      <Link to="?page=Browse" state={MID_NAV} className="mid-pill-link" style={pill(C.primary)}>{LINK_ICONS.browse}Browse all</Link>
    </nav>
  )
}
