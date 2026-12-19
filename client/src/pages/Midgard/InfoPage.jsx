import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { withCache } from '../../utils/apiCache'
import { safeFetch } from '../../utils/tmdbSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { Filigree, RuneStone, SerpentEmblem, KnotRule } from './ornaments'
import { clickable } from './a11y'
import EntryModal from './EntryModal'
import { API, STATUS_CONFIG, detectType, myRatingColor, episodeProgress, typeLabel, progressLabel, MID_NAV } from './entryShared'
import { useDialog } from './useDialog'
import { useMyList } from './myListStore'
import { usePageTitle } from '../../hooks/usePageTitle'
import { tmdbPosterProps, ratingLabel } from '../../utils/display'
import EntryHistory from '../../components/EntryHistory'
import WhereToWatch from '../../components/WhereToWatch'
import DramaFranchise from './DramaFranchise'
import EpisodeList from './EpisodeList'
import InfoRecommendations from './InfoRecommendations'
import { personPath } from './midgardData'
import { compareWithHref } from '../../utils/compare'

const TMDB_BASE = '/api/tmdb'
const IMG_BASE  = 'https://image.tmdb.org/t/p'

function typeColor(type) { return TYPE_COLOR[type] || C.primary }

function formatDate(iso) {
  if (!iso) return null
  // Stored dates are UTC midnight — format in UTC so they don't shift a day
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// TMDB air dates are plain 'YYYY-MM-DD' strings
function formatAirDate(str) {
  if (!str) return null
  const d = new Date(`${str}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The show plus its cast, images, videos and keywords in ONE TMDB request
// (append_to_response) instead of five. Kept in memory for 10 minutes so
// going back and forth between titles doesn't refetch. A request that
// stalls is given up after 8s so the page shows its error + Retry.
const DETAIL_TTL = 10 * 60 * 1000
const TMDB_TIMEOUT = 8000
const fetchDrama = id =>
  withCache(`tmdb:tv:${id}`, DETAIL_TTL, async () => {
    const body = await safeFetch(`${TMDB_BASE}?path=tv/${id}&append_to_response=credits,images,videos,keywords,recommendations`, TMDB_TIMEOUT)
    if (!body?.id) throw new Error(`Failed to load tv/${id}`)
    return body
  })

// A film's details under the series field names the page reads (name,
// first_air_date, keywords.results…), with `runtime` kept as the film's.
// Production companies stand in for networks.
function normalizeMovie(d) {
  const countries = Array.isArray(d.origin_country) && d.origin_country.length
    ? d.origin_country
    : (d.production_countries || []).map(c => c.iso_3166_1).filter(Boolean)
  return {
    ...d,
    name: d.title,
    original_name: d.original_title,
    first_air_date: d.release_date,
    origin_country: countries,
    keywords: { results: d.keywords?.keywords || d.keywords?.results || [] },
    networks: (d.production_companies || []).slice(0, 4),
  }
}

// The film plus its extras in one request; if the proxy refuses the extras,
// the bare film still loads.
const fetchFilm = id =>
  withCache(`tmdb:movie:${id}`, DETAIL_TTL, async () => {
    let body
    try {
      body = await safeFetch(`${TMDB_BASE}?path=movie/${id}&append_to_response=credits,images,videos,keywords,recommendations`, TMDB_TIMEOUT)
    } catch (err) {
      if (/HTTP 404/.test(err.message)) throw err
      body = await safeFetch(`${TMDB_BASE}?path=movie/${id}`, TMDB_TIMEOUT)
    }
    if (!body?.id) throw new Error(`Failed to load movie/${id}`)
    return normalizeMovie(body)
  })

const fetchTitle = (kind, id) => (kind === 'movie' ? fetchFilm(id) : fetchDrama(id))

// "2h 14m" / "48m"
function filmRuntime(min) {
  const m = Number(min) || 0
  if (!m) return null
  const h = Math.floor(m / 60)
  return h ? `${h}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m}m`
}

// TMDB ids are positive integers; anything else can't load
const isValidTmdbId = id => /^\d+$/.test(String(id ?? '')) && Number(id) > 0

// When TMDB has no English overview, the show's own language often has one.
// TMDB's `language` takes ISO 639-1; its original_language uses 'cn' for
// Cantonese, which shares the Chinese translations.
const ORIGINAL_SYNOPSIS_LANGS = { ko: 'ko', zh: 'zh', cn: 'zh', ja: 'ja' }
const fetchOriginalOverview = (id, lang, kind = 'tv') =>
  withCache(`tmdb:${kind}:${id}:overview:${lang}`, DETAIL_TTL, async () => {
    const body = await safeFetch(`${TMDB_BASE}?path=${kind}/${id}&language=${lang}`, TMDB_TIMEOUT)
    if (!body?.id) throw new Error(`Failed to load ${kind}/${id} (${lang})`)
    return (body.overview || '').trim()
  })

// ── Shared UI ─────────────────────────────────────────────────────────────────

function SectionDivider({ title, rune, right }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {rune && <RuneStone rune={rune} color={C.gold} size={30} />}
        <h3 style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, letterSpacing: '0.3em', color: C.text, margin: 0, textTransform: 'uppercase' }}>
          {title}
        </h3>
        <div style={{ flex: 1 }} />
        {right && <span style={{ fontSize: 11, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.12em' }}>{right}</span>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

function Panel({ children, style, accent = C.gold }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      background: 'linear-gradient(180deg, rgba(21,35,46,0.72), rgba(14,24,32,0.6))',
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={accent} size={12} opacity={0.45} />
      {children}
    </div>
  )
}

const tinyLabel = { fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display, fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

function SkeletonBlock({ w = '100%', h = '16px', style = {} }) {
  return <div style={{ width: w, height: h, borderRadius: 8, ...shimmerBg, ...style }} />
}

function Spinner({ isCompact }) {
  return (
    <div style={{ padding: '0 0 60px' }}>
      <SkeletonBlock w="120px" h="14px" style={{ marginBottom: 36 }} />
      <div style={{ display: 'flex', gap: isCompact ? 24 : 52, flexWrap: 'wrap', marginBottom: 60, justifyContent: isCompact ? 'center' : 'flex-start' }}>
        <SkeletonBlock w={isCompact ? '200px' : '250px'} h={isCompact ? '290px' : '360px'} style={{ flexShrink: 0, borderRadius: 16 }} />
        <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <SkeletonBlock w="80px" h="26px" />
            <SkeletonBlock w="80px" h="26px" />
          </div>
          <SkeletonBlock w="70%" h="44px" />
          <SkeletonBlock w="40%" h="20px" />
          <div style={{ display: 'flex', gap: 36 }}>
            <SkeletonBlock w="80px" h="60px" />
            <SkeletonBlock w="80px" h="60px" />
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {[90, 70, 110, 80].map((w, i) => <SkeletonBlock key={i} w={`${w}px`} h="26px" />)}
          </div>
        </div>
      </div>
      <SkeletonBlock w="160px" h="14px" style={{ marginBottom: 16 }} />
      <SkeletonBlock w="100%" h="90px" style={{ marginBottom: 56 }} />
      <SkeletonBlock w="100px" h="14px" style={{ marginBottom: 16 }} />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`, gap: '18px 14px' }}>
        {Array.from({ length: isCompact ? 6 : 12 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SkeletonBlock h="0" style={{ aspectRatio: '3 / 4', height: 'auto', borderRadius: 12 }} />
            <SkeletonBlock w="80%" h="12px" />
            <SkeletonBlock w="60%" h="10px" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Portrait card (cast) ──────────────────────────────────────────────────────
function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub }) {
  const [hov, setHov] = useState(false)
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <div style={{ aspectRatio: '3 / 4', background: C.surface, borderRadius: 12, border: `1px solid ${hov ? accent + '88' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s, box-shadow .25s', boxShadow: hov ? `0 14px 34px rgba(0,0,0,0.6), 0 0 20px ${accent}22` : '0 6px 16px rgba(0,0,0,0.35)' }}>
        {image ? <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(26)}
        {badge && (
          <div style={{ position: 'absolute', bottom: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${accent}66`, fontSize: 8.5, color: accent, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.12em' }}>{badge}</div>
        )}
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={accent} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {name}
      </div>
      {sub && (
        <div style={{ fontSize: italicSub ? 13 : 10, color: subColor || C.textDim, marginTop: 3, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </div>
      )}
    </div>
  )
}

// TMDB cast: the actor's portrait, with the role they play underneath. The
// card links to the actor's page (their whole filmography).
function CastCard({ person }) {
  const card = (
    <PortraitCard
      image={person.profile_path ? `${IMG_BASE}/w185${person.profile_path}` : null}
      name={person.name}
      sub={person.character} italicSub
      accent={C.primary}
    />
  )
  if (person.id == null) return card
  return (
    <Link
      to={personPath(person.id)}
      state={MID_NAV}
      aria-label={person.character ? `${person.name} as ${person.character}` : person.name}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', borderRadius: 12, minWidth: 0 }}
    >
      {card}
    </Link>
  )
}

// "Created by" (series) / "Directed by" (films), each name a link to that
// person's page
function MakersLine({ label, people, isCompact }) {
  if (!people.length) return null
  return (
    <div style={{ fontSize: 13, color: C.textDim, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 8px', justifyContent: isCompact ? 'center' : 'flex-start', maxWidth: '100%' }}>
      <span style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.textMuted }}>{label}</span>
      {people.map((p, i) => (
        <span key={p.id} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8 }}>
          {i > 0 && <span aria-hidden="true" style={{ color: C.textDim }}>·</span>}
          <Link to={personPath(p.id)} state={MID_NAV} className="mid-maker-link" style={{ color: C.primary, textDecoration: 'none', borderBottom: `1px solid ${C.primary}44`, overflowWrap: 'anywhere', display: 'inline-flex', alignItems: 'center', minHeight: isCompact ? 44 : 'auto' }}>
            {p.name}
          </Link>
        </span>
      ))}
    </div>
  )
}

