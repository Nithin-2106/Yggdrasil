import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  fetchAnimeDetail,
  detectAnimeFormat,
  getTitle,
  getYear,
  getCover,
  getCardCover,
  formatScore,
  formatStatus,
  formatSource,
} from '../../utils/anilistAnimeSearch'
import { C, FONT, FORMAT_COLOR } from './theme'
import { Filigree, RuneStone, ElvenStar, KnotRule } from './ornaments'
import { infoTo, linkReset } from './infoLink'
import EntryModal from './EntryModal'
import { RetryButton, BusyNote } from './feedback'
import { STATUS_CONFIG, myRatingColor, episodeProgress } from './entryShared'
import { subscribeEntryChanges, useAnimeList } from './listStore'
import EntryHistory from '../../components/EntryHistory'
import { AniListFranchise } from '../../components/Franchise'
import WhereToWatch from '../../components/WhereToWatch'
import { anilistLinks } from '../../utils/whereToWatch'
import RelativeDate from './RelativeDate'
import { anilistPosterProps, ratingLabel } from '../../utils/display'
import { compareWithHref } from '../../utils/compare'
import { characterTo, personTo } from './infoLink'
import { useInfoExtras } from './useAlfheimExtras'
import { EpisodeList, CommunityRecs } from './InfoExtras'

const API = '/api/media/anime'

function formatColor(format) { return FORMAT_COLOR[format] || C.primary }

function formatDate(iso) {
  if (!iso) return null
  // Stored dates are UTC midnight — format in UTC so they don't shift a day
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function anilistDateToString(dateObj) {
  if (!dateObj?.year) return null
  const { year, month, day } = dateObj
  if (!month) return String(year)
  return new Date(year, month - 1, day || 1)
    .toLocaleDateString('en-GB', { day: day ? '2-digit' : undefined, month: 'short', year: 'numeric' })
}

function formatRuntime(duration, format) {
  if (!duration) return null
  return format === 'Movie' ? `${duration}m` : `${duration}m/ep`
}

// AniList descriptions are HTML: keep line breaks, drop tags, decode entities
function cleanDescription(html) {
  if (!html) return ''
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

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
      background: 'linear-gradient(180deg, rgba(21,32,57,0.72), rgba(14,21,38,0.6))',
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
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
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
        <div style={{ flex: 1, minWidth: 280, display: 'flex', flexDirection: 'column', gap: 18 }}>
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
      <SkeletonBlock w="100%" h="90px" />
    </div>
  )
}

