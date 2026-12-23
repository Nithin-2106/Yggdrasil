// Series ⇄ Films switch (Search). A two-button segmented control;
// the pressed one is the catalogue on show.
import { useRealm } from './realmContext'
import { FONT } from './fonts'

function SeriesIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M9 3l3 3 3-3" />
    </svg>
  )
}

function FilmIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 3v18M16 3v18M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4" />
    </svg>
  )
}

const OPTIONS = [
  { key: 'tv',    Icon: SeriesIcon },
  { key: 'movie', Icon: FilmIcon },
]

export default function KindToggle({ kind, onChange, isCompact, label }) {
  const { C, words } = useRealm()
  return (
    <div role="group" aria-label={label} style={{
      display: 'inline-flex', gap: 3, padding: 3, borderRadius: 999, flexShrink: 0,
      background: `linear-gradient(180deg, rgba(${C.rgb.raised},0.7), rgba(${C.rgb.panel},0.55))`,
      border: '1px solid rgba(255,255,255,0.07)',
    }}>
      {OPTIONS.map(({ key, Icon }) => {
        const on = kind === key
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(key)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              minHeight: isCompact ? 44 : 36, padding: '0 16px',
              borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
              color: on ? C.gold : C.textMuted,
              background: on ? `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), ${C.goldSoft}` : 'transparent',
              border: `1px solid ${on ? C.gold + '66' : 'transparent'}`,
              boxShadow: on ? `0 0 16px ${C.gold}22` : 'none',
              transition: 'color .2s, background .2s, border-color .2s',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <Icon />{key === 'movie' ? words.Films : 'Series'}
          </button>
        )
      })}
    </div>
  )
}
