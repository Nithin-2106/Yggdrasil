// Dashboard additions: the spotlight (a rotating banner of trending titles),
// "Coming soon" (the most anticipated unreleased anime with a countdown)
// and links to Rankings and Compare. The spotlight and Coming soon share one
// AniList request (useDashboardExtras in the Dashboard).
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { C, FONT } from './theme'
import { InlineError } from './feedback'
import { infoTo, rankingsTo } from './infoLink'
import { useAnimeList, useListStatus, addEntry, fieldsFromMedia, showUndo, removeEntryLocal } from './listStore'
import { STATUS_CONFIG } from './entryShared'
import { plainText } from '../../utils/preview'
import { compareHref, readCompareSet } from '../../utils/compare'
import { titleOf, scoreOf, comingText, FORMAT_LABEL, yearOf } from './extrasUtil'
import { SectionHead, MediaTile, Rail, TileSkeletons, ChevronIcon } from './extrasUi'

const ROTATE_MS = 8000
const SLIDES = 5

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const on = e => setReduced(e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return visible
}

// "+ Plan to watch", or the title's status when it's already in the list
function HeroListButton({ item }) {
  const { signedIn, status } = useAnimeList()
  const inList = useListStatus(item.id)
  const [busy, setBusy] = useState(false)
  if (!signedIn || status !== 'ready') return null
  if (inList) {
    const cfg = STATUS_CONFIG[inList] || { color: C.primary, rune: 'ᚨ' }
    return (
      <span className="alf-x-btn" style={{ color: cfg.color, borderColor: `${cfg.color}66`, background: `${cfg.color}14`, cursor: 'default' }}>
        <span aria-hidden="true">{cfg.rune}</span>In your list · {inList}
      </span>
    )
  }
  const add = () => {
    if (busy) return
    const fields = fieldsFromMedia(item)
    setBusy(true)
    addEntry(fields, 'Plan to Watch')
      .then(created => {
        if (created?._id) {
          showUndo(`Added “${fields.title}” as Plan to Watch`, async () => {
            await axios.delete(`/api/media/anime/${created._id}`)
            removeEntryLocal(created._id)
          })
        }
      })
      .catch(() => showUndo(`Couldn’t add “${fields.title}”. Try again.`))
      .finally(() => setBusy(false))
  }
  return (
    <button type="button" className="alf-x-btn jade" onClick={add} disabled={busy} aria-busy={busy || undefined}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      {busy ? 'Adding…' : 'Plan to watch'}
    </button>
  )
}

function PauseIcon({ paused }) {
  return paused
    ? <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
    : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1" /><rect x="13.9" y="5" width="3.6" height="14" rx="1" /></svg>
}