// ── Portrait card (characters and staff) ──────────────────────────────────────
// The portrait and name link to the character's / person's page; the line
// under it (a voice actor) can link to that person too
function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub, to, subTo, subLabel }) {
  const [hov, setHov] = useState(false)
  const Top = to ? Link : 'div'
  const Sub = subTo ? Link : 'div'
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <Top {...(to ? { to, 'aria-label': [name, badge === 'MAIN' ? 'main character' : null].filter(Boolean).join(', ') } : {})} style={{ ...linkReset, display: 'block', borderRadius: 12 }}>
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
      </Top>
      {sub && (
        <Sub {...(subTo ? { to: subTo, 'aria-label': subLabel || sub } : {})} style={{ ...linkReset, fontSize: italicSub ? 13 : 10, color: subTo ? C.primary : (subColor || C.textDim), marginTop: 3, minHeight: subTo ? 24 : undefined, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </Sub>
      )}
    </div>
  )
}

function CharacterCard({ edge, vaId }) {
  const char = edge.node
  const va   = (edge.voiceActors || [])[0] || null
  return (
    <PortraitCard
      image={char?.image?.large} name={char?.name?.full}
      sub={va?.name?.full} italicSub
      badge={edge.role === 'MAIN' ? 'MAIN' : null}
      accent={C.primary}
      to={char?.id ? characterTo(char.id) : undefined}
      subTo={vaId ? personTo(vaId) : undefined}
      subLabel={va?.name?.full ? `Voice actor: ${va.name.full}` : undefined}
    />
  )
}

function StaffCard({ edge }) {
  const person = edge.node
  return <PortraitCard image={person?.image?.large} name={person?.name?.full} sub={edge.role} subColor={C.gold} accent={C.gold} to={person?.id ? personTo(person.id) : undefined} />
}

// ── Relation card ─────────────────────────────────────────────────────────────
// ANIME relations open in Alfheim; MANGA relations in Valhalla's Info page
function relationTo(rel) {
  if (!rel?.id) return null
  if (rel.type === 'ANIME') return infoTo(rel.id)
  if (rel.type === 'MANGA') return `/valhalla?page=Info&id=${encodeURIComponent(rel.id)}`
  return null
}

function RelationCard({ edge }) {
  const [hov, setHov] = useState(false)
  const rel      = edge.node
  const relType  = edge.relationType
  const cover    = getCardCover(rel)
  const relColor = {
    PREQUEL: C.primary, SEQUEL: C.aurora, ADAPTATION: C.gold,
    SIDE_STORY: C.silver, SPIN_OFF: C.silver, ALTERNATIVE: C.silver, SOURCE: C.crystal,
  }[relType] || C.textMuted
  const to       = relationTo(rel)
  const canOpen  = !!to
  const relTitle = rel.title?.english || rel.title?.romaji
  // A real link when the title can be opened; otherwise a plain card
  const Wrap     = canOpen ? Link : 'div'

  return (
    <Wrap onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(canOpen ? { to, 'aria-label': `${relType?.replace(/_/g, ' ').toLowerCase()}: ${relTitle}` } : {})}
      style={{ ...linkReset, display: 'block', width: 122, flexShrink: 0, borderRadius: 12, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)', cursor: canOpen ? 'pointer' : 'default' }}
    >
      <div style={{ width: 122, height: 172, background: C.surface, borderRadius: 12, border: `1px solid ${hov ? relColor + '99' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s' }}>
        {cover ? <img {...anilistPosterProps(rel.coverImage, '122px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(24)}
        <div style={{ position: 'absolute', top: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${relColor}66`, fontSize: 8.5, color: relColor, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.08em' }}>
          {relType?.replace(/_/g, ' ')}
        </div>
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={relColor} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {relTitle}
      </div>
      <div style={{ fontSize: 9.5, color: C.textDim, marginTop: 3, letterSpacing: '0.06em', fontFamily: FONT.display }}>
        {rel.format?.replace(/_/g, ' ')} · {rel.type}
      </div>
    </Wrap>
  )
}

// ── Trailer section ───────────────────────────────────────────────────────────
function TrailerSection({ trailer, isCompact }) {
  const [active, setActive] = useState(false)
  if (!trailer?.id || trailer.site !== 'youtube') {
    return <div style={{ color: C.textDim, fontSize: 13 }}>No trailer available</div>
  }
  const thumb = trailer.thumbnail || `https://img.youtube.com/vi/${trailer.id}/mqdefault.jpg`
  const w = isCompact ? '100%' : 440

  return (
    <div style={{ width: w, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${C.borderGold}`, boxShadow: '0 18px 44px rgba(0,0,0,0.55)' }}>
      {!active ? (
        <button type="button" onClick={() => setActive(true)} aria-label="Play trailer" style={{ position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer', background: C.bg }}>
          <img src={thumb} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(7,11,22,0.2), rgba(7,11,22,0.65))' }}>
            <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, boxShadow: `0 0 0 8px ${C.gold}22, 0 0 30px ${C.gold}66` }}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={C.bg} /></svg>
            </span>
          </span>
        </button>
      ) : (
        <iframe
          src={`https://www.youtube.com/embed/${trailer.id}?autoplay=1`}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
          allow="autoplay; encrypted-media" allowFullScreen title="Trailer"
        />
      )}
    </div>
  )
}

// ── A metric in the hero (score, members…) ───────────────────────────────────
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
export default function InfoPage({ anilistId, onBack }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  // The realm's list (for the franchise view's "in your list" marks)
  const realmList = useAnimeList()
  const listEntries = realmList.status === 'ready' ? realmList.entries : undefined
  // Episodes, community recommendations and voice actor links: one more
  // request, made alongside the title's own
  const extras = useInfoExtras(/^[1-9]\d*$/.test(anilistId || '') ? anilistId : null)

  // ?id= must be a positive whole number; anything else (missing, "abc",
  // "0") goes straight to the error state instead of loading forever
  const validId = /^[1-9]\d*$/.test(anilistId || '')

  const [data,         setData]         = useState(null)
  const [loading,      setLoading]      = useState(validId)
  const [reloadKey,    setReloadKey]    = useState(0)
  // The open form, with the entry captured when it was opened: the live
  // entry goes null if the session ends, and the form must not lose what
  // was typed (or vanish) when it does
  const [modal,        setModal]        = useState(null)
  const [showAllCast,  setShowAllCast]  = useState(false)
  const [showSpoilers, setShowSpoilers] = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)

  // The user's own entry for this title. It belongs to one user + title
  // (`lookup.key`), so a stale answer is never shown, and until the check
  // has finished the page shows neither "Add" nor the entry.
  const userKey   = user ? String(user._id || user.id || user.email || 'me') : null
  const lookupKey = `${userKey}:${anilistId}`
  const [lookup, setLookup] = useState({ key: null, entry: null, failed: false })
  const lookupCurrent = !!user && lookup.key === lookupKey
  const existing      = lookupCurrent ? lookup.entry : null
  const existingReady = !authLoading && (!user || lookupCurrent)
  // The check itself failed: not the same as "not in your list"
  const lookupFailed  = lookupCurrent && lookup.failed && !lookup.entry
  const setExisting   = useCallback(entry => setLookup({ key: lookupKey, entry, failed: false }), [lookupKey])

  // Resolves to the entry (or null), or undefined when the lookup failed
  const lookUpEntry = useCallback(
    () => axios.get(API, { params: { anilistId: Number(anilistId) } })
      .then(r => (Array.isArray(r.data) ? (r.data[0] ?? null) : null))
      .catch(() => undefined),
    [anilistId],
  )
  // A failed lookup keeps what's known (the page still works without it),
  // stops the waiting and is flagged, so it can say so and offer Retry
  const applyLookup = useCallback(entry => setLookup(l => (
    entry === undefined
      ? { key: lookupKey, entry: l.key === lookupKey ? l.entry : null, failed: true }
      : { key: lookupKey, entry, failed: false }
  )), [lookupKey])
  const fetchExisting = useCallback(() => {
    if (user && validId) lookUpEntry().then(applyLookup)
  }, [user, validId, lookUpEntry, applyLookup])
  // Back to "checking" while it asks again
  const retryLookup = () => { setLookup(l => ({ ...l, key: null })); fetchExisting() }

  // Even when AniList fails, the user's own entry is looked up so it can
  // still be edited or deleted from the failure screen. Signed out (once
  // auth has settled) there is nothing to look up.
  useEffect(() => {
    if (authLoading || !user || !validId) return
    let cancelled = false
    lookUpEntry().then(entry => { if (!cancelled) applyLookup(entry) })
    return () => { cancelled = true }
  }, [authLoading, user, validId, lookUpEntry, applyLookup])

  // Changes made elsewhere in the realm (a quick status change, an Undo that
  // puts a removed entry back) show here too
  useEffect(() => {
    if (!user || !validId) return
    return subscribeEntryChanges(change => {
      const id = Number(anilistId)
      if (change.type === 'upsert' && Number(change.entry?.anilistId) === id) setExisting(change.entry)
      if (change.type === 'remove' && Number(change.entry?.anilistId) === id) setExisting(null)
    })
  }, [user, validId, anilistId, setExisting])

  // Alfheim scrolls a newly opened title to the top (and restores the
  // position on Back), so this page doesn't scroll itself.
  useEffect(() => {
    if (!validId) return
    // Per-title state starts fresh: Alfheim keys InfoPage by anilistId,
    // so a different title remounts this component instead of resetting here.
    let cancelled = false
    fetchAnimeDetail(Number(anilistId))
      .catch(err => {
        if (!cancelled) console.error('InfoPage fetch error:', err)
        return null
      })
      .then(d => {
        if (cancelled) return
        setData(d)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [anilistId, validId, reloadKey])

  usePageTitle(data ? `${getTitle(data)} · Alfheim` : 'Alfheim')

  const closeModal = useCallback(() => setModal(null), [])
  const openModal  = () => setModal({ entry: existing })
  const retry = () => { setLoading(true); setReloadKey(k => k + 1) }
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })

  // Use the saved entry the API sends back; refetch only when it doesn't
  const handleSaved = saved => {
    setModal(null)
    if (saved && saved._id) setExisting(saved)
    else fetchExisting()
  }
  const handleDeleted = () => { setModal(null); setExisting(null) }

  // Keyed by the entry captured on open, so live changes never remount it
  const entryModal = modal && (
    <EntryModal
      key={modal.entry?._id ?? 'new'}
      animeData={data}
      existingEntry={modal.entry}
      onClose={closeModal}
      onSaved={handleSaved}
      onDeleted={handleDeleted}
      // Saving as new hit "already in your list": the modal switches to
      // the stored entry and the page follows it
      onFoundExisting={setExisting}
      isCompact={isCompact}
    />
  )

  if (loading) return (
    <>
      <BusyNote style={{ marginBottom: 18 }} />
      <Spinner isCompact={isCompact} />
    </>
  )

  if (!data) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
      <ElvenStar size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>
        {validId ? 'The mists hide this tale. Failed to load anime data.' : 'No such tale — this link doesn’t point to an anime.'}
      </div>
      {existing && (
        <div style={{ color: C.textDim, fontSize: 13, fontFamily: FONT.display, letterSpacing: '0.06em' }}>
          It is still on your list as <span style={{ color: C.text }}>{existing.title}</span>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer' }}>← BACK</button>
        {validId && <RetryButton onClick={retry} />}
        {existing && (
          <button type="button" onClick={openModal} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
            EDIT MY ENTRY
          </button>
        )}
      </div>
      {entryModal}
    </div>
  )

  // ── Derived values ──────────────────────────────────────────────────────────
  const format       = detectAnimeFormat(data)
  const fColor       = formatColor(format)
  const year         = getYear(data)
  const cover        = getCover(data)
  const title        = getTitle(data)
  const altTitle     = data.title?.romaji !== title ? data.title?.romaji : null
  const nativeTitle  = data.title?.native || null
  const aniScore     = formatScore(data.averageScore)
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const myProgress   = existing ? episodeProgress(existing.episodes) : null
  const runtime      = formatRuntime(data.duration, format)
  const synopsis     = cleanDescription(data.description)
  const longSynopsis = synopsis.length > 700

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const mainStudios = (data.studios?.edges || []).filter((e) => e.isMain).map((e) => e.node.name)

  // Roles often carry a suffix like "Script (eps 1-3)" — match on the base role
  const staffEdges = (data.staff?.edges || []).filter((e) =>
    ['Director', 'Series Composition', 'Character Design', 'Music', 'Original Creator', 'Script', 'Episode Director', 'Sound Director'].includes(e.role?.replace(/\s*\(.*\)\s*$/, ''))
  ).slice(0, 8)

  const charEdges = [...(data.characters?.edges || [])]
    .sort((a, b) => {
      const order = { MAIN: 0, SUPPORTING: 1, BACKGROUND: 2 }
      return (order[a.role] ?? 2) - (order[b.role] ?? 2)
    })
    .slice(0, 24)

  const relationEdges = data.relations?.edges || []

  const allTags = [...(data.tags || [])].sort((a, b) => (b.rank || 0) - (a.rank || 0))
  const spoilerCount = allTags.filter(t => t.isMediaSpoiler).length
  const tags = allTags.filter((t) => showSpoilers || !t.isMediaSpoiler).slice(0, showSpoilers ? 30 : 20)

  const watchLinks = anilistLinks(data.externalLinks)
  const watchTitles = [data.title?.english, data.title?.romaji].filter(Boolean)
  const heroArt    = data.bannerImage || cover
  const gridCols   = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      <div style={{ marginBottom: 26 }}>
        <button
          type="button"
          onClick={onBack}
          style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(14,21,38,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          BACK
        </button>
      </div>

      {/* Hero — layered: banner art, aurora wash, then poster + details */}
      <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
        {heroArt && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: data.bannerImage ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
          </div>
        )}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(7,11,22,0.55) 0%, rgba(7,11,22,0.82) ${isCompact ? '35%' : '30%'}, rgba(7,11,22,0.94) 100%)` }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 15% 0%, ${fColor}26, transparent 60%), radial-gradient(60% 60% at 100% 100%, ${C.aurora}1c, transparent 60%)` }} />
        <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />

        <div style={{
          position: 'relative', zIndex: 1,
          display: 'flex',
          gap: isCompact ? 22 : 52,
          alignItems: isCompact ? 'center' : 'flex-start',
          flexDirection: isCompact ? 'column' : 'row',
          padding: isCompact ? '28px 18px 26px' : '48px 52px 48px',
        }}>

          {/* Poster + action button */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', flexShrink: 0 }}>
            <div style={{ position: 'relative', width: posterW, height: posterH }}>
              {/* glow halo behind the poster */}
              <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${fColor}40, transparent)` }} />
              <div style={{ position: 'relative', width: posterW, height: posterH, background: C.surface, borderRadius: 16, border: `1px solid ${fColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(7,11,22,0.6), 0 0 0 5px ${fColor}33` }}>
                {cover ? <img {...anilistPosterProps(data.coverImage, `${posterW}px`)} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
                <Filigree color={C.gold} size={14} opacity={0.8} />
              </div>
            </div>

            {!existingReady ? (
              // Still checking the list: a quiet placeholder, so "Add to My
              // List" never flashes before the user's entry arrives
              <div role="status" aria-label="Checking your list" style={{ width: posterW, height: 46, borderRadius: 999, border: '1px solid rgba(255,255,255,0.07)', boxSizing: 'border-box', ...shimmerBg }} />
            ) : (
            <button
              type="button"
              onClick={() => { if (!user) { signIn(); return } openModal() }}
              style={{
                width: posterW, minHeight: 46, borderRadius: 999,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: existing ? (statusCfg?.color || C.gold) : C.bg,
                background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #E3B45F)`,
                border: `1px solid ${existing ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
                boxShadow: existing ? 'none' : `0 0 28px ${C.gold}44`,
                cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)' }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'none' }}
            >
              {existing
                ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {existing.status} · Edit</>
                : <>+ Add to My List</>}
            </button>
            )}
            <Link
              to={compareWithHref('anime', anilistId)}
              className="alf-x-btn"
              style={{ width: posterW, minHeight: 44, boxSizing: 'border-box' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>
              Compare
            </Link>
          </div>

          {/* Info column */}
          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.18em', color: fColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${fColor}66`, background: fColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{format}</span>
              {data.status && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'FINISHED' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'FINISHED' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'FINISHED' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {data.status === 'RELEASING' && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                  {formatStatus(data.status)}
                </span>
              )}
              {data.countryOfOrigin && data.countryOfOrigin !== 'JP' && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: C.aurora, padding: '5px 13px', borderRadius: 999, border: `1px solid ${C.aurora}55`, background: C.auroraSoft, fontFamily: FONT.display, fontWeight: 600 }}>{data.countryOfOrigin}</span>
              )}
            </div>

            {/* Title */}
            <div>
              <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.6vw, 48px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, textShadow: `0 2px 30px rgba(0,0,0,0.6), 0 0 50px ${fColor}22`, overflowWrap: 'anywhere' }}>
                {title}
                {year && <span style={{ fontSize: 'clamp(15px, 1.8vw, 22px)', color: C.gold, fontWeight: 400, marginLeft: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>({year})</span>}
              </h2>
              {altTitle && (
                <div style={{ fontSize: 19, color: C.textMuted, marginTop: 8, fontStyle: 'italic', fontFamily: FONT.story }}>{altTitle}</div>
              )}
              {nativeTitle && (
                <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, letterSpacing: '0.06em' }}>{nativeTitle}</div>
              )}
            </div>

            {/* Scores */}
            <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              {aniScore && parseFloat(aniScore) > 0 && (
                <HeroStat label="AniList" rune="ᛏ" sub={data.favourites > 0 ? `${data.favourites.toLocaleString()} favourites` : null}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                    <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {aniScore}</span>
                    <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                  </div>
                </HeroStat>
              )}
              <HeroStat label="Mine" rune="★" sub={
                lookupFailed ? (
                  <span role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: isCompact ? 'center' : 'flex-start', gap: 8 }}>
                    <span style={{ color: C.red }}>Couldn’t check your list</span>
                    <RetryButton small onClick={retryLookup} />
                  </span>
                ) : existingReady && !existing ? 'Not in list'
                  : existing ? (
                    // When it joined the list (and when it last changed)
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: isCompact ? 'center' : 'flex-start' }}>
                      {existing.rating ? <span style={{ color: myRatingColor(existing.rating), letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: FONT.display, fontSize: 10 }}>{ratingLabel(existing.rating)}</span> : null}
                      <RelativeDate at={existing.createdAt} />
                      {existing.updatedAt && existing.createdAt && new Date(existing.updatedAt) - new Date(existing.createdAt) > 60_000 && (
                        <RelativeDate at={existing.updatedAt} prefix="Updated" />
                      )}
                    </span>
                  ) : null
              }>
                <div title={existing?.rating ? ratingLabel(existing.rating) : undefined} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(existing?.rating), lineHeight: 1, transition: 'color .3s' }}>
                    {existing?.rating || '—'}
                  </span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
              {data.popularity > 0 && (
                <HeroStat label="Members" rune="ᚱ">
                  <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 26 : 30, fontWeight: 700, color: C.crystal, lineHeight: 1.15 }}>{data.popularity.toLocaleString()}</div>
                </HeroStat>
              )}
            </div>

            {/* Episodes / runtime / progress */}
            {(data.episodes > 0 || runtime || myProgress) && (
              <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
                {[
                  data.episodes > 0   && { label: 'Episodes',    value: data.episodes,    rune: 'ᚹ' },
                  runtime             && { label: 'Runtime',     value: runtime,           rune: 'ᛏ' },
                  // Unknown total but episodes watched: "5 / ?" with no bar
                  myProgress && { label: 'My Progress', value: myProgress.total ? `${myProgress.current}/${myProgress.total}` : `${myProgress.current} / ?`, rune: 'ᛗ', color: fColor, pct: myProgress.pct },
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
                {data.genres.map((g, i) => (
                  <span key={i} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* Studios */}
            {mainStudios.length > 0 && (
              <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14 }}>ᚾ</span>
                <span style={{ color: C.textMuted }}>{mainStudios.join(' · ')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trailer */}
      {data.trailer?.id && data.trailer.site === 'youtube' && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Trailer" rune="ᛉ" />
          <TrailerSection trailer={data.trailer} isCompact={isCompact} />
        </section>
      )}

      {/* My Review */}
      {existing?.review && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="My Review" rune="ᚾ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
            <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line' }}>
              {existing.review}
            </p>
          </Panel>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Synopsis" rune="ᛊ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <p style={{
              fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch',
              ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
            }}>
              {synopsis}
            </p>
            {longSynopsis && (
              <button type="button" onClick={() => setSynopsisOpen(o => !o)}
                style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0', minHeight: isCompact ? 44 : 'auto' }}>
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL TALE ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      {/* Overview */}
      <section className="alf-section" style={sectionStyle}>
        <SectionDivider title="Overview" rune="ᚱ" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>

          {/* AniList metadata grid */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
            {[
              { label: 'Format',     value: format,                                        rune: 'ᛏ' },
              { label: 'Source',     value: formatSource(data.source),                     rune: 'ᚢ' },
              { label: 'Start Date', value: anilistDateToString(data.startDate),            rune: 'ᛞ' },
              { label: 'End Date',   value: anilistDateToString(data.endDate),              rune: 'ᛞ' },
              { label: 'Season',     value: data.season && data.seasonYear ? `${data.season.charAt(0).toUpperCase() + data.season.slice(1).toLowerCase()} ${data.seasonYear}` : null, rune: 'ᚨ' },
              { label: 'Members',    value: data.popularity ? data.popularity.toLocaleString() : null, rune: 'ᚠ' },
            ].filter((r) => r.value).map((row) => (
              <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(14,21,38,0.6)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
                  <span aria-hidden="true" style={{ color: C.gold }}>{row.rune}</span>{row.label}
                </div>
                <div style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{row.value}</div>
              </div>
            ))}
          </div>

          {/* My entry grid */}
          {existing && (() => {
            const myRows = [
              existing.dateStarted   && { label: 'My Start Date', value: formatDate(existing.dateStarted),   rune: 'ᛞ' },
              existing.dateCompleted && { label: 'My End Date',   value: formatDate(existing.dateCompleted), rune: 'ᛞ' },
              existing.rewatchCount > 0 && { label: 'Rewatched', value: `${existing.rewatchCount}×`,         rune: 'ᚲ' },
              existing.platforms?.length > 0 && { label: 'Watching On', value: existing.platforms.map((p) => p.name).join(', '), rune: 'ᛚ' },
            ].filter(Boolean)
            if (!myRows.length) return null
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ ...tinyLabel, color: C.primary }}>ᛗ My Entry</div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                  {myRows.map((row) => (
                    <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: `${C.primary}0c`, border: `1px solid ${C.primary}33` }}>
                      <div style={{ ...tinyLabel, color: C.primary, display: 'flex', gap: 6 }}>
                        <span aria-hidden="true">{row.rune}</span>{row.label}
                      </div>
                      <div style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{row.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* Tags */}
          {(tags.length > 0 || spoilerCount > 0) && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
                <div style={{ ...tinyLabel, marginBottom: 0 }}>ᚷ Tags</div>
                {spoilerCount > 0 && (
                  <button type="button" onClick={() => setShowSpoilers(s => !s)} aria-pressed={showSpoilers}
                    style={{ fontFamily: FONT.display, fontSize: 9.5, letterSpacing: '0.14em', color: showSpoilers ? C.red : C.textMuted, background: 'transparent', border: `1px solid ${showSpoilers ? C.red + '55' : 'rgba(255,255,255,0.1)'}`, borderRadius: 999, padding: '4px 12px', minHeight: isCompact ? 44 : 'auto', cursor: 'pointer' }}>
                    {showSpoilers ? 'HIDE' : 'SHOW'} {spoilerCount} SPOILER{spoilerCount > 1 ? 'S' : ''}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {tags.map((t, i) => (
                  <span key={i} style={{ fontSize: 11.5, color: t.isMediaSpoiler ? C.red : C.textMuted, padding: '4px 11px', borderRadius: 999, border: `1px solid ${t.isMediaSpoiler ? C.red + '44' : 'rgba(255,255,255,0.08)'}`, background: 'rgba(14,21,38,0.6)' }}>{t.name}</span>
                ))}
              </div>
            </div>
          )}

          {/* Where to watch: services in your country plus AniList's
              official links (it replaces the old "Watch Online" row) */}
          <WhereToWatch
            theme={C}
            anime={watchTitles.length ? { titles: watchTitles, year: getYear(data), isMovie: format === 'Movie' } : undefined}
            links={watchLinks}
            verb="Watch"
          />
        </div>
      </section>

      {/* Episodes: aired, upcoming (the next one marked), streaming links */}
      <EpisodeList extras={extras} sectionStyle={sectionStyle} />

      {/* Your history with this title (only when it's in your list) */}
      {existing?._id && (
        <div className="alf-section alf-info-slot" style={sectionStyle}>
          <EntryHistory realm="anime" entryId={existing._id} theme={C} />
        </div>
      )}

      {/* The whole franchise, in watch order */}
      <div className="alf-section alf-info-slot" style={sectionStyle}>
        <AniListFranchise
          realm="anime"
          anilistId={Number(anilistId)}
          theme={C}
          signedIn={!!user}
          {...(listEntries ? { entries: listEntries } : {})}
        />
      </div>

      {/* Staff */}
      {staffEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Staff" rune="ᚾ" right={`${staffEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {staffEdges.map((edge, i) => <StaffCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* Characters */}
      {charEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Characters" rune="ᛈ" right={`${charEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllCast ? charEdges : charEdges.slice(0, 12)).map((edge, i) => (
              <CharacterCard key={i} edge={edge} vaId={extras.data?.vaByChar?.[edge.node?.id]} />
            ))}
          </div>
          {charEdges.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllCast((s) => !s)}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllCast ? '▲ Show Less' : `▼ Show All ${charEdges.length} Characters`}</button>
          )}
        </section>
      )}

      {/* Relations */}
      {relationEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Related Titles" rune="ᚦ" right={`${relationEdges.length} related`} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {relationEdges.map((edge, i) => <RelationCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* What AniList members recommend alongside this title */}
      <CommunityRecs extras={extras} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Add/Edit modal */}
      {entryModal}
    </div>
  )
}
