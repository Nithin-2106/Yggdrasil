import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  fetchMangaDetail,
  detectMangaType,
  getTitle,
  getYear,
  getCover,
  formatScore,
  formatStatus,
} from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR } from './theme'
import { Filigree, RuneStone, ShieldEmblem, KnotRule } from './ornaments'
import { fetchMangaUpdates, MU_UNAVAILABLE } from '../../utils/mangaUpdates'
import EntryModal from './EntryModal'
import { STATUS_CONFIG, myRatingColor } from './entryStatus'
import { AniListBusyNote, RetryIcon } from './StatusNotes'
import { infoPath, safeHttpUrl } from './links'
import { useCachedList } from './listCache'
import { RelTime } from './ui'
import { myScoreHint } from './uiShared'
import { anilistPosterProps } from '../../utils/display'
import EntryHistory from '../../components/EntryHistory'
import { AniListFranchise } from '../../components/Franchise'
import WhereToWatch from '../../components/WhereToWatch'
import { anilistLinks } from '../../utils/whereToWatch'
import { compareWithHref } from '../../utils/compare'
import CommunityRecs from './CommunityRecs'

const API = '/api/media/manga'

function typeColor(type) { return TYPE_COLOR[type] || C.primary }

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
      background: 'linear-gradient(180deg, rgba(38,26,19,0.72), rgba(26,18,14,0.6))',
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
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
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
      <SkeletonBlock w="100%" h="90px" />
    </div>
  )
}

// ── Portrait card (characters and staff) ──────────────────────────────────────
function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub, to }) {
  const [hov, setHov] = useState(false)
  // With a page of their own (character or person), the card is a real link
  const Shell = to ? Link : 'div'
  return (
    <Shell onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(to ? { to, className: 'val-card', onFocus: () => setHov(true), onBlur: () => setHov(false) } : {})}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', borderRadius: 12, minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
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
    </Shell>
  )
}

// Manga characters have no voice actors: the native name sits underneath
function CharacterCard({ edge }) {
  const char = edge.node
  return (
    <PortraitCard
      image={char?.image?.large} name={char?.name?.full || char?.name?.native || 'Unknown'}
      sub={char?.name?.full ? char?.name?.native : null}
      badge={edge.role === 'MAIN' ? 'MAIN' : null}
      accent={C.primary}
      to={char?.id ? `/valhalla?page=Character&id=${char.id}` : null}
    />
  )
}

function StaffCard({ edge }) {
  const person = edge.node
  return <PortraitCard image={person?.image?.large} name={person?.name?.full || 'Unknown'} sub={edge.role} subColor={C.gold} accent={C.gold} to={person?.id ? `/valhalla?page=Person&id=${person.id}` : null} />
}

// ── Relation card ─────────────────────────────────────────────────────────────
// Related manga link to their Valhalla Info page, anime to Alfheim's.
function relationPath(rel) {
  if (!rel?.id) return null
  if (rel.type === 'MANGA') return infoPath(rel.id)
  if (rel.type === 'ANIME') return `/alfheim?page=Info&id=${encodeURIComponent(rel.id)}`
  return null
}

