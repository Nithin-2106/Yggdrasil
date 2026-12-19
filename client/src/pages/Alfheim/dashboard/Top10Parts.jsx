// Alfheim's pieces of the shared Top 10 board (see top10Adapter.js)
import { Link } from 'react-router-dom'
import { Placeholder } from '../../../components/dashboard/DashUI'
import { getCardCover } from '../../../utils/anilistAnimeSearch'
import { anilistPosterProps, storedAnilistPosterProps } from '../../../utils/display'
import { infoTo, linkReset } from '../infoLink'
import { ErrorNotice, InlineError, BusyNote } from '../feedback'

export function PosterLink({ entry, style, children, ...rest }) {
  return <Link to={infoTo(entry.anilistId)} style={{ ...linkReset, display: 'block', ...style }} {...rest}>{children}</Link>
}

export function Cover({ src, width }) {
  return <img {...storedAnilistPosterProps(src, `${width}px`)} alt="" loading="lazy" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
}

export function ResultCover({ item, isCompact }) {
  return getCardCover(item)
    ? <img {...anilistPosterProps(item.coverImage, isCompact ? '(max-width: 560px) 30vw, 120px' : '140px')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    : <Placeholder size={24} />
}

export function SearchBusy({ loading, sidePad }) {
  return <BusyNote active={loading} style={{ margin: `0 ${sidePad}px 14px` }} />
}

export function SearchError({ onRetry, sidePad }) {
  return <InlineError message="AniList could not be reached." onRetry={onRetry} style={{ margin: `0 ${sidePad}px 24px` }} />
}

export function LoadError({ onRetry, isCompact }) {
  return <ErrorNotice message="Could not load your Top 10." onRetry={onRetry} compact={isCompact} />
}
