// The realm's pieces of the shared Top 10 board (see top10Adapter.js)
import { Placeholder } from '../../../components/dashboard/DashUI'
import { tmdbPosterProps } from '../../../utils/display'
import InfoLink from '../InfoLink'
import { InlineError } from './RailStates'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export function PosterLink({ entry, style, children, ...rest }) {
  return <InfoLink id={entry.tmdbId} kind={entry.tmdbKind} style={style} {...rest}>{children}</InfoLink>
}

export function Cover({ src, width }) {
  return <img {...tmdbPosterProps(src, `${width}px`)} alt="" loading="lazy" decoding="async" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
}

export function ResultCover({ item, isCompact }) {
  return item.poster_path
    ? <img {...tmdbPosterProps(item.poster_path, isCompact ? '100px' : '120px')} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', WebkitTouchCallout: 'none' }} />
    : <Placeholder size={24} />
}

export function SearchError({ onRetry, sidePad, isCompact }) {
  return (
    <div style={{ padding: `0 ${sidePad}px 20px` }}>
      <InlineError text="Search failed — couldn’t reach TMDB." onRetry={onRetry} isCompact={isCompact} />
    </div>
  )
}

export function LoadError({ region, onRetry, isCompact }) {
  return <InlineError text={`Couldn’t load your ${region} Top 10.`} onRetry={onRetry} isCompact={isCompact} />
}

// One Top 10 per tab (see top10Adapter.js): these switch between them
export function RegionTabs({ region, onChange, isCompact }) {
  const { C, top10, words } = useRealm()
  return (
    <div role="group" aria-label={words.top10Tabs} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {top10.regions.list.map(r => {
        const active = region === r
        const col    = top10.regionColor(r)
        return (
          <button
            key={r}
            onClick={() => onChange(r)}
            aria-pressed={active}
            style={{
              fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', fontWeight: 600,
              letterSpacing: 'min(0.16em, var(--ls-max))',
              color: active ? col : C.textMuted,
              background: active ? `${col}1a` : 'transparent',
              border: `1px solid ${active ? col + '66' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 999, padding: isCompact ? '0 10px' : '0 16px', minHeight: isCompact ? 44 : 34,
              boxShadow: active ? `0 0 14px ${col}26` : 'none',
              cursor: 'pointer', transition: 'color .2s, background .2s, border-color .2s, box-shadow .2s',
              whiteSpace: 'nowrap',
            }}
          >{r}</button>
        )
      })}
    </div>
  )
}
