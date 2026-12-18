// A real link to a drama's Info page, so middle-click, Ctrl/Cmd-click and
// "Open in new tab" work. It carries the Midgard navigation flag (see
// MID_NAV) so the Info page's Back knows it came from inside the realm.
// Without an id it falls back to a keyboard-accessible clickable <div>
// (entries with no TMDB link open the editor instead).
// Never put a <button> inside this: render buttons as siblings.
// `kind` 'movie' links to a film's Info page.
import { Link } from 'react-router-dom'
import { clickable } from './a11y'
import { MID_NAV, infoPath } from './entryShared'

export default function InfoLink({ id, kind = 'tv', onActivate, onClick, style, children, ...rest }) {
  const base = { color: 'inherit', textDecoration: 'none', ...style }
  if (id != null && id !== '') {
    return (
      <Link to={infoPath(id, kind)} state={MID_NAV} onClick={onClick} style={{ display: 'block', ...base }} {...rest}>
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
