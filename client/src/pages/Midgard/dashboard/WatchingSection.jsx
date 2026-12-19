import { useState } from 'react'
import { tmdbPosterProps } from '../../../utils/display'
import { SectionHeader, HorizontalScroll, PosterBadge, Placeholder } from '../../../components/dashboard/DashUI'
import { CARD_W, CARD_H, RADIUS, sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import { episodeProgress, typeLabel, kindOf, progressLabel, dayDiff, airDayLabel } from '../entryShared'
import InfoLink from '../InfoLink'
import { QuickMenu } from '../QuickActions'
import EmptyHint from '../EmptyHint'
import { typeColor } from './dramaRails'

// ── 3. CURRENTLY WATCHING ─────────────────────────────────────────────────────
// "Ep 7 · Fri": the next episode, when it airs within the next month
function nextAirLabel(next) {
  const diff = dayDiff(next?.air_date)
  if (diff == null || diff < 0 || diff > 30) return null
  return `Ep ${next.episode_number} · ${airDayLabel(next.air_date)}`
}

function WatchingCard({ drama, next, onEdit, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const type     = drama.type || 'Drama'
  const tColor   = typeColor(type)
  // Unknown total (null/0) still shows "EP n", just without the bar
  const ep       = episodeProgress(drama.episodes)
  const progress = ep.pct
  const canNav = !!drama.tmdbId
  // "S2 · Ep 5/16" when a season is tracked
  const seasonNo = Number(drama.season?.current) > 0 && Number(drama.season?.total) > 1 ? drama.season.current : null
  const airs     = nextAirLabel(next)
  // No TMDB link: open the editor instead of a dead card
  const activate = onEdit ? () => onEdit(drama) : undefined

  const w = isCompact ? CARD_W.compact : 156
  const h = isCompact ? CARD_H.compact : 224

  const label = [canNav ? drama.title : `Edit ${drama.title}`, progressLabel(drama), airs && `next ${airs}`].filter(Boolean).join(', ')

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0, width: w, borderRadius: RADIUS, scrollSnapAlign: 'start',
        transform: hovered ? 'translateY(-8px)' : 'none',
        transition: 'transform .45s cubic-bezier(.16,1,.3,1)',
      }}
    >
    <InfoLink
      id={canNav ? drama.tmdbId : null}
      kind={kindOf(drama)}
      onActivate={activate}
      aria-label={label}
      style={{
        width: w, borderRadius: RADIUS,
        cursor: canNav || onEdit ? 'pointer' : 'default',
      }}
    >
      <div style={{
        width: w, height: h, background: C.surface, borderRadius: RADIUS,
        border: `1px solid ${hovered ? C.primary + 'aa' : 'rgba(255,255,255,0.06)'}`,
        overflow: 'hidden', position: 'relative',
        boxShadow: hovered ? `0 22px 50px rgba(0,0,0,0.6), 0 0 30px ${C.primary}33` : '0 8px 22px rgba(0,0,0,0.45)',
        transition: 'border-color .3s ease, box-shadow .3s ease',
      }}>
        {drama.coverImage
          ? <img {...tmdbPosterProps(drama.coverImage, `${w}px`)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Placeholder size={isCompact ? 26 : 34} />
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.45), transparent 30%, transparent 55%, rgba(6,12,16,0.85))' }} />
        <PosterBadge color={tColor} style={{ top: 8, left: 8, fontSize: isCompact ? 8 : 9 }}>{typeLabel(type, isCompact)}</PosterBadge>
        {airs && (
          <PosterBadge color={C.aurora} style={{
            top: isCompact ? 30 : 34, left: 8, fontSize: isCompact ? 8 : 9, maxWidth: 'calc(100% - 16px)',
            overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-flex', alignItems: 'center', gap: 5, boxSizing: 'border-box',
          }}>
            <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, background: C.aurora, boxShadow: `0 0 6px ${C.aurora}` }} />
            {airs}
          </PosterBadge>
        )}
        {ep.show && (
          <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: FONT.display }}>
            <span style={{ fontSize: isCompact ? 9 : 10, letterSpacing: '0.18em', color: C.primary }}>{seasonNo ? `S${seasonNo} · EP` : 'EP'}</span>
            <span style={{ fontSize: isCompact ? 12 : 14, fontWeight: 700, color: C.text }}>
              {ep.current}
              {ep.hasTotal && <span style={{ color: C.textMuted, fontWeight: 400 }}> / {ep.total}</span>}
            </span>
          </div>
        )}
        <div style={{ opacity: hovered ? 1 : 0, transition: 'opacity .3s' }}>
          <Filigree color={C.primary} size={isCompact ? 10 : 13} opacity={0.9} />
        </div>
      </div>
      {progress != null && (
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
      }}>{drama.title}</div>
    </InfoLink>
    <QuickMenu entry={drama} disc={isCompact ? 26 : 28} style={{ position: 'absolute', top: 0, right: 0 }} />
    </div>
  )
}

// Most recently touched first (updatedAt, falling back to createdAt)
export default function CurrentlyWatchingSection({ dramas, airing, onEdit, isCompact }) {
  const watching = dramas
    .filter(d => d.status === 'Watching')
    .sort((a, b) => lastTouched(b) - lastTouched(a))
  if (!watching.length) {
    return (
      <section className="mid-section" style={sectionGap(isCompact)}>
        <SectionHeader title="Currently Watching" rune="ᚹ" isCompact={isCompact} />
        <EmptyHint
          compact
          title="Start a new voyage"
          text={dramas.some(d => d.status === 'Plan to Watch')
            ? 'Nothing underway. Set sail with one from your Plan to Watch, or find something new.'
            : 'Nothing underway. Find a drama to set sail with.'}
          action={{ label: 'Browse', to: '?page=Browse' }}
          secondary={dramas.some(d => d.status === 'Plan to Watch') ? { label: 'Plan to Watch', to: '?page=My+List&status=Plan+to+Watch' } : undefined}
          style={{
            borderRadius: 16, border: `1px dashed ${C.borderGold}`,
            background: 'linear-gradient(180deg, rgba(21,35,46,0.45), rgba(14,24,32,0.35))',
          }}
        />
      </section>
    )
  }
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Currently Watching" rune="ᚹ" count={watching.length} isCompact={isCompact} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {watching.map(d => (
          <WatchingCard
            key={d._id} drama={d} onEdit={onEdit} isCompact={isCompact}
            next={kindOf(d) === 'tv' && d.tmdbId != null ? airing[String(d.tmdbId)] : null}
          />
        ))}
      </HorizontalScroll>
    </section>
  )
}
