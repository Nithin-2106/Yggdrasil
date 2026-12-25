// A real link to a title's Info page, so middle-click, Ctrl/Cmd-click and
// "Open in new tab" work.
// Without an id it falls back to a keyboard-accessible clickable <div>
// (entries with no TMDB link open the editor instead).
// Never put a <button> inside this: render buttons as siblings.
// `kind` 'movie' links to a film's Info page.
import { Link } from 'react-router-dom'
import { clickable } from '../../components/dashboard/dashKit'
import { infoPath } from './entryShared'

export default function InfoLink({ id, kind = 'tv', onActivate, onClick, style, children, ...rest }) {
  const base = { color: 'inherit', textDecoration: 'none', ...style }
  if (id != null && id !== '') {
    return (
      <Link to={infoPath(id, kind)} onClick={onClick} style={{ display: 'block', ...base }} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <div {...clickable(onActivate, !!onActivate)} style={base} {...rest}>
      {children}
    </div>
  )
}
