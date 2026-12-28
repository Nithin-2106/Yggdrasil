// A real link to a title's Info page, so middle-click, Ctrl/Cmd-click and
// "Open in new tab" work.
// Without an id it is only a <div>.
// Never put a <button> inside this: render buttons as siblings.
// `kind` 'movie' links to a film's Info page.
import { Link } from 'react-router-dom'
import { infoPath } from './entryShared'

export default function InfoLink({ id, kind = 'tv', onClick, style, children, ...rest }) {
  const base = { color: 'inherit', textDecoration: 'none', ...style }
  if (id != null && id !== '') {
    return (
      <Link to={infoPath(id, kind)} onClick={onClick} style={{ display: 'block', ...base }} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <div style={base} {...rest}>
      {children}
    </div>
  )
}
