// client/src/pages/Valhalla/info/sections.jsx
// The Info page's sections below the hero.
import { useState } from 'react'
import { formatStatus } from '../../../utils/anilistSearch'
import { C, FONT } from '../theme'
import { anilistDateToString, formatDate } from './infoUtils'
import { tinyLabel } from './styleBits'
import { SectionDivider, Panel } from './infoUi'
import { CharacterCard, StaffCard, RelationCard, PlatformList } from './cards'

export function MyReview({ review, isCompact, sectionStyle }) {
  return (
    <section className="val-section" style={sectionStyle}>
      <SectionDivider title="My Review" rune="ᚾ" />
      <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
        <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
        <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
          {review}
        </p>
      </Panel>
    </section>
  )
}

export function Synopsis({ synopsis, isCompact, sectionStyle }) {
  const [synopsisOpen, setSynopsisOpen] = useState(false)
  const longSynopsis = synopsis.length > 700
  return (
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
  )
}

export function Overview({ data, existing, isCompact, sectionStyle }) {
  const [showSpoilers, setShowSpoilers] = useState(false)
  const allTags = [...(data.tags || [])].sort((a, b) => (b.rank || 0) - (a.rank || 0))
  const spoilerCount = allTags.filter(t => t.isMediaSpoiler).length
  const tags = allTags.filter((t) => showSpoilers || !t.isMediaSpoiler).slice(0, showSpoilers ? 30 : 20)

  return (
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
  )
}

export function StaffSection({ staffEdges, gridCols, sectionStyle }) {
  return (
    <section className="val-section" style={sectionStyle}>
      <SectionDivider title="Staff" rune="ᚾ" right={`${staffEdges.length} listed`} />
      <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
        {staffEdges.map((edge, i) => <StaffCard key={i} edge={edge} />)}
      </div>
    </section>
  )
}

export function CharactersSection({ charEdges, gridCols, sectionStyle }) {
  const [showAllChars, setShowAllChars] = useState(false)
  return (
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
  )
}

export function RelationsSection({ relationEdges, isCompact, sectionStyle }) {
  return (
    <section className="val-section" style={sectionStyle}>
      <SectionDivider title="Related Titles" rune="ᚦ" right={`${relationEdges.length} related`} />
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
        {relationEdges.map((edge, i) => <RelationCard key={i} edge={edge} />)}
      </div>
    </section>
  )
}
