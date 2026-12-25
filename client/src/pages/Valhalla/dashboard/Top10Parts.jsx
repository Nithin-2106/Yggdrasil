// Valhalla's pieces of the shared Top 10 board (see top10Adapter.js)
import { Link } from 'react-router-dom'
import { storedAnilistPosterProps } from '../../../utils/display'
import { Placeholder } from '../../../components/dashboard/DashUI'
import { infoPath, cardCover, apiPosterProps } from '../links'
import { ErrorNotice, AniListBusyNote } from '../StatusNotes'

export function PosterLink({ entry, style, children, ...rest }) {
  return <Link to={infoPath(entry.anilistId)} className="val-card" style={{ display: 'block', color: 'inherit', textDecoration: 'none', ...style }} {...rest}>{children}</Link>
}

export function Cover({ src, width }) {
  return <img {...storedAnilistPosterProps(src, `${width}px`)} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
}

export function ResultCover({ item, isCompact }) {
  return cardCover(item)
    ? <img {...apiPosterProps(item, isCompact ? '30vw' : '120px')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    : <Placeholder size={24} />
}

export function SearchBusy({ loading, sidePad }) {
  return loading ? <div style={{ padding: `0 ${sidePad}px 12px` }}><AniListBusyNote /></div> : null
}

export function SearchError({ onRetry, sidePad }) {
  return (
    <div style={{ padding: `0 ${sidePad}px 20px` }}>
      <ErrorNotice compact message="The search couldn't reach AniList." onRetry={onRetry} />
    </div>
  )
}

export function LoadError({ onRetry, isCompact }) {
  return <ErrorNotice compact={isCompact} message="Couldn't load your Top 10." onRetry={onRetry} />
}