function RelationCard({ edge }) {
  const [hov, setHov] = useState(false)
  const rel      = edge.node
  const relType  = edge.relationType
  const cover    = rel.coverImage?.large
  const relColor = {
    PREQUEL: C.primary, SEQUEL: C.aurora, ADAPTATION: C.gold,
    SIDE_STORY: C.silver, SPIN_OFF: C.silver, ALTERNATIVE: C.silver, SOURCE: C.crystal,
  }[relType] || C.textMuted
  const to = relationPath(rel)
  const relTitle = rel.title?.english || rel.title?.romaji
  const Shell = to ? Link : 'div'

  return (
    <Shell onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(to ? { to, className: 'val-card', 'aria-label': `${relType?.replace(/_/g, ' ').toLowerCase()}: ${relTitle}` } : {})}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', width: 122, flexShrink: 0, borderRadius: 12, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)', cursor: to ? 'pointer' : 'default' }}
    >
      <div style={{ width: 122, height: 172, background: C.surface, borderRadius: 12, border: `1px solid ${hov ? relColor + '99' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s' }}>
        {cover ? <img src={cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(24)}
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
    </Shell>
  )
}

// ── Saved reading platforms ───────────────────────────────────────────────────
// Platforms with a usable http(s) URL open in a new tab; the rest are text.
function PlatformList({ platforms, isCompact }) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4, rowGap: 2 }}>
      {platforms.map((p, i) => {
        const href = safeHttpUrl(p.url)
        const sep = i < platforms.length - 1 ? ',' : ''
        return (
          <span key={i}>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer"
                style={{ color: C.primary, textDecoration: 'underline', textDecorationColor: `${C.primary}66`, textUnderlineOffset: 3, display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: isCompact ? 44 : 32 }}>
                {p.name || new URL(href).hostname}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> (opens in a new tab)</span>
              </a>
            ) : p.name}
            {sep}
          </span>
        )
      })}
    </span>
  )
}

// ── A metric in the hero (score, popularity…) ────────────────────────────────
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

// ── Release Ledger (MangaUpdates) ─────────────────────────────────────────────
// Publishers, English licence, scanlation status and the latest releases,
// which AniList doesn't track. Loads after the page; hidden when MangaUpdates
// has no confident match, or when the reader says the match is the wrong
// series (remembered per AniList id on this device). When MangaUpdates
// can't be reached, a one-line notice offers a retry.
const MU_HIDDEN_KEY = 'val:mu:hidden'
function readHiddenLedgers() {
  try {
    const ids = JSON.parse(window.localStorage.getItem(MU_HIDDEN_KEY) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch { return [] }
}
function setLedgerHidden(id, hidden) {
  try {
    const rest = readHiddenLedgers().filter(x => x !== id)
    window.localStorage.setItem(MU_HIDDEN_KEY, JSON.stringify(hidden ? [...rest, id] : rest))
  } catch { /* storage blocked */ }
}
function ledgerDate(ymd) {
  if (!ymd) return null
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function LedgerTile({ label, rune, value, sub, color = C.text }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      <div style={{ fontSize: 14, color, fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

function ReleaseLedger({ media, isCompact, sectionStyle }) {
  const [state, setState] = useState({ id: null, match: null, loading: true })
  const [attempt, setAttempt] = useState(0)
  const [hidden, setHidden] = useState(() => readHiddenLedgers().includes(media.id))

  useEffect(() => {
    if (hidden) return
    let cancelled = false
    fetchMangaUpdates(media).then(match => {
      if (!cancelled) setState({ id: media.id, match, loading: false })
    })
    return () => { cancelled = true }
  }, [media, attempt, hidden])

  const hide = () => { setLedgerHidden(media.id, true); setHidden(true) }
  const unhide = () => { setLedgerHidden(media.id, false); setState(s => ({ ...s, loading: true })); setHidden(false) }
  const retry = () => { setState(s => ({ ...s, loading: true })); setAttempt(a => a + 1) }

  // Offline the ledger stays out of the way, and comes back by itself
  // when the connection returns
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => { setOffline(false); setAttempt(a => a + 1) }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  const smallBtn = {
    fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.16em',
    color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 999, padding: '0 14px', minHeight: isCompact ? 44 : 32, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
  }
  const noteLine = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim }

  if (hidden) {
    return (
      <div className="val-section" style={{ ...noteLine, ...sectionStyle }}>
        <span>The MangaUpdates ledger is hidden for this title.</span>
        <button type="button" onClick={unhide} style={smallBtn}>SHOW IT AGAIN</button>
      </div>
    )
  }

  const loading = state.loading || state.id !== media.id
  const m = loading ? null : state.match

  if (m === MU_UNAVAILABLE) {
    if (offline) return null
    return (
      <div className="val-section" role="status" style={{ ...noteLine, ...sectionStyle }}>
        <span>MangaUpdates unavailable</span>
        <button type="button" onClick={retry} style={{ ...smallBtn, color: C.primary, borderColor: `${C.primary}55` }}>
          <RetryIcon size={12} />
          RETRY
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <section className="val-section" style={sectionStyle} aria-busy="true">
        <SectionDivider title="Release Ledger" rune="ᚲ" right="MangaUpdates" />
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {Array.from({ length: isCompact ? 4 : 6 }).map((_, i) => <SkeletonBlock key={i} h="66px" style={{ borderRadius: 12 }} />)}
        </div>
      </section>
    )
  }
  if (!m) return null

  const original = m.publishers.filter(p => p.type === 'Original')
  const english  = m.publishers.filter(p => p.type === 'English')
  const tiles = [
    m.latestChapter && { label: 'Latest Chapter', rune: 'ᚾ', value: `Ch. ${m.latestChapter}` },
    { label: 'Scanlation', rune: 'ᛊ', value: m.completed ? 'Complete' : 'Ongoing', color: m.completed ? C.green : C.primary },
    { label: 'English Licence', rune: 'ᛚ', value: m.licensed ? 'Licensed' : 'Not licensed', color: m.licensed ? C.green : C.textMuted },
    m.rating != null && { label: 'MU Rating', rune: 'ᛏ', value: `${Number(m.rating).toFixed(2)} / 10`, sub: m.votes ? `${m.votes.toLocaleString()} votes` : null },
    m.rank && { label: 'Rank This Year', rune: 'ᚠ', value: `#${m.rank.toLocaleString()}` },
    m.lists.reading > 0 && { label: 'Reading Lists', rune: 'ᚱ', value: m.lists.reading.toLocaleString(), sub: m.lists.wish ? `${m.lists.wish.toLocaleString()} wish-listed` : null },
  ].filter(Boolean)

  const pill = (text, color) => (
    <span key={text} style={{ fontSize: 11.5, color, padding: '4px 11px', borderRadius: 999, border: `1px solid ${color}44`, background: 'rgba(26,18,14,0.6)' }}>{text}</span>
  )

  // Which MangaUpdates series this is, so a wrong match is easy to spot
  const matchedLabel = `${m.title || 'Unknown title'}${m.year ? ` (${m.year})` : ''}`

  return (
    <section className="val-section" style={sectionStyle}>
      <SectionDivider title="Release Ledger" rune="ᚲ" right="MangaUpdates" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div style={{ marginTop: -10, fontSize: 13, color: C.textDim, overflowWrap: 'anywhere' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.2em', color: C.textMuted, marginRight: 8 }}>MATCHED:</span>
          {m.url ? (
            <a href={m.url} target="_blank" rel="noopener noreferrer" style={{ color: C.gold, textDecoration: 'underline', textDecorationColor: `${C.gold}66`, textUnderlineOffset: 3, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
              {matchedLabel}
            </a>
          ) : (
            <span style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>{matchedLabel}</span>
          )}
          <button type="button" onClick={hide} style={{ ...smallBtn, marginLeft: 12, verticalAlign: 'middle' }}
            aria-label={`Not this series: hide the MangaUpdates ledger for ${getTitle(media)}`}>
            NOT THIS SERIES
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {tiles.map(t => <LedgerTile key={t.label} {...t} />)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : 'minmax(0,1fr) minmax(0,1.2fr)', gap: isCompact ? 22 : 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            {m.status.length > 0 && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 10 }}>ᛊ Release Status</div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {m.status.map(line => (
                    <li key={line} style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15.5, color: C.textMuted, overflowWrap: 'anywhere' }}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {m.anime && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚨ Anime Adapts</div>
                <div style={{ fontSize: 13, color: C.textMuted, overflowWrap: 'anywhere' }}>
                  {[m.anime.start && `From ${m.anime.start}`, m.anime.end && `to ${m.anime.end}`].filter(Boolean).join(' ')}
                </div>
              </div>
            )}
            {(original.length > 0 || english.length > 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {original.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚢ Original Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{original.map(p => pill(p.name, C.gold))}</div>
                  </div>
                )}
                {english.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᛖ English Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{english.map(p => pill(p.name, C.aurora))}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {m.releases.length > 0 && (
            <div style={{ minWidth: 0 }}>
              <div style={{ ...tinyLabel, marginBottom: 10 }}>ᚾ Latest Releases</div>
              <Panel accent={C.primary} style={{ padding: '6px 0' }}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {m.releases.map((r, i) => (
                    <li key={`${r.chapter}-${r.date}-${i}`} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'baseline', gap: 14, padding: '11px 18px', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                      <span style={{ fontFamily: FONT.display, fontSize: 12.5, letterSpacing: '0.08em', color: C.primary, whiteSpace: 'nowrap' }}>
                        {r.volume ? `Vol. ${r.volume} ` : ''}{r.chapter ? `Ch. ${r.chapter}` : '—'}
                      </span>
                      <span style={{ fontSize: 12.5, color: C.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.groups.join(', ')}>
                        {r.groups.join(', ') || 'Unknown group'}
                      </span>
                      <span style={{ fontSize: 11.5, color: C.textDim, whiteSpace: 'nowrap' }}>{ledgerDate(r.date)}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          )}
        </div>

        {m.url && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <a href={m.url} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: '0.1em', color: C.gold, padding: '0 16px', minHeight: isCompact ? 44 : 36, display: 'inline-flex', alignItems: 'center', gap: 8, borderRadius: 999, border: `1px solid ${C.borderGold}`, background: C.goldSoft, fontFamily: FONT.display, textDecoration: 'none' }}>
              OPEN ON MANGAUPDATES
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
            </a>
            {m.lastUpdated && <span style={{ fontSize: 11, color: C.textDim }}>Updated {ledgerDate(m.lastUpdated)}</span>}
          </div>
        )}
      </div>
    </section>
  )
}

// ── Main InfoPage ─────────────────────────────────────────────────────────────
export default function InfoPage({ anilistId, onBack }) {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  // Only a positive whole number is an AniList id; anything else (missing,
  // "abc") goes straight to the failed-to-load view instead of a skeleton
  // that never ends or a random title.
  const numericId = /^[1-9]\d{0,9}$/.test(String(anilistId ?? '')) ? Number(anilistId) : null

  const [data,         setData]         = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  // The entry the form was opened with: kept as it was, so the form (and
  // what was typed) survives the session ending while it is open
  const [modalEntry,   setModalEntry]   = useState(null)
  const [showAllChars, setShowAllChars] = useState(false)
  const [showSpoilers, setShowSpoilers] = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)
  const [attempt,      setAttempt]      = useState(0)

  // The reader's own entry for this title. It is only known once auth has
  // settled and the list lookup has answered (for this user and this id);
  // until then the Add/Edit button shows a neutral placeholder rather than
  // flashing "Add to My List". Signed out, there is nothing to look up.
  // The list shared with the Dashboard and My List answers at once when
  // it has been loaded this visit; the lookup below confirms it.
  const [lookup, setLookup] = useState({ user: null, id: null, entry: null })
  const cachedList    = useCachedList(user)
  const cachedEntry   = cachedList && numericId ? (cachedList.find(m => Number(m.anilistId) === numericId) ?? null) : null
  const lookupFresh   = !!user && lookup.user === user && lookup.id === anilistId
  // A lookup that found nothing still yields to the shared list, so an
  // entry brought back with Undo (or quick-added elsewhere) shows again.
  const existing      = lookupFresh ? (lookup.entry ?? cachedEntry) : cachedEntry
  const entryChecked  = !authLoading && (!user || lookupFresh || !!cachedList)
  const setExisting   = useCallback(entry => setLookup({ user, id: anilistId, entry }), [user, anilistId])

  // Resolves to the reader's entry, or null (none, or the lookup failed —
  // the page still works without it and the entry form finds a duplicate
  // on save).
  const lookUpEntry = useCallback(
    () => axios.get(API, { params: { anilistId: numericId } }).then(r => (Array.isArray(r.data) ? (r.data[0] ?? null) : null), () => null),
    [numericId],
  )
  const fetchExisting = () => {
    if (!user) return
    const forUser = user
    lookUpEntry().then(entry => setLookup({ user: forUser, id: anilistId, entry }))
  }

  // Looked up even when AniList fails, so the entry can still be edited
  // from the failure screen.
  useEffect(() => {
    if (authLoading || !user || !numericId) return
    let cancelled = false
    lookUpEntry().then(entry => { if (!cancelled) setLookup({ user, id: anilistId, entry }) })
    return () => { cancelled = true }
  }, [authLoading, user, anilistId, numericId, lookUpEntry, attempt])

  // The shell keys this page by id (ErrorBoundary key `Info:<id>`), so a new
  // title always remounts with fresh state — no manual reset needed here.
  useEffect(() => {
    if (!numericId) return
    window.scrollTo({ top: 0, behavior: 'instant' })

    let cancelled = false
    const run = async () => {
      let d = null
      try {
        d = await fetchMangaDetail(numericId)
      } catch (err) {
        if (!cancelled) console.error('InfoPage fetch error:', err)
      }
      if (cancelled) return
      setData(d)
      setLoading(false)
    }
    run()
    return () => { cancelled = true }
  }, [numericId, attempt])

  usePageTitle(data ? `${getTitle(data)} · Valhalla` : 'Valhalla')

  const closeModal = useCallback(() => setShowModal(false), [])
  const openModal  = () => { setModalEntry(existing); setShowModal(true) }
  const retry = () => { setLoading(true); setAttempt(a => a + 1) }

  if (numericId && loading) return (
    <>
      <AniListBusyNote style={{ marginBottom: 18 }} />
      <Spinner isCompact={isCompact} />
    </>
  )

  if (!data) {
    const failBtn = { fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
        <ShieldEmblem size={44} color={C.textDim} strokeWidth={1} />
        <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>No skald remembers this saga. Failed to load title data.</div>
        {existing && (
          <div style={{ fontSize: 13, color: C.textDim, overflowWrap: 'anywhere', maxWidth: 420 }}>
            It is still in your list as <span style={{ color: C.text }}>{existing.title}</span>.
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {numericId && (
              <button type="button" onClick={retry} style={{ ...failBtn, color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55` }}>
                <RetryIcon size={14} />
                RETRY
              </button>
            )}
            {onBack && (
              <button type="button" onClick={onBack} style={{ ...failBtn, color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}` }}>← BACK</button>
            )}
            {existing && (
              <button type="button" onClick={openModal} style={{ ...failBtn, color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55` }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
                EDIT MY ENTRY
              </button>
            )}
          </div>
        {showModal && modalEntry && (
          <EntryModal
            mangaData={null}
            existingEntry={modalEntry}
            onClose={closeModal}
            onSaved={(saved) => { setShowModal(false); if (saved?._id) setExisting(saved); else fetchExisting() }}
            onDeleted={() => { setShowModal(false); setExisting(null) }}
            isCompact={isCompact}
          />
        )}
      </div>
    )
  }

  // ── Derived values ──────────────────────────────────────────────────────────
  const type         = detectMangaType(data)
  const tColor       = typeColor(type)
  const year         = getYear(data)
  const cover        = getCover(data)
  const title        = getTitle(data)
  const altTitle     = data.title?.romaji !== title ? data.title?.romaji : null
  const nativeTitle  = data.title?.native || null
  const aniScore     = formatScore(data.averageScore)
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const synopsis     = cleanDescription(data.description)
  const longSynopsis = synopsis.length > 700

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  // Unnamed people are left out (AniList sometimes has no name for one)
  const staffEdges = (data.staff?.edges || []).filter(e => e?.node?.name?.full &&
    ['Story', 'Art', 'Story & Art', 'Original Story', 'Character Design', 'Original Character Design'].includes(e.role)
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

  // Official reading links (AniList), shown in the shared "Where to read" panel
  const readLinks = anilistLinks(data.externalLinks)
  const heroArt   = data.bannerImage || cover
  const gridCols  = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  // Ongoing titles often have no known total: progress still shows as
  // "12 / ?", just without the bar.
  const myChCur   = existing?.chapters?.current ?? 0
  const myChTotal = existing?.chapters?.total > 0 ? existing.chapters.total : null
  const showMyProgress = !!myChTotal || myChCur > 0

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      {onBack && (
        <div style={{ marginBottom: 26 }}>
          <button
            type="button"
            onClick={onBack}
            style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
            onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            BACK
          </button>
        </div>
      )}

      {/* Hero — layered: banner art, hearth-fire wash, then poster + details */}
      <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
        {heroArt && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: data.bannerImage ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
          </div>
        )}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(12,8,6,0.55) 0%, rgba(12,8,6,0.82) ${isCompact ? '35%' : '30%'}, rgba(12,8,6,0.94) 100%)` }} />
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

          {/* Poster + action button */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', flexShrink: 0 }}>
            <div style={{ position: 'relative', width: posterW, height: posterH }}>
              {/* glow halo behind the poster */}
              <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
              <div style={{ position: 'relative', width: posterW, height: posterH, background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(12,8,6,0.6), 0 0 0 5px ${tColor}33` }}>
                {cover ? <img {...(data.coverImage?.extraLarge && data.coverImage?.large ? anilistPosterProps(data.coverImage, `${posterW}px`) : { src: cover })} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
                <Filigree color={C.gold} size={14} opacity={0.8} />
              </div>
            </div>

            {!entryChecked ? (
              // Still finding out whether this title is in the reader's list
              <div role="status" aria-label="Checking your list" style={{ width: posterW, minHeight: 46, borderRadius: 999, boxSizing: 'border-box', border: `1px solid ${C.borderGold}`, ...shimmerBg }} />
            ) : (
            <button
              type="button"
              onClick={() => { if (!user) { navigate('/profile'); return } openModal() }}
              style={{
                width: posterW, minHeight: 46, borderRadius: 999,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: existing ? (statusCfg?.color || C.gold) : C.bg,
                background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A84E)`,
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
              to={compareWithHref('manga', data.id ?? numericId)}
              className="val-info-compare"
              style={{
                width: posterW, minHeight: 44, borderRadius: 999, boxSizing: 'border-box', textDecoration: 'none',
                fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: C.aurora, background: 'rgba(16,11,8,0.6)', border: `1px solid ${C.borderAurora}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>
              Compare
            </Link>
          </div>

          {/* Info column */}
          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{type}</span>
              {data.status && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'FINISHED' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'FINISHED' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'FINISHED' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {data.status === 'RELEASING' && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                  {formatStatus(data.status)}
                </span>
              )}
              {data.countryOfOrigin && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: C.aurora, padding: '5px 13px', borderRadius: 999, border: `1px solid ${C.aurora}55`, background: C.auroraSoft, fontFamily: FONT.display, fontWeight: 600 }}>{data.countryOfOrigin}</span>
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
              {nativeTitle && (
                <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, letterSpacing: '0.06em', overflowWrap: 'anywhere' }}>{nativeTitle}</div>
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
              <HeroStat
                label="Mine" rune="★"
                sub={entryChecked && !existing ? 'Not in list'
                  : existing?.updatedAt && existing.updatedAt !== existing.createdAt ? <RelTime date={existing.updatedAt} prefix="Updated " />
                  : existing?.createdAt ? <RelTime date={existing.createdAt} prefix="Added " />
                  : null}
              >
                <div title={myScoreHint(existing?.rating)} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  {existing?.rating ? <span className="val-sr">My rating: {myScoreHint(existing.rating)}</span> : null}
                  <span aria-hidden={existing?.rating ? true : undefined} style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(existing?.rating), lineHeight: 1, transition: 'color .3s' }}>
                    {existing?.rating || '—'}
                  </span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
              {data.popularity > 0 && (
                <HeroStat label="Readers" rune="ᚱ">
                  <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 26 : 30, fontWeight: 700, color: C.crystal, lineHeight: 1.15 }}>{data.popularity.toLocaleString()}</div>
                </HeroStat>
              )}
            </div>

            {/* Chapters / volumes / progress */}
            {(data.chapters > 0 || data.volumes > 0 || showMyProgress) && (
              <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
                {[
                  data.chapters > 0 && { label: 'Chapters', value: data.chapters, rune: 'ᚹ' },
                  data.volumes  > 0 && { label: 'Volumes',  value: data.volumes,  rune: 'ᚢ' },
                  showMyProgress && { label: 'My Progress', value: myChTotal ? `${myChCur}/${myChTotal}` : `${myChCur} / ?`, rune: 'ᛗ', color: tColor, pct: myChTotal ? Math.min(100, (myChCur / myChTotal) * 100) : null },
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

            {/* Creators inline */}
            {staffEdges.length > 0 && (
              <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
                <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
                <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{staffEdges.map(e => `${e.node.name.full} (${e.role})`).join(' · ')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* My Review */}
      {existing?.review && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="My Review" rune="ᚾ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
            <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {existing.review}
            </p>
          </Panel>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Synopsis" rune="ᛊ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <p style={{
              fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch', overflowWrap: 'anywhere',
              ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
            }}>
              {synopsis}
            </p>
            {longSynopsis && (
              <button type="button" onClick={() => setSynopsisOpen(o => !o)} aria-expanded={synopsisOpen}
                style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0', minHeight: isCompact ? 44 : 'auto' }}>
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL TALE ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      {/* Overview */}
      <section className="val-section" style={sectionStyle}>
        <SectionDivider title="Overview" rune="ᚱ" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>

          {/* AniList metadata grid */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
            {[
              { label: 'Status',     value: formatStatus(data.status),              rune: 'ᛊ' },
              { label: 'Format',     value: data.format?.replace(/_/g, ' '),        rune: 'ᛏ' },
              { label: 'Start Date', value: anilistDateToString(data.startDate),    rune: 'ᛞ' },
              { label: 'End Date',   value: anilistDateToString(data.endDate),      rune: 'ᛞ' },
              { label: 'Country',    value: data.countryOfOrigin,                   rune: 'ᚱ' },
              { label: 'Readers',    value: data.popularity ? data.popularity.toLocaleString() : null, rune: 'ᚠ' },
            ].filter((r) => r.value).map((row) => (
              <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
                  <span aria-hidden="true" style={{ color: C.gold }}>{row.rune}</span>{row.label}
                </div>
                <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
              </div>
            ))}
          </div>

          {/* My entry grid */}
          {existing && (() => {
            const myRows = [
              existing.dateStarted   && { label: 'My Start Date', value: formatDate(existing.dateStarted),   rune: 'ᛞ' },
              existing.dateCompleted && { label: 'My End Date',   value: formatDate(existing.dateCompleted), rune: 'ᛞ' },
              existing.rereadCount > 0 && { label: 'Times Read', value: `${existing.rereadCount}×`,         rune: 'ᚲ' },
              existing.platforms?.length > 0 && { label: 'Reading On', value: <PlatformList platforms={existing.platforms} isCompact={isCompact} />, rune: 'ᛚ' },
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
                  <span key={i} style={{ fontSize: 11.5, color: t.isMediaSpoiler ? C.red : C.textMuted, padding: '4px 11px', borderRadius: 999, border: `1px solid ${t.isMediaSpoiler ? C.red + '44' : 'rgba(255,255,255,0.08)'}`, background: 'rgba(26,18,14,0.6)' }}>{t.name}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Where to read: AniList's official links (replaces "Read Online") */}
      {readLinks.length > 0 && (
        <div className="val-section val-feat" style={sectionStyle}>
          <WhereToWatch theme={C} links={readLinks} verb="Read" />
        </div>
      )}

      <ReleaseLedger media={data} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Your history with this title (only when it's in your list) */}
      {existing?._id && (
        <div className="val-section val-feat" style={sectionStyle}>
          <EntryHistory realm="manga" entryId={existing._id} theme={C} />
        </div>
      )}

      {/* The whole saga: sequels, side stories and the anime adaptation */}
      <div className="val-section val-feat" style={sectionStyle}>
        <AniListFranchise realm="manga" anilistId={data.id ?? anilistId} theme={C} entries={user ? cachedList || undefined : undefined} signedIn={!!user} />
      </div>

      {/* Staff */}
      {staffEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Staff" rune="ᚾ" right={`${staffEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {staffEdges.map((edge, i) => <StaffCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* Characters */}
      {charEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Characters" rune="ᛈ" right={`${charEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllChars ? charEdges : charEdges.slice(0, 12)).map((edge, i) => (
              <CharacterCard key={i} edge={edge} />
            ))}
          </div>
          {charEdges.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllChars((s) => !s)}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllChars ? '▲ Show Less' : `▼ Show All ${charEdges.length} Characters`}</button>
          )}
        </section>
      )}

      {/* Relations */}
      {relationEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Related Titles" rune="ᚦ" right={`${relationEdges.length} related`} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {relationEdges.map((edge, i) => <RelationCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* Readers' recommendations (AniList), loaded when scrolled near */}
      <CommunityRecs anilistId={data.id ?? numericId} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Add/Edit modal */}
      {showModal && (
        <EntryModal
          mangaData={data}
          existingEntry={modalEntry}
          onClose={closeModal}
          onSaved={(saved) => { setShowModal(false); if (saved?._id) setExisting(saved); else fetchExisting() }}
          onDeleted={() => { setShowModal(false); setExisting(null) }}
          onFoundExisting={setExisting}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
