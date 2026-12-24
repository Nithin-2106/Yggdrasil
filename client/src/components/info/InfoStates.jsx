// The Info page while it loads, and when its title can't be found
import { Link } from 'react-router-dom'
import { themeVars } from '../featureTheme'
import '../carved.css'
import './Info.css'

export function InfoSkeleton({ C, note }) {
  return (
    <div className="yf nf nf-skel" style={themeVars(C)} aria-busy="true">
      {note}
      <span className="nf-sr" role="status">Loading this title</span>
      <div className="nf-hero" aria-hidden="true">
        <div className="nf-poster" />
        <div className="nf-main"><i style={{ width: '22%', height: 26 }} /><i style={{ width: '68%', height: 46 }} /><i style={{ width: '38%', height: 20 }} /><i style={{ width: '56%', height: 62 }} /><i style={{ width: '46%', height: 30 }} /><i style={{ width: '60%', height: 48 }} /></div>
      </div>
    </div>
  )
}

// valid: the link holds a real id, so asking again may help
export function InfoLost({ C, Emblem, path, valid, entry, onRetry, onEdit, children }) {
  return (
    <div className="yf nf nf-lost" style={themeVars(C)}>
      <Emblem size={48} color={C.gold} strokeWidth={1} />
      <h2 className="cv-head">{valid ? 'This title couldn’t be loaded' : 'This link leads nowhere'}</h2>
      <p>{valid ? 'The site it comes from didn’t answer. Try again in a moment.' : 'There is no title at this address.'}</p>
      {entry && <p>It is still in your list as <b>{entry.title}</b>.</p>}
      <div className="nf-acts">
        {valid && <button type="button" className="cv-btn is-main" onClick={onRetry}>Try again</button>}
        {entry && <button type="button" className="cv-btn" onClick={onEdit}>Edit my entry</button>}
        <Link className="cv-btn" to={`${path}?page=Search`}>Search for a title</Link>
      </div>
      {children}
    </div>
  )
}
