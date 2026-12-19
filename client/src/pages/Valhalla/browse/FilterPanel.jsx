// client/src/pages/Valhalla/browse/FilterPanel.jsx
import { useId } from 'react'
import { C, FONT } from '../theme'
import { GENRES, YEARS } from './browseQuery'
import { tinyLabel, selectStyle } from './styleBits'

// Genres and years: AniList filters these itself, so every page is full
export default function FilterPanel({ id, filters, onToggleGenre, onYear, onClear, hasFilters, isCompact }) {
  const genreLabel = useId()
  const fromId = useId()
  const toId = useId()
  return (
    <div id={id} role="group" aria-label="Genre and year filters" style={{
      position: 'relative', borderRadius: 16, padding: isCompact ? '16px 14px' : '18px 20px', marginBottom: isCompact ? 18 : 22,
      background: 'linear-gradient(180deg, rgba(38,26,19,0.66), rgba(26,18,14,0.5))',
      border: '1px solid rgba(255,255,255,0.07)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
    }}>
      <div id={genreLabel} style={{ ...tinyLabel, marginBottom: 10 }}>Genres</div>
      <div role="group" aria-labelledby={genreLabel} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        {GENRES.map(g => {
          const on = filters.genres.includes(g)
          return (
            <button
              key={g}
              type="button"
              aria-pressed={on}
              onClick={() => onToggleGenre(g)}
              className="val-br-genre"
              style={{
                minHeight: isCompact ? 44 : 34, padding: '0 13px', borderRadius: 999, cursor: 'pointer',
                fontFamily: FONT.story, fontSize: isCompact ? 15 : 14.5, fontWeight: 600, whiteSpace: 'nowrap',
                color: on ? C.bg : C.textMuted,
                background: on ? C.gold : 'rgba(255,255,255,0.03)',
                border: `1px solid ${on ? C.gold : 'rgba(255,255,255,0.1)'}`,
                boxShadow: on ? `0 0 14px ${C.gold}44` : 'none',
              }}
            >{g}</button>
          )
        })}
      </div>

      <div style={{ ...tinyLabel, marginBottom: 10 }} aria-hidden="true">First published</div>
      <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr 1fr' : 'repeat(2, minmax(0, 160px)) 1fr', gap: 10, alignItems: 'end' }}>
        <label htmlFor={fromId} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>From</span>
          <select id={fromId} value={filters.from ?? ''} onChange={e => onYear('from', e.target.value)} style={selectStyle}>
            <option value="">Any year</option>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label htmlFor={toId} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>To</span>
          <select id={toId} value={filters.to ?? ''} onChange={e => onYear('to', e.target.value)} style={selectStyle}>
            <option value="">Any year</option>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        {hasFilters && (
          <button type="button" onClick={onClear} style={{
            gridColumn: isCompact ? '1 / -1' : 'auto', justifySelf: isCompact ? 'stretch' : 'end',
            minHeight: 44, padding: '0 18px', borderRadius: 999, cursor: 'pointer',
            fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase',
            color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
          }}>Clear filters</button>
        )}
      </div>
    </div>
  )
}
