import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SectionHeader, HorizontalScroll, PosterBadge, Placeholder } from '../../../components/dashboard/DashUI'
import { CARD_W, CARD_H, RADIUS, sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { C, FONT, TYPE_COLOR } from '../theme'
import { Filigree } from '../ornaments'
import { infoPath, pagePath } from '../links'
import { EmptyHint } from '../ui'
import CoverImg from '../CoverImg'
import { BehindChip, QuickMenu } from '../quickActions'
import { useLatestChapters, behindOf } from '../chaptersBehind'

// ── 3. CURRENTLY READING ──────────────────────────────────────────────────────
function ReadingCard({ manga, isCompact, behind }) {
  const [hovered, setHovered] = useState(false)
  const type     = manga.type || 'Manga'
  const tColor   = TYPE_COLOR[type] || C.primary
  // Ongoing titles often have no known total: still show the chapter
  // reached, just without a bar.
  const chCur    = manga.chapters?.current || 0
  const chTotal  = manga.chapters?.total > 0 ? manga.chapters.total : null
  const progress = chTotal ? (chCur / chTotal) * 100 : null
  const canNav = !!manga.anilistId

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  const lift = hovered ? 'translateY(-8px)' : 'none'
  const behindLabel = behind == null ? '' : behind === 0 ? ', caught up' : `, ${behind} chapters behind`

  // A real link when the entry has an AniList page; a plain card otherwise.
  // The ⋯ status menu sits beside it in the wrapper, never inside.
  const Shell = canNav ? Link : 'div'
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', flexShrink: 0, width: w, scrollSnapAlign: 'start' }}
    >
      <Shell
        {...(canNav ? { to: infoPath(manga.anilistId), className: 'val-card', 'aria-label': manga.title + behindLabel } : {})}
        style={{
          display: 'block', color: 'inherit', textDecoration: 'none',
          width: w, borderRadius: RADIUS,
          cursor: canNav ? 'pointer' : 'default',
          transform: lift,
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
          {manga.coverImage
            ? <CoverImg src={manga.coverImage} sizes={`${w}px`} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <Placeholder size={isCompact ? 26 : 34} />
          }
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.45), transparent 30%, transparent 55%, rgba(12,8,6,0.85))' }} />
          <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{type}</PosterBadge>
          {(chTotal || chCur > 0) && (
            <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
              <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>CH</span>
              <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
                {chCur}{chTotal && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {chTotal}</span>}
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
        }}>{manga.title}</div>
        {behind != null && <BehindChip behind={behind} small style={{ marginTop: 6 }} />}
      </Shell>
      <QuickMenu
        entry={manga} title={manga.title} ring={isCompact ? 26 : 28}
        style={{ top: 0, right: 0, transform: lift, transition: 'transform .45s cubic-bezier(.16,1,.3,1)' }}
      />
    </div>
  )
}

export default function CurrentlyReadingSection({ manga, isCompact, signedIn }) {
  // Most recently updated first (falls back to when it was added)
  const reading = manga
    .filter(m => m.status === 'Reading')
    .sort((a, b) => lastTouched(b) - lastTouched(a))
  // Latest released chapters (MangaUpdates / AniList), cached for hours
  const latest = useLatestChapters(reading)
  if (!reading.length) {
    // Signed in with nothing on the go: a nudge towards Browse
    if (!signedIn) return null
    return (
      <section className="val-section" style={sectionGap(isCompact)}>
        <SectionHeader title="Currently Reading" rune="ᚹ" isCompact={isCompact} />
        <EmptyHint
          compact
          message="Start a new saga"
          sub="Nothing marked as Reading yet — find your next one."
          action={{ label: 'Browse', to: pagePath('Browse') }}
          style={{ padding: isCompact ? '20px 12px' : '24px 16px', borderRadius: 16, background: 'rgba(26,18,14,0.35)', border: '1px solid rgba(255,255,255,0.05)' }}
        />
      </section>
    )
  }
  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Reading" rune="ᚹ" count={reading.length} isCompact={isCompact} />
      <HorizontalScroll memoryKey="reading" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {reading.map(m => <ReadingCard key={m._id} manga={m} isCompact={isCompact} behind={behindOf(m, latest)} />)}
      </HorizontalScroll>
    </section>
  )
}