// ── Lightbox ──────────────────────────────────────────────────────────────────
function LightboxChevron({ dir }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// Full-size viewer over a list of images: previous/next buttons, Left/Right
// arrow keys and a horizontal swipe on touch screens, plus an "n / total"
// counter. Clicking the dark backdrop closes it.
// Big enough for the viewer without pulling the multi-megabyte originals:
// w1280 backdrops and w780 posters, originals only on very wide screens.
function viewerSize(isBack) {
  if (typeof window !== 'undefined' && window.innerWidth > 1600) return 'original'
  return isBack ? 'w1280' : 'w780'
}

function Lightbox({ images, index, onIndex, onClose, isBack }) {
  // Focus moves in on open and back to the tile on close; Escape closes;
  // the page behind doesn't scroll.
  const dialogRef = useDialog(onClose)
  const total = images.length
  const img = images[index]
  const many = total > 1
  const go = useCallback(step => onIndex(i => (i + step + total) % total), [onIndex, total])
  const swipe = useRef(null)

  useEffect(() => {
    if (!many) return
    const onKey = e => {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); go(-1) }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [many, go])

  const onTouchStart = e => {
    const t = e.touches[0]
    swipe.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = e => {
    const start = swipe.current
    swipe.current = null
    if (!start || !many) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x, dy = t.clientY - start.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }

  const navBtn = side => ({
    position: 'absolute', top: '50%', [side]: 'max(12px, env(safe-area-inset-' + side + ', 0px))', transform: 'translateY(-50%)',
    width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0,
    background: 'rgba(9,16,21,0.82)', border: `1px solid ${C.borderGold}`, color: C.gold,
    cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.6)', zIndex: 2,
  })

  return (
    <div
      ref={dialogRef} tabIndex={-1}
      role="dialog" aria-modal="true" aria-label={many ? `Image ${index + 1} of ${total}` : 'Image preview'}
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ outline: 'none', position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(3,7,10,0.96)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', padding: 16, animation: 'fadeIn .25s ease' }}
    >
      <button
        type="button" onClick={onClose} aria-label="Close image"
        style={{ position: 'absolute', top: 'calc(16px + env(safe-area-inset-top, 0px))', right: 16, width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: `1px solid ${C.borderGold}`, color: C.text, fontSize: 22, cursor: 'pointer', lineHeight: 1, zIndex: 2 }}
      >×</button>
      {many && (
        <div aria-live="polite" style={{
          position: 'absolute', top: 'calc(26px + env(safe-area-inset-top, 0px))', left: '50%', transform: 'translateX(-50%)',
          fontFamily: FONT.display, fontSize: 12, fontWeight: 600, letterSpacing: '0.2em', color: C.gold,
          padding: '4px 12px', borderRadius: 999, background: C.veil, border: `1px solid ${C.borderGold}`, whiteSpace: 'nowrap',
        }}>{index + 1} / {total}</div>
      )}
      {many && (
        <button type="button" aria-label="Previous image" onClick={e => { e.stopPropagation(); go(-1) }} style={navBtn('left')}>
          <LightboxChevron dir={-1} />
        </button>
      )}
      {img && (
        <img
          key={img.file_path}
          src={`${IMG_BASE}/${viewerSize(isBack)}${img.file_path}`} alt=""
          style={{ maxWidth: '100%', maxHeight: '86vh', objectFit: 'contain', borderRadius: 12, border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 90px rgba(0,0,0,0.8)' }}
        />
      )}
      {many && (
        <button type="button" aria-label="Next image" onClick={e => { e.stopPropagation(); go(1) }} style={navBtn('right')}>
          <LightboxChevron dir={1} />
        </button>
      )}
    </div>
  )
}

// ── Image grid ────────────────────────────────────────────────────────────────
function ImageTile({ img, isBack, index, onOpen }) {
  const [hov, setHov] = useState(false)
  return (
    <div
      {...clickable(() => onOpen(index), true, { role: 'button' })}
      aria-label={`Open ${isBack ? 'backdrop' : 'poster'} ${index + 1}`}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ aspectRatio: isBack ? '16 / 9' : '2 / 3', overflow: 'hidden', position: 'relative', cursor: 'zoom-in', borderRadius: 10, background: C.surface, border: `1px solid ${hov ? C.primary + '77' : 'rgba(255,255,255,0.06)'}`, transition: 'border-color .25s', boxShadow: '0 6px 16px rgba(0,0,0,0.35)' }}
    >
      <img
        src={`${IMG_BASE}/${isBack ? 'w300' : 'w154'}${img.file_path}`} alt="" loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform .5s cubic-bezier(.16,1,.3,1)' }}
      />
      <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={C.primary} size={8} opacity={0.9} /></div>
    </div>
  )
}

function ImageGrid({ images, type = 'backdrop', isCompact }) {
  const [lightbox, setLightbox] = useState(null)
  const [showAll, setShowAll]   = useState(false)
  const isBack  = type === 'backdrop'
  const visible = showAll ? images : images.slice(0, 6)
  const minCol  = isBack ? (isCompact ? 140 : 200) : (isCompact ? 90 : 110)
  const closeLightbox = useCallback(() => setLightbox(null), [])
  // The viewer steps through every image of this kind, not only the shown ones
  const stepLightbox = useCallback(update => setLightbox(i => (i == null ? i : update(i))), [])

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${minCol}px, 1fr))`, gap: 10 }}>
        {visible.map((img, i) => (
          <ImageTile key={img.file_path || i} img={img} isBack={isBack} index={i} onOpen={setLightbox} />
        ))}
      </div>
      {images.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll(s => !s)}
          aria-expanded={showAll}
          style={{ marginTop: 16, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 22px', minHeight: 40, cursor: 'pointer', transition: 'border-color .2s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44' }}
        >{showAll ? '▲ Show Less' : `▼ Show All ${images.length}`}</button>
      )}
      {lightbox != null && images[lightbox] && (
        <Lightbox images={images} index={lightbox} onIndex={stepLightbox} onClose={closeLightbox} isBack={isBack} />
      )}
    </div>
  )
}

// ── Trailer section ───────────────────────────────────────────────────────────
// Trailers and teasers first, then any other YouTube videos (clips, etc.)
function playableVideos(videos) {
  const yt = (videos || []).filter(v => v.site === 'YouTube' && v.key)
  return [...yt.filter(isTrailer), ...yt.filter(v => !isTrailer(v))]
}
const isTrailer = v => v.type === 'Trailer' || v.type === 'Teaser'

function TrailerSection({ videos, isCompact }) {
  const trailers = playableVideos(videos)
  const [activeKey, setActiveKey] = useState(trailers[0]?.key ?? null)
  const [playing, setPlaying]     = useState(false)
  if (!trailers.length) return <div style={{ color: C.textDim, fontSize: 13 }}>No trailers available</div>

  const featured = trailers.find(v => v.key === activeKey) || trailers[0]
  const thumb = `https://img.youtube.com/vi/${featured.key}/hqdefault.jpg`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: isCompact ? '100%' : 640, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${C.borderGold}`, boxShadow: '0 18px 44px rgba(0,0,0,0.55)', background: C.bg }}>
        {!playing ? (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play trailer: ${featured.name}`} style={{ position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer', background: C.bg }}>
            <img src={thumb} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(3,7,10,0.2), rgba(3,7,10,0.65))' }}>
              <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${C.gold}, #D9A856)`, boxShadow: `0 0 0 8px ${C.gold}22, 0 0 30px ${C.gold}66` }}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={C.bg} /></svg>
              </span>
            </span>
            <span style={{ position: 'absolute', left: 14, right: 14, bottom: 12, textAlign: 'left', fontSize: 12, color: C.text, fontFamily: FONT.display, letterSpacing: '0.06em', textShadow: '0 1px 8px rgba(0,0,0,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {featured.name}
            </span>
          </button>
        ) : (
          <iframe
            key={featured.key}
            src={`https://www.youtube.com/embed/${featured.key}?autoplay=1`}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
            allow="autoplay; encrypted-media" allowFullScreen title={featured.name || 'Trailer'}
          />
        )}
      </div>

      {/* Other trailers */}
      {trailers.length > 1 && (
        <div className="hide-scroll" style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 6, maxWidth: '100%' }}>
          {trailers.map(v => {
            const on = v.key === featured.key
            return (
              <button
                key={v.key} type="button" aria-pressed={on}
                onClick={() => { setActiveKey(v.key); setPlaying(true) }}
                style={{ flexShrink: 0, width: isCompact ? 150 : 190, padding: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
              >
                <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', border: `1px solid ${on ? C.gold : 'rgba(255,255,255,0.08)'}`, transition: 'border-color .2s', background: C.surface }}>
                  <img src={`https://img.youtube.com/vi/${v.key}/mqdefault.jpg`} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: on ? 1 : 0.75, transition: 'opacity .2s' }} />
                  <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                    <span style={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', background: on ? C.gold : 'rgba(3,7,10,0.7)', border: `1px solid ${C.gold}88` }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={on ? C.bg : C.gold} /></svg>
                    </span>
                  </span>
                </div>
                <div style={{ marginTop: 6, fontSize: 11, color: on ? C.gold : C.textMuted, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{v.name}</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── A metric in the hero (score, votes…) ─────────────────────────────────────
function HeroStat({ label, rune, children, sub }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      {children}
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

// ── Main InfoPage ─────────────────────────────────────────────────────────────
// The shell passes the TMDB id from the URL (?id=) and the kind (&kind=movie
// for a film; a series otherwise).
export default function InfoPage({ tmdbId, kind = 'tv', onBack }) {
  const validId = isValidTmdbId(tmdbId)
  const isFilm = kind === 'movie'
  const myList = useMyList()
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  const trailerSectionRef = useRef(null)

  const [data, setData]         = useState(null)
  const [credits, setCredits]   = useState(null)
  const [images, setImages]     = useState(null)
  const [videos, setVideos]     = useState(null)
  const [keywords, setKeywords] = useState([])
  const [existing, setExisting] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  // The entry the modal was opened for. Captured on open so the modal keeps
  // its form (and its key) if the session ends mid-edit and myEntry drops
  // to null; it only changes when a duplicate add switches it to edit mode.
  const [modalEntry,   setModalEntry]   = useState(null)
  const [showAllCast,  setShowAllCast]  = useState(false)
  const [showTrailers, setShowTrailers] = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)
  const [attempt, setAttempt]   = useState(0)
  // Shown in the modal after a duplicate add switched it to edit mode
  const [modalNote, setModalNote] = useState('')
  // { text, lang } when the English overview is empty
  const [origSynopsis, setOrigSynopsis] = useState(null)
  // The signed-in user whose list was last checked for this drama. Until
  // that check finishes the list button shows a neutral placeholder rather
  // than flashing "Add to My List" (signed out: no check, Add right away).
  const [checkedFor, setCheckedFor] = useState(undefined)

  usePageTitle(data ? `${data.name || data.original_name} · Midgard` : 'Midgard')

  // Re-reads the user's entry after a modal save that didn't return it.
  // Skips the list lookup entirely when nobody is signed in.
  const fetchExisting = useCallback(async (tmdbIdToMatch, isCancelled = () => false) => {
    if (!user) return
    try {
      const r = await axios.get(API, { params: { tmdbId: tmdbIdToMatch, tmdbKind: kind } })
      if (isCancelled()) return
      setExisting(Array.isArray(r.data) ? (r.data[0] ?? null) : null)
    } catch {
      // list lookup failed — the page still works without it
    }
    if (!isCancelled()) setCheckedFor(user)
  }, [user, kind])

  // The user's own entry, looked up by the TMDB id from the URL alongside
  // the TMDB request (not after it). Waits for auth to settle, so a reload
  // doesn't first look up "nobody" and flash the Add button. If TMDB is down
  // it still finds the entry, so it can be edited or deleted from the
  // failure screen.
  useEffect(() => {
    if (!validId || authLoading || !user) return
    let cancelled = false
    axios.get(API, { params: { tmdbId: Number(tmdbId) || tmdbId, tmdbKind: kind } })
      .then(r => { if (!cancelled) setExisting(Array.isArray(r.data) ? (r.data[0] ?? null) : null) })
      .catch(() => { /* list lookup failed — the page still works without it */ })
      .finally(() => { if (!cancelled) setCheckedFor(user) })
    return () => { cancelled = true }
  }, [tmdbId, kind, validId, authLoading, user, attempt])

  // The shell keys this page by id, so a new drama always remounts with
  // fresh state — no manual reset needed here.
  useEffect(() => {
    if (!validId) return
    let cancelled = false
    // (Scroll position is handled by the shell: top on a new page, restored on Back.)

    fetchTitle(kind, tmdbId)
      .then(d => {
        if (cancelled) return
        setData(d)
        setCredits(d.credits || null)
        setImages(d.images || null)
        setVideos(d.videos || null)
        setKeywords((d.keywords?.results || []).slice(0, 20))
        const lang = ORIGINAL_SYNOPSIS_LANGS[(d.original_language || '').toLowerCase()]
        if (!(d.overview || '').trim() && lang) {
          fetchOriginalOverview(d.id, lang, kind)
            .then(text => { if (!cancelled && text) setOrigSynopsis({ text, lang }) })
            .catch(() => { /* no synopsis either way */ })
        }
      })
      .catch(err => {
        if (cancelled) return
        console.error('InfoPage fetch error:', err)
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [tmdbId, kind, validId, attempt])

  // Signed out: nothing to check. Signed in: wait for this user's lookup
  // (or the realm's shared list, once that has loaded).
  const entryKnown = !authLoading && (!user || checkedFor === user || myList.ready)
  // The shared list wins once loaded, so quick changes, deletes and Undo
  // elsewhere show here too. Signing out drops the entry from view.
  const myEntry = !user ? null : myList.ready ? myList.find(kind, tmdbId) : existing

  const retry = () => { setLoading(true); setAttempt(a => a + 1) }

  const openModal  = () => { setModalEntry(myEntry); setShowModal(true) }
  const closeModal = useCallback(() => { setShowModal(false); setModalNote('') }, [])

  // Adding a title that's already in the list (409): show the stored entry
  // in edit mode instead of failing.
  const handleConflict = async () => {
    const r = await axios.get(API, { params: { tmdbId: data?.id ?? tmdbId, tmdbKind: kind } })
    const entry = Array.isArray(r.data) ? (r.data[0] ?? null) : null
    if (!entry) return false
    setExisting(entry)
    myList.upsert(entry)
    setModalEntry(entry)
    setModalNote('This was already in your list — showing your entry.')
    return true
  }

  const toggleTrailers = () => {
    const next = !showTrailers
    setShowTrailers(next)
    if (next) {
      setTimeout(() => {
        trailerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }

  // After a save, use the entry the API sent back (or look it up again)
  const handleSaved = (saved, matchId) => {
    setShowModal(false)
    setModalNote('')
    if (saved) setExisting(saved)
    else fetchExisting(matchId)
  }
  const handleDeleted = () => { setShowModal(false); setModalNote(''); setExisting(null) }

  if (!validId || (!loading && !data)) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 16px', textAlign: 'center' }}>
      <SerpentEmblem size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>The tide carried this tale away. Failed to load {isFilm ? 'film' : 'drama'} information.</div>
      {(validId || onBack) && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {/* A malformed id can't load however often it's retried */}
          {validId && <button type="button" onClick={retry} style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.22em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9A856)`, border: 'none', borderRadius: 999, padding: '0 24px', minHeight: 44, cursor: 'pointer' }}>RETRY</button>}
          {onBack && (
            <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer' }}>← BACK</button>
          )}
          {myEntry && (
            <button
              type="button" onClick={openModal}
              style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
              EDIT MY ENTRY
            </button>
          )}
        </div>
      )}
      {showModal && modalEntry && (
        <EntryModal
          key={modalEntry._id}
          tmdbData={null}
          existingEntry={modalEntry}
          kind={kind}
          onClose={closeModal}
          onSaved={(saved) => handleSaved(saved, tmdbId)}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )

  if (loading) return <Spinner isCompact={isCompact} />

  // ── Derived values ──────────────────────────────────────────────────────────
  const type         = detectType(data)
  const tColor       = typeColor(type)
  // Faded behind the hero: w780 is plenty on phones, w1280 on wide screens
  const backdrop     = data.backdrop_path ? `${IMG_BASE}/${isCompact ? 'w780' : 'w1280'}${data.backdrop_path}` : null
  const poster       = data.poster_path   ? `${IMG_BASE}/w500${data.poster_path}`    : null
  const year         = data.first_air_date ? data.first_air_date.split('-')[0] : null
  const title        = data.name || data.original_name
  const altTitle     = data.original_name && data.original_name !== data.name ? data.original_name : null
  const tmdbRating   = data.vote_average ? data.vote_average.toFixed(1) : null
  const runtime      = isFilm ? null : data.episode_run_time?.[0]
  const filmLength   = isFilm ? filmRuntime(data.runtime) : null
  const cast         = credits?.cast || []
  const makers       = isFilm
    ? (credits?.crew || []).filter(c => c.job === 'Director').filter((c, i, a) => a.findIndex(x => x.id === c.id) === i).slice(0, 3)
    : (data.created_by || []).slice(0, 3)
  const recommendations = data.recommendations?.results || []
  const backdrops    = images?.backdrops || []
  const posters      = images?.posters   || []
  const videoList    = playableVideos(videos?.results)
  // The Trailers button only appears when TMDB lists a trailer or teaser
  const trailerCount = videoList.filter(isTrailer).length
  const statusCfg    = myEntry ? (STATUS_CONFIG[myEntry.status] || {}) : null
  const enSynopsis   = (data.overview || '').trim()
  const synopsis     = enSynopsis || origSynopsis?.text || ''
  const synopsisLang = !enSynopsis && origSynopsis ? origSynopsis.lang : undefined
  const longSynopsis = synopsis.length > 700
  const seasons      = (data.seasons || []).filter(s => s.season_number > 0)
  const isLive       = data.status === 'Returning Series' || data.status === 'In Production'

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const heroArt  = backdrop || poster
  const gridCols = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  // Progress shows even with an unknown total ("3 / ?"), just without a bar
  const myProg = isFilm ? { show: false } : episodeProgress(myEntry?.episodes)
  const mySeason = !isFilm && Number(myEntry?.season?.current) > 0 && Number(myEntry?.season?.total) > 1 ? myEntry.season.current : null

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }
  const subLabel = { ...tinyLabel, marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }

  const heroBtn = {
    width: posterW, maxWidth: '100%', minHeight: 46, borderRadius: 999,
    fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
    cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
  }
  const lift = { onMouseEnter: (e) => { e.currentTarget.style.transform = 'translateY(-2px)' }, onMouseLeave: (e) => { e.currentTarget.style.transform = 'none' } }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      <style>{'.mid-info-slot:empty { display: none; }'}</style>
      {/* Back button */}
      {onBack && (
        <div style={{ marginBottom: 26 }}>
          <button
            type="button"
            onClick={onBack}
            style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
            onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            BACK
          </button>
        </div>
      )}

      {/* Hero — layered: TMDB backdrop, night-sea wash, then poster + details */}
      <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
        {heroArt && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: backdrop ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
          </div>
        )}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(6,12,16,0.55) 0%, rgba(6,12,16,0.82) ${isCompact ? '35%' : '30%'}, rgba(6,12,16,0.94) 100%)` }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 15% 0%, ${tColor}26, transparent 60%), radial-gradient(60% 60% at 100% 100%, ${C.aurora}1c, transparent 60%)` }} />
        <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />

        <div style={{
          position: 'relative', zIndex: 1,
          display: 'flex',
          gap: isCompact ? 22 : 52,
          alignItems: isCompact ? 'center' : 'flex-start',
          flexDirection: isCompact ? 'column' : 'row',
          padding: isCompact ? '28px 18px 26px' : '48px 52px 48px',
        }}>

          {/* Poster + action buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', flexShrink: 0, maxWidth: '100%' }}>
            <div style={{ position: 'relative', width: posterW, height: posterH, maxWidth: '100%' }}>
              {/* glow halo behind the poster */}
              <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
              <div style={{ position: 'relative', width: '100%', height: '100%', background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(6,12,16,0.6), 0 0 0 5px ${tColor}33` }}>
                {poster ? <img {...tmdbPosterProps(data.poster_path, `${posterW}px`)} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
                <Filigree color={C.gold} size={14} opacity={0.8} />
              </div>
            </div>

            {!entryKnown ? (
              // Still checking the user's list: a neutral, inert placeholder
              <div role="status" aria-label="Checking your list" style={{
                ...heroBtn, marginTop: 2, cursor: 'default',
                border: '1px solid rgba(255,255,255,0.1)', ...shimmerBg,
              }} />
            ) : (
            <button
              type="button"
              onClick={() => { if (!user) { signIn(); return } openModal() }}
              style={{
                ...heroBtn,
                marginTop: 2,
                color: myEntry ? (statusCfg?.color || C.gold) : C.bg,
                background: myEntry ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A856)`,
                border: `1px solid ${myEntry ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
                boxShadow: myEntry ? 'none' : `0 0 28px ${C.gold}44`,
              }}
              {...lift}
            >
              {myEntry
                ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {myEntry.status} · Edit</>
                : <>+ Add to My List</>}
            </button>
            )}

            {trailerCount > 0 && (
            <button
              type="button"
              onClick={toggleTrailers}
              aria-expanded={showTrailers}
              style={{
                ...heroBtn,
                color: showTrailers ? C.bg : C.primary,
                background: showTrailers ? C.primary : C.primarySoft,
                border: `1px solid ${C.primary}66`,
              }}
              {...lift}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
              Trailers <span style={{ fontSize: 10, opacity: 0.75 }}>({videoList.length})</span>
            </button>
            )}

            {/* Compare with other titles (adds this one to the comparison) */}
            <Link
              to={compareWithHref('drama', data.id, isFilm ? 'movie' : 'tv')}
              state={MID_NAV}
              className="mid-info-compare"
              style={{ ...heroBtn, color: C.crystal, background: 'rgba(143,227,208,0.08)', border: `1px solid ${C.crystal}55`, textDecoration: 'none', boxSizing: 'border-box' }}
              {...lift}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" />
              </svg>
              Compare
            </Link>
          </div>

          {/* Info column */}
          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{typeLabel(type)}</span>
              {data.status && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'Ended' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'Ended' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'Ended' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {isLive && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                  {data.status}
                </span>
              )}
            </div>

            {/* Title */}
            <div>
              <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.6vw, 48px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, textShadow: `0 2px 30px rgba(0,0,0,0.6), 0 0 50px ${tColor}22`, overflowWrap: 'anywhere' }}>
                {title}
                {year && <span style={{ fontSize: 'clamp(15px, 1.8vw, 22px)', color: C.gold, fontWeight: 400, marginLeft: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>({year})</span>}
              </h2>
              {altTitle && (
                <div style={{ fontSize: 19, color: C.textMuted, marginTop: 8, fontStyle: 'italic', fontFamily: FONT.story, overflowWrap: 'anywhere' }}>{altTitle}</div>
              )}
            </div>

            {/* Scores */}
            <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              {tmdbRating && parseFloat(tmdbRating) > 0 && (
                <HeroStat label="TMDB" rune="ᛏ" sub={data.vote_count > 0 ? `${data.vote_count.toLocaleString()} votes` : null}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                    <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {tmdbRating}</span>
                    <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                  </div>
                </HeroStat>
              )}
              <HeroStat label="Mine" rune="★" sub={myEntry?.rating
                ? <span style={{ color: myRatingColor(myEntry.rating), fontFamily: FONT.display, letterSpacing: '0.1em' }}>{ratingLabel(myEntry.rating)}</span>
                : !myEntry && entryKnown ? 'Not in list' : null}
              >
                <div title={myEntry?.rating ? ratingLabel(myEntry.rating) : undefined} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(myEntry?.rating), lineHeight: 1, transition: 'color .3s' }}>
                    {myEntry?.rating || '—'}
                  </span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
            </div>

            {/* Seasons / Episodes / Runtime / My Progress */}
            {(data.number_of_seasons > 0 || data.number_of_episodes > 0 || runtime || filmLength || myProg.show) && (
              <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
                {[
                  data.number_of_seasons > 0  && { label: 'Seasons',  value: data.number_of_seasons,  rune: 'ᚢ' },
                  data.number_of_episodes > 0 && { label: 'Episodes', value: data.number_of_episodes, rune: 'ᚹ' },
                  runtime                     && { label: 'Runtime',  value: `${runtime}m`,           rune: 'ᛏ' },
                  filmLength                  && { label: 'Runtime',  value: filmLength,              rune: 'ᛏ' },
                  myProg.show && { label: 'My Progress', value: mySeason ? progressLabel(myEntry) : myProg.hasTotal ? `${myProg.current}/${myProg.total}` : `${myProg.current} / ?`, rune: 'ᛗ', color: tColor, pct: myProg.pct },
                ].filter(Boolean).map((item) => (
                  <HeroStat key={item.label} label={item.label} rune={item.rune}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: item.color || C.text, fontFamily: FONT.display }}>{item.value}</div>
                    {item.pct != null && (
                      <div style={{ height: 3, width: 90, margin: isCompact ? '6px auto 0' : '6px 0 0', background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${item.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
                      </div>
                    )}
                  </HeroStat>
                ))}
              </div>
            )}

            {/* Genres */}
            {data.genres?.length > 0 && (
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
                {data.genres.map((g) => (
                  <span key={g.id} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {/* Networks */}
            {data.networks?.length > 0 && (
              <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
                <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
                <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{data.networks.map(n => n.name).join(' · ')}</span>
              </div>
            )}

            {/* Creators / directors, linking to their pages */}
            <MakersLine label={isFilm ? 'Directed by' : 'Created by'} people={makers} isCompact={isCompact} />
          </div>
        </div>
      </div>

      {/* Trailers */}
      {showTrailers && trailerCount > 0 && (
        <section ref={trailerSectionRef} className="mid-section" style={{ ...sectionStyle, scrollMarginTop: 'calc(84px + env(safe-area-inset-top, 0px))' }}>
          <SectionDivider title="Trailers" rune="ᛉ" right={`${videoList.length} available`} />
          <TrailerSection videos={videos?.results} isCompact={isCompact} />
        </section>
      )}

      {/* My Review */}
      {myEntry?.review && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="My Review" rune="ᚾ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
            <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {myEntry.review}
            </p>
          </Panel>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Synopsis" rune="ᛊ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            {synopsisLang && (
              <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.2em', marginBottom: 12 }}>
                Original-language synopsis
              </div>
            )}
            <p lang={synopsisLang} style={{
              fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch', overflowWrap: 'anywhere',
              ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
            }}>
              {synopsis}
            </p>
            {longSynopsis && (
              <button type="button" onClick={() => setSynopsisOpen(o => !o)} aria-expanded={synopsisOpen}
                style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0', ...(isCompact ? { minHeight: 44 } : {}) }}>
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL SAGA ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      {/* Where to watch (TMDB watch providers, by country) */}
      <div className="mid-info-slot" style={sectionStyle}>
        <WhereToWatch theme={C} tmdb={{ kind: isFilm ? 'movie' : 'tv', id: data.id }} verb="Watch" />
      </div>

      {/* Overview */}
      <section className="mid-section" style={sectionStyle}>
        <SectionDivider title="Overview" rune="ᚱ" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>

          {/* TMDB metadata grid */}
          {(() => {
            const rows = [
              { label: 'Status',      value: data.status,                       rune: 'ᛊ' },
              { label: isFilm ? 'Released' : 'First Aired', value: formatAirDate(data.first_air_date), rune: 'ᛞ' },
              { label: 'Last Aired',  value: isFilm ? null : formatAirDate(data.last_air_date),  rune: 'ᛞ' },
              { label: 'Runtime',     value: runtime ? `${runtime} min/ep` : data.runtime && isFilm ? `${data.runtime} min` : null, rune: 'ᛏ' },
              { label: 'Next Episode', value: !isFilm && data.next_episode_to_air?.air_date
                  ? `Ep ${data.next_episode_to_air.episode_number} · ${formatAirDate(data.next_episode_to_air.air_date)}` : null, rune: 'ᚹ' },
            ].filter((r) => r.value)
            if (!rows.length) return null
            return (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                {rows.map((row) => (
                  <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                    <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
                      <span aria-hidden="true" style={{ color: C.gold }}>{row.rune}</span>{row.label}
                    </div>
                    <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
                  </div>
                ))}
              </div>
            )
          })()}

          {/* My entry grid */}
          {myEntry && (() => {
            const myRows = [
              myEntry.dateStarted   && { label: 'My Start Date', value: formatDate(myEntry.dateStarted),   rune: 'ᛞ' },
              myEntry.dateCompleted && { label: 'My End Date',   value: formatDate(myEntry.dateCompleted), rune: 'ᛞ' },
              myEntry.rewatchCount > 0 && { label: 'Times Watched', value: `${myEntry.rewatchCount}×`,     rune: 'ᚲ' },
              myEntry.platforms?.length > 0 && { label: 'Watching On', value: myEntry.platforms.map((p) => p.name).join(', '), rune: 'ᛚ' },
            ].filter(Boolean)
            if (!myRows.length) return null
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ ...tinyLabel, color: C.primary }}>ᛗ My Entry</div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                  {myRows.map((row) => (
                    <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: `${C.primary}0c`, border: `1px solid ${C.primary}33`, minWidth: 0 }}>
                      <div style={{ ...tinyLabel, color: C.primary, display: 'flex', gap: 6 }}>
                        <span aria-hidden="true">{row.rune}</span>{row.label}
                      </div>
                      <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* Seasons breakdown (a single season; more than one show in
              "Every season" below, with your progress) */}
          {seasons.length === 1 && (
            <div>
              <div style={subLabel}><span aria-hidden="true" style={{ color: C.gold }}>ᚢ</span>Seasons Breakdown</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 110 : 130}px, 1fr))`, gap: 10 }}>
                {seasons.map(season => (
                  <div key={season.id} style={{ position: 'relative', padding: '14px 16px', borderRadius: 12, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                    <Filigree color={C.gold} size={8} opacity={0.35} />
                    <div style={{ ...tinyLabel, letterSpacing: '0.18em' }}>Season {season.season_number}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: C.text, fontFamily: FONT.display }}>
                      {season.episode_count} <span style={{ fontSize: 10, color: C.textDim, fontWeight: 400 }}>eps</span>
                    </div>
                    {season.air_date && <div style={{ fontSize: 11, color: C.textDim, marginTop: 3 }}>{season.air_date.split('-')[0]}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Keywords */}
          {keywords.length > 0 && (
            <div>
              <div style={subLabel}><span aria-hidden="true" style={{ color: C.gold }}>ᚷ</span>Keywords</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {keywords.map(k => (
                  <span key={k.id} style={{ fontSize: 11.5, color: C.textMuted, padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(14,24,32,0.6)', overflowWrap: 'anywhere' }}>{k.name}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* The whole saga: a film's collection, or a series' seasons */}
      <div className="mid-info-slot" style={sectionStyle}>
        <DramaFranchise
          data={data}
          kind={isFilm ? 'movie' : 'tv'}
          entry={myEntry}
          signedIn={!!user}
          findEntry={myList.find}
        />
      </div>

      {/* Episodes, season by season (series only) */}
      {!isFilm && (
        <div className="mid-info-slot" style={sectionStyle}>
          <EpisodeList tvId={data.id} seasons={data.seasons || []} entry={myEntry} isCompact={isCompact} />
        </div>
      )}

      {/* Your history with this title (in your list only) */}
      {myEntry?._id && (
        <div className="mid-info-slot" style={sectionStyle}>
          <EntryHistory realm="drama" entryId={myEntry._id} theme={C} />
        </div>
      )}

      {/* Cast */}
      {cast.length > 0 && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Cast" rune="ᛈ" right={`${cast.length} members`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllCast ? cast : cast.slice(0, 12)).map((p, i) => <CastCard key={`${p.id}-${i}`} person={p} />)}
          </div>
          {cast.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllCast((s) => !s)}
              aria-expanded={showAllCast}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllCast ? '▲ Show Less' : `▼ Show All ${cast.length} Cast Members`}</button>
          )}
        </section>
      )}

      {/* Images */}
      {(backdrops.length > 0 || posters.length > 0) && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Images" rune="ᛒ" right={`${backdrops.length + posters.length} total`} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
            {backdrops.length > 0 && (
              <div>
                <div style={subLabel}>
                  <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Backdrops
                  <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({backdrops.length})</span>
                </div>
                <ImageGrid images={backdrops} type="backdrop" isCompact={isCompact} />
              </div>
            )}
            {posters.length > 0 && (
              <div>
                <div style={subLabel}>
                  <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Posters
                  <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({posters.length})</span>
                </div>
                <ImageGrid images={posters} type="poster" isCompact={isCompact} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* "If you liked this": TMDB's recommendations */}
      {recommendations.length > 0 && (
        <div className="mid-info-slot" style={sectionStyle}>
          <InfoRecommendations items={recommendations} kind={isFilm ? 'movie' : 'tv'} isCompact={isCompact} />
        </div>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <EntryModal
          key={modalEntry?._id || 'new'}
          tmdbData={data}
          existingEntry={modalEntry}
          kind={kind}
          notice={modalNote}
          onConflict={handleConflict}
          onClose={closeModal}
          onSaved={(saved) => handleSaved(saved, data.id)}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
