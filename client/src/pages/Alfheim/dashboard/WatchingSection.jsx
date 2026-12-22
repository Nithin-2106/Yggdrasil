import { useState } from 'react'
import { Link } from 'react-router-dom'
import { storedAnilistPosterProps } from '../../../utils/display'
import { SectionHeader, HorizontalScroll, PosterBadge, Placeholder } from '../../../components/dashboard/DashUI'
import { CARD_W, CARD_H, RADIUS, sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { C, FONT } from '../theme'
import { Filigree, ElvenStar } from '../ornaments'
import { episodeProgress } from '../entryShared'
import { infoTo, linkReset } from '../infoLink'
import { DAY_MS, nextEpisode, whenLabel } from './airing'

function CalendarGlyph({ size = 10 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  )
}

// ── 3. CURRENTLY WATCHING ─────────────────────────────────────────────────────
function WatchingCard({ anime, isCompact, airing, now }) {
  const [hovered, setHovered] = useState(false)
  // With an unknown total, episodes watched still show ("EP 5"), just no bar
  const ep = episodeProgress(anime.episodes)
  const progress = ep?.pct ?? null
  const canNav = !!anime.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  // Next episode: "Ep 7 · Fri", or "Ep 7 · in 3h" inside a day
  const next  = nextEpisode(airing, now)
  const soon  = next && next.airingAt - now < DAY_MS
  const airsLabel = next && `Ep ${next.episode} · ${whenLabel(next.airingAt, now)}`
  const airsSpoken = next && `episode ${next.episode} airs ${soon ? whenLabel(next.airingAt, now) : new Date(next.airingAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`

  // A real link when the entry is tied to AniList; otherwise a plain card
  const Wrap = canNav ? Link : 'div'
  return (
    <Wrap
      {...(canNav ? { to: infoTo(anime.anilistId), 'aria-label': [anime.title, airsSpoken].filter(Boolean).join(', ') } : {})}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...linkReset, display: 'block',
        flexShrink: 0, width: w, borderRadius: RADIUS, scrollSnapAlign: 'start',
        cursor: canNav ? 'pointer' : 'default',
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <div style={{
        width: w, height: h, background: C.surface, borderRadius: RADIUS,
        border: `1px solid ${hovered ? C.primary + 'aa' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', position: 'relative',
        boxShadow: hovered ? `0 22px 50px rgba(0,0,0,0.6), 0 0 30px ${C.primary}33` : '0 8px 22px rgba(0,0,0,0.45)',
        transition: 'border-color .3s ease, box-shadow .3s ease',
      }}>
        {anime.coverImage
          ? <img {...storedAnilistPosterProps(anime.coverImage, `${w}px`)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Placeholder size={isCompact ? 26 : 34} />
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.45), transparent 30%, transparent 55%, rgba(7,11,22,0.85))' }} />
        {anime.format && <PosterBadge color={C.gold} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{anime.format}</PosterBadge>}
        {next && (
          <PosterBadge
            color={soon ? C.gold : C.aurora}
            style={{
              top: anime.format ? (isCompact ? 30 : 33) : 8, left: 8, fontSize: isCompact ? 8 : 9,
              display: 'inline-flex', alignItems: 'center', gap: 4, textTransform: 'uppercase',
              boxShadow: soon ? `0 0 12px ${C.gold}44` : 'none',
            }}
          >
            <CalendarGlyph size={isCompact ? 9 : 10} />{airsLabel}
          </PosterBadge>
        )}
        {ep && (
          <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
            <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>EP</span>
            <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
              {ep.current}{ep.total && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {ep.total}</span>}
            </span>
          </div>
        )}
        <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
          <Filigree color={C.primary} size={isCompact ? 10 : 13} opacity={0.9} />
        </div>
      </div>
      {progress !== null && (
        <div style={{ height: 3, background: 'rgba(255,255,255,0.07)', marginTop: 8, borderRadius: 3, overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: `${Math.min(progress, 100)}%`, borderRadius: 3,
            background: `linear-gradient(to right, ${C.aurora}, ${C.primary})`,
            boxShadow: `0 0 8px ${C.primary}`,
            transition: 'width .5s ease',
          }} />
        </div>
      )}
      <div style={{
        marginTop: 8, fontSize: isCompact ? 12 : 13, fontWeight: 600,
        color: hovered ? C.text : C.textMuted,
        transition: 'color .3s', lineHeight: 1.3,
        overflow: 'hidden', display: '-webkit-box',
        WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
      }}>{anime.title}</div>
    </Wrap>
  )
}


export default function CurrentlyWatchingSection({ anime, isCompact, airingMap, now, signedIn }) {
  const watching = anime
    .filter(a => a.status === 'Watching')
    .sort((a, b) => lastTouched(b) - lastTouched(a))
  if (!watching.length) {
    if (!signedIn) return null
    // Signed in but nothing on the go: a short hint, not a missing section
    return (
      <section className="alf-section" style={sectionGap(isCompact)}>
        <SectionHeader title="Currently Watching" rune="ᚹ" isCompact={isCompact} />
        <div style={{
          display: 'flex', alignItems: 'center', gap: isCompact ? 12 : 18, flexWrap: 'wrap',
          padding: isCompact ? '16px 14px' : '20px 24px', borderRadius: 16,
          background: `linear-gradient(90deg, ${C.primary}10, rgba(14,21,38,0.45) 50%)`,
          border: '1px solid rgba(255,255,255,0.06)',
        }}>
          <ElvenStar size={isCompact ? 26 : 30} color={C.primary} strokeWidth={1.2} style={{ opacity: 0.7 }} />
          <div style={{ flex: '1 1 180px', minWidth: 0, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 17 : 19, color: C.textMuted, lineHeight: 1.35 }}>
            Nothing on the go. Start something new.
          </div>
          <Link to="/alfheim?page=Archive" style={{
            ...linkReset,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999,
            padding: '0 22px', minHeight: 44, boxSizing: 'border-box', whiteSpace: 'nowrap',
          }}>
            Open the Archive
          </Link>
        </div>
      </section>
    )
  }
  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Watching" rune="ᚹ" count={watching.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {watching.map(a => (
          <WatchingCard
            key={a._id} anime={a} isCompact={isCompact} now={now}
            airing={a.anilistId ? airingMap?.get(Number(a.anilistId)) : null}
          />
        ))}
      </HorizontalScroll>
    </section>
  )
}
