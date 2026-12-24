import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { SectionHeader, HorizontalScroll, Placeholder, SeeAllLink } from '../../../components/dashboard/DashUI'
import { weekListPath } from '../../../utils/listFilters'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { C, FONT, STATUS_COLOR } from '../theme'
import { infoTo, linkReset } from '../infoLink'
import { InlineError } from '../feedback'
import { DAY_MS, timeLabel, startOfDay } from './airing'

// ── 3b. THIS WEEK ─────────────────────────────────────────────────────────────
// The next seven days of episodes for titles you're watching or plan to.

function ScheduleItem({ item, isCompact, now }) {
  const sc = STATUS_COLOR[item.status] || C.primary
  const aired = item.airingAt <= now
  const soon  = !aired && item.airingAt - now < DAY_MS
  return (
    <Link
      to={infoTo(item.id)}
      aria-label={`${item.title}, episode ${item.episode}, ${aired ? 'aired' : 'airs'} at ${timeLabel(item.airingAt)}. ${item.status}`}
      className="alf-week-item"
      style={{
        ...linkReset, display: 'flex', alignItems: 'center', gap: 9, minHeight: 44,
        padding: '6px 8px 6px 6px', borderRadius: 10, position: 'relative', minWidth: 0,
        background: 'rgba(14,21,38,0.55)', border: `1px solid ${soon ? C.gold + '55' : 'rgba(255,255,255,0.05)'}`,
        opacity: aired ? 0.55 : 1,
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 8px ${sc}` }} />
      <span style={{ width: 30, height: 43, flexShrink: 0, borderRadius: 5, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.08)' }}>
        {item.cover
          ? <img src={item.cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <Placeholder size={12} />
        }
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 }}>
        <span className="alf-week-title" style={{
          fontSize: isCompact ? 13 : 12.5, fontWeight: 600, color: C.textMuted, lineHeight: 1.25,
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
        }}>{item.title}</span>
        <span style={{ fontFamily: FONT.display, fontSize: 'max(9.5px, var(--fs-badge))', letterSpacing: '0.1em', color: soon ? C.gold : C.textDim, whiteSpace: 'nowrap' }}>
          EP {item.episode} · {timeLabel(item.airingAt)}
        </span>
      </span>
    </Link>
  )
}

export default function ThisWeekSection({ anime, airing, isCompact, now }) {
  const days = useMemo(() => {
    const start = startOfDay(now)
    const list = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i)
      return { start: d.getTime(), items: [] }
    })
    const end = (() => { const d = new Date(start); d.setDate(d.getDate() + 7); return d.getTime() })()
    if (!airing.map) return list
    const byId = new Map()
    anime.forEach(a => {
      if ((a.status === 'Watching' || a.status === 'Plan to Watch') && a.anilistId) byId.set(Number(a.anilistId), a)
    })
    airing.map.forEach((m, id) => {
      const entry = byId.get(id)
      if (!entry) return
      m.upcoming.forEach(n => {
        if (n.airingAt < start || n.airingAt >= end) return
        const day = list.findIndex((d, i) => n.airingAt >= d.start && (i === 6 || n.airingAt < list[i + 1].start))
        if (day < 0) return
        list[day].items.push({
          key: `${id}-${n.episode}`, id, episode: n.episode, airingAt: n.airingAt,
          title: entry.title || m.title?.english || m.title?.romaji || '',
          cover: m.coverImage?.medium || m.coverImage?.large || '',
          status: entry.status,
        })
      })
    })
    list.forEach(d => d.items.sort((a, b) => a.airingAt - b.airingAt))
    return list
  }, [anime, airing.map, now])

  const total = days.reduce((n, d) => n + d.items.length, 0)
  if (airing.error) {
    return (
      <section style={sectionGap(isCompact)}>
        <SectionHeader title="This Week" rune="ᛃ" isCompact={isCompact} />
        <InlineError message="Couldn’t load the airing schedule from AniList." onRetry={airing.retry} />
      </section>
    )
  }
  if (!total) return null

  const dayColumn = (d, i) => {
    const date  = new Date(d.start)
    const today = i === 0
    return (
      <div key={d.start} role="listitem" style={{
        flexShrink: 0, width: isCompact ? 168 : 'auto', minWidth: 0, 
        display: 'flex', flexDirection: 'column', gap: 6,
        padding: '10px 8px 10px', borderRadius: 14, boxSizing: 'border-box',
        background: today
          ? `radial-gradient(120% 60% at 50% 0%, ${C.gold}14, transparent 70%), rgba(14,21,38,0.45)`
          : 'rgba(14,21,38,0.3)',
        border: `1px solid ${today ? C.borderGold : 'rgba(255,255,255,0.05)'}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, padding: '0 4px 4px' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.2em, var(--ls-max))', textTransform: 'uppercase', color: today ? C.gold : C.textMuted }}>
            {today ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' })}
          </span>
          <span style={{ fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', color: C.textDim }}>
            {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        </div>
        {d.items.length ? (
          <div role="list" aria-label={`${today ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'long' })}: ${d.items.length} episode${d.items.length === 1 ? '' : 's'}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {d.items.map(item => <div role="listitem" key={item.key}><ScheduleItem item={item} isCompact={isCompact} now={now} /></div>)}
          </div>
        ) : (
          <div style={{ padding: '10px 4px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>
            No episodes
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="alf-section" style={sectionGap(isCompact)} aria-label="This week's episodes">
      <style>{`
        .alf-week-item { transition: border-color .2s, background .2s; }
        .alf-week-item:hover, .alf-week-item:focus-visible { background: rgba(21,32,57,0.8) !important; border-color: ${C.primary}55 !important; }
        .alf-week-item:hover .alf-week-title, .alf-week-item:focus-visible .alf-week-title { color: ${C.text} !important; }
      `}</style>
      <SectionHeader title="This Week" rune="ᛃ" count={total} isCompact={isCompact} right={<SeeAllLink to={weekListPath('alfheim')} label="See all: anime you’re watching or plan to" />} />
      {isCompact ? (
        <div role="list">
          <HorizontalScroll memoryKey="week" isCompact gap="8px" paddingTop="2px" paddingBottom="6px">
            {days.map(dayColumn)}
          </HorizontalScroll>
        </div>
      ) : (
        <div role="list" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, alignItems: 'start' }}>
          {days.map(dayColumn)}
        </div>
      )}
    </section>
  )
}
