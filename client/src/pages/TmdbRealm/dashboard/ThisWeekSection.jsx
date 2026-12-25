import { SectionHeader, HorizontalScroll, Placeholder, SeeAllLink } from '../../../components/dashboard/DashUI'
import { weekListPath } from '../../../utils/listFilters'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { tmdbPosterProps } from '../../../utils/display'
import { kindOf, localDay, dayDiff } from '../entryShared'
import InfoLink from '../InfoLink'
import { AIRING_STATUSES } from './useAiring'
import { InlineError } from './RailStates'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

function ThisWeekDay({ day, items, isCompact }) {
  const { C } = useRealm()
  const diff = dayDiff(day)
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const weekday = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', { weekday: 'long' })
  const isToday = diff === 0
  const accent = isToday ? C.gold : items.length ? C.primary : C.textDim

  return (
    <div style={{
      flexShrink: 0, width: isCompact ? 168 : 'auto', minWidth: 0, boxSizing: 'border-box',
      position: 'relative', borderRadius: 14, padding: '12px 10px',
      background: isToday
        ? `radial-gradient(120% 70% at 50% 0%, ${C.gold}1c, transparent 70%), linear-gradient(180deg, rgba(${C.rgb.raised},0.78), rgba(${C.rgb.panel},0.62))`
        : `linear-gradient(180deg, rgba(${C.rgb.raised},0.62), rgba(${C.rgb.panel},0.5))`,
      border: `1px solid ${isToday ? C.borderGold : 'rgba(255,255,255,0.06)'}`,
      opacity: items.length ? 1 : 0.6,
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.18em, var(--ls-max))', textTransform: 'uppercase', color: accent, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {weekday}
        </span>
        <span aria-hidden="true" style={{ fontFamily: FONT.display, fontSize: isCompact ? 15 : 17, fontWeight: 700, color: isToday ? C.gold : C.textMuted }}>{d}</span>
      </div>
      {items.length === 0 ? (
        <div role="img" aria-label={`Nothing airs ${weekday === 'Today' || weekday === 'Tomorrow' ? weekday.toLowerCase() : `on ${weekday}`}`} style={{ height: 2, borderRadius: 2, marginTop: 18, background: `linear-gradient(90deg, transparent, ${C.textDim}55, transparent)` }} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items.map(({ drama, next }) => {
            const sTotal = Number(drama.season?.total) || 0
            const epText = `${next.season_number > 1 || sTotal > 1 ? `S${next.season_number} · ` : ''}Ep ${next.episode_number}`
            return (
              <InfoLink
                key={drama._id}
                id={drama.tmdbId}
                aria-label={`${drama.title}, ${epText}, ${weekday}`}
                style={{ display: 'flex', gap: 9, alignItems: 'center', borderRadius: 10, padding: 4, margin: -4, minHeight: 44 }}
              >
                <span style={{ width: 34, height: 50, flexShrink: 0, borderRadius: 6, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.08)' }}>
                  {drama.coverImage
                    ? <img {...tmdbPosterProps(drama.coverImage, '34px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    : <Placeholder size={14} />}
                </span>
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: C.text, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>{drama.title}</span>
                  <span style={{ fontFamily: FONT.display, fontSize: 'max(9.5px, var(--fs-badge))', letterSpacing: 'min(0.12em, var(--ls-max))', color: C.aurora }}>{epText}</span>
                </span>
              </InfoLink>
            )
          })}
        </div>
      )}
    </div>
  )
}

// The next 7 days' upcoming episodes for listed Watching / Plan to Watch
// series. Hidden when nothing airs this week.
export default function ThisWeekSection({ dramas, airing, error, onRetry, isCompact }) {
  const { slug, words } = useRealm()
  if (error) {
    return (
      <section style={sectionGap(isCompact)}>
        <SectionHeader title="This Week" rune="ᛃ" isCompact={isCompact} />
        <InlineError text="Couldn’t load the airing schedule from TMDB." onRetry={onRetry} isCompact={isCompact} />
      </section>
    )
  }
  const days = Array.from({ length: 7 }, (_, i) => localDay(i))
  const byDay = new Map(days.map(d => [d, []]))
  for (const drama of dramas) {
    if (drama.tmdbId == null || kindOf(drama) !== 'tv' || !AIRING_STATUSES.has(drama.status)) continue
    const next = airing[String(drama.tmdbId)]
    if (next?.air_date && byDay.has(next.air_date)) byDay.get(next.air_date).push({ drama, next })
  }
  const total = days.reduce((n, d) => n + byDay.get(d).length, 0)
  if (!total) return null
  for (const d of days) byDay.get(d).sort((a, b) => (a.drama.status === 'Watching' ? -1 : 0) - (b.drama.status === 'Watching' ? -1 : 0))

  const columns = days.map(day => <ThisWeekDay key={day} day={day} items={byDay.get(day)} isCompact={isCompact} />)

  return (
    <section className="mid-section" style={sectionGap(isCompact)} aria-label="This week">
      <SectionHeader title="This Week" rune="ᛃ" count={total} isCompact={isCompact} right={<SeeAllLink to={weekListPath(slug)} label={`See all: ${words.all} you’re watching or plan to`} />} />
      {isCompact ? (
        <HorizontalScroll label="This Week" memoryKey="week" isCompact gap="8px" paddingTop="2px" paddingBottom="6px">{columns}</HorizontalScroll>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, alignItems: 'start' }}>{columns}</div>
      )}
    </section>
  )
}
