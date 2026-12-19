// client/src/pages/Alfheim/info/OverviewSection.jsx
// AniList's facts about the title, the user's own entry details, tags (with
// spoilers hidden until asked) and where to watch
import { useState } from 'react'
import { getYear, formatSource } from '../../../utils/anilistAnimeSearch'
import { anilistLinks } from '../../../utils/whereToWatch'
import WhereToWatch from '../../../components/WhereToWatch'
import { C, FONT } from '../theme'
import { anilistDateToString, formatDate, sortTags } from './infoUtil'
import { tinyLabel } from './styles'
import { SectionDivider } from './ui'

export default function OverviewSection({ data, format, existing, isCompact, sectionStyle }) {
  const [showSpoilers, setShowSpoilers] = useState(false)
  const allTags = sortTags(data)
  const spoilerCount = allTags.filter(t => t.isMediaSpoiler).length
  const tags = allTags.filter((t) => showSpoilers || !t.isMediaSpoiler).slice(0, showSpoilers ? 30 : 20)

  const watchLinks = anilistLinks(data.externalLinks)
  const watchTitles = [data.title?.english, data.title?.romaji].filter(Boolean)

  return (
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
  )
}