/** The rotating spotlight at the top of the Dashboard. */
export function DashboardSpotlight({ extras }) {
  const reduced = useReducedMotion()
  const visible = usePageVisible()
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [stopped, setStopped] = useState(false) // the reader pressed Pause
  const touch = useRef(null)

  const all = extras.data?.spotlight || []
  // Titles with real banner art first, then the rest
  const slides = [...all.filter(m => m.bannerImage), ...all.filter(m => !m.bannerImage)].slice(0, SLIDES)
  const count = slides.length
  const i = count ? index % count : 0

  const go = useCallback(d => setIndex(n => (count ? (n + d + count) % count : 0)), [count])
  const paused = stopped || hovered || focused || !visible || reduced

  useEffect(() => {
    if (paused || count < 2) return undefined
    const t = setTimeout(() => go(1), ROTATE_MS)
    return () => clearTimeout(t)
  }, [paused, count, index, go])

  if (extras.status === 'error') {
    return <InlineError message="Couldn’t load the spotlight from AniList." onRetry={extras.retry} style={{ marginBottom: 32 }} />
  }
  if (extras.status !== 'ready') {
    return <div className="alf-x-shimmer" aria-hidden="true" style={{ height: 420, borderRadius: 24, marginBottom: 40 }} />
  }
  if (!count) return null

  const m = slides[i]
  const title = titleOf(m)
  const score = scoreOf(m)
  const synopsis = plainText(m.description)
  const meta = [FORMAT_LABEL[m.format] || m.format, yearOf(m), m.episodes ? `${m.episodes} eps` : null].filter(Boolean)

  const onTouchStart = e => { touch.current = e.touches[0] ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null }
  const onTouchEnd = e => {
    const s = touch.current
    touch.current = null
    const t = e.changedTouches[0]
    if (!s || !t) return
    const dx = t.clientX - s.x
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - s.y)) go(dx < 0 ? 1 : -1)
  }

  return (
    <section
      className="alf-x-hero alf-section"
      aria-roledescription="carousel"
      aria-label="Spotlight: trending anime"
      style={{ marginBottom: 40 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className={`alf-x-hero-bg${m.bannerImage ? '' : ' cover'}`} aria-hidden="true" key={`bg-${m.id}`}>
        <img src={m.bannerImage || m.coverImage?.extraLarge || m.coverImage?.large} alt="" />
      </div>
      <div className="alf-x-hero-shade" aria-hidden="true" />

      <div
        className="alf-x-hero-body"
        role="group"
        aria-roledescription="slide"
        aria-label={`${i + 1} of ${count}: ${title}`}
        aria-live={paused ? 'polite' : 'off'}
      >
        <Link to={infoTo(m.id)} className="alf-x-hero-poster" tabIndex={-1} aria-hidden="true">
          <img src={m.coverImage?.large || m.coverImage?.extraLarge} alt="" />
        </Link>
        <div className="alf-x-hero-text" key={m.id}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.26em', color: C.gold, textTransform: 'uppercase' }}>
            <span>Spotlight · #{i + 1} trending</span>
          </div>
          <h2 className="alf-x-hero-title"><Link to={infoTo(m.id)}>{title}</Link></h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.08em', color: C.textMuted }}>
            {score && <span style={{ color: C.gold, fontWeight: 700, fontSize: 14 }}>★ {score}</span>}
            {meta.map(x => <span key={x}>· {x}</span>)}
          </div>
          {m.genres?.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              {m.genres.slice(0, 4).map(g => (
                <span key={g} style={{ fontSize: 10.5, letterSpacing: '0.08em', color: C.text, padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(7,11,22,0.5)', fontFamily: FONT.display }}>{g}</span>
              ))}
            </div>
          )}
          {synopsis && <p className="alf-x-hero-syn">{synopsis}</p>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to={infoTo(m.id)} className="alf-x-btn solid" data-no-preview="">View</Link>
            <HeroListButton item={m} />
          </div>
        </div>
      </div>

      {count > 1 && (
        <div className="alf-x-hero-ctrl">
          <button type="button" onClick={() => go(-1)} aria-label="Previous title"><ChevronIcon dir={-1} /></button>
          <div className="alf-x-dots" role="group" aria-label="Choose a title">
            {slides.map((s, n) => (
              <button key={s.id} type="button" className="alf-x-dot" onClick={() => setIndex(n)} aria-current={n === i ? 'true' : undefined} aria-label={`Show ${titleOf(s)}`}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Next title"><ChevronIcon dir={1} /></button>
          {!reduced && (
            <button type="button" onClick={() => setStopped(s => !s)} aria-label={stopped ? 'Resume rotation' : 'Pause rotation'} aria-pressed={stopped}>
              <PauseIcon paused={stopped} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/** Most anticipated titles that haven't started yet. */
export function ComingSoonSection({ extras, isCompact }) {
  const [now] = useState(() => Date.now())
  const w = isCompact ? 112 : 150
  if (extras.status === 'error') {
    return (
      <section style={{ marginBottom: isCompact ? 44 : 64 }}>
        <SectionHead title="Coming Soon" rune="ᚾ" />
        <InlineError message="Couldn’t load upcoming titles from AniList." onRetry={extras.retry} />
      </section>
    )
  }
  const items = extras.data?.soon || []
  if (extras.status === 'ready' && !items.length) return null
  return (
    <section className="alf-section" style={{ marginBottom: isCompact ? 44 : 64 }} aria-label="Coming soon">
      <SectionHead
        title="Coming Soon" rune="ᚾ" count={items.length}
        right={<Link className="alf-x-seeall" to="/alfheim?page=Browse&browse=upcoming">See all <ChevronIcon size={11} /></Link>}
      />
      {extras.status !== 'ready'
        ? <TileSkeletons count={isCompact ? 4 : 7} width={w} />
        : (
          <Rail label="Coming soon">
            {items.map(m => (
              <MediaTile key={m.id} media={m} width={w} corner={null} badge={comingText(m, now)} badgeColor={C.primary}
                sub={[FORMAT_LABEL[m.format] || m.format, m.popularity ? `${m.popularity.toLocaleString()} waiting` : null].filter(Boolean).join(' · ')} />
            ))}
          </Rail>
        )}
    </section>
  )
}

const linkIcons = {
  rankings: <path d="M5 20V11M12 20V5M19 20v-6M3 20h18" />,
  compare: <><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></>,
}

/** Rankings and Compare, under the spotlight. */
export function RealmLinks({ isCompact }) {
  const icon = d => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  return (
    <nav aria-label="Discover" style={{ display: 'flex', flexWrap: 'wrap', gap: isCompact ? 8 : 10, marginBottom: isCompact ? 18 : 24 }}>
      <Link to={rankingsTo()} className="alf-x-btn" style={{ minHeight: 44 }}>{icon(linkIcons.rankings)}Rankings</Link>
      <Link to={rankingsTo({ tab: 'season' })} className="alf-x-btn" style={{ minHeight: 44 }}>Top this season</Link>
      <Link to={compareHref('anime', readCompareSet('anime'))} className="alf-x-btn jade" style={{ minHeight: 44 }}>{icon(linkIcons.compare)}Compare</Link>
    </nav>
  )
}
