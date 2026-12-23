// TMDB's facts about the title, the user's own dates, a single season's
// breakdown and the keywords.
import { formatDate, formatAirDate } from './infoData'
import { SectionDivider } from './ui'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export default function OverviewSection({ data, isFilm, runtime, keywords, myEntry, isCompact, sectionStyle, subLabel }) {
  const { C, Filigree, rune } = useRealm()
  const { statLabel } = useRealm().styles
  const seasons      = (data.seasons || []).filter(s => s.season_number > 0)
  return (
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
                <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: `rgba(${C.rgb.panel},0.6)`, border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                  <div style={{ ...statLabel, display: 'flex', gap: 6 }}>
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
              <div style={{ ...statLabel, color: C.primary }}>{rune} My Entry</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                {myRows.map((row) => (
                  <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: `${C.primary}0c`, border: `1px solid ${C.primary}33`, minWidth: 0 }}>
                    <div style={{ ...statLabel, color: C.primary, display: 'flex', gap: 6 }}>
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
                <div key={season.id} style={{ position: 'relative', padding: '14px 16px', borderRadius: 12, background: `rgba(${C.rgb.panel},0.6)`, border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                  <Filigree color={C.gold} size={8} opacity={0.35} />
                  <div style={{ ...statLabel, letterSpacing: '0.18em' }}>Season {season.season_number}</div>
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
                <span key={k.id} style={{ fontSize: 11.5, color: C.textMuted, padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.08)', background: `rgba(${C.rgb.panel},0.6)`, overflowWrap: 'anywhere' }}>{k.name}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
