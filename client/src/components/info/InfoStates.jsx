// A title's, a person's or a character's page while it loads, and when there
// is nothing to show. what: 'title' | 'person' | 'character'
import { Link } from 'react-router-dom'
import { themeVars } from '../featureTheme'
import { Doorway } from './Carving'
import { knot } from './infoFormat'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import './InfoView.css'

const Wait = ({ h, w }) => <span className="ip-wait" style={{ height: h, width: w }} />

export function InfoSkeleton({ look, note, what = 'title' }) {
  return (
    <div className="yf ip" style={{ ...themeVars(look.C), '--ip-knot': knot(look.C.gold) }} aria-busy="true">
      {note}
      <span className="ip-sr" role="status">Loading this {what}</span>
      <div className="ip-page" aria-hidden="true">
        <div className="ip-col">
          <div className="ip-top">
            <Doorway look={look} />
            <div className="ip-waits ip-narrow"><Wait h={26} /><Wait h={18} w="60%" /><Wait h={18} w="80%" /></div>
          </div>
          <Wait h={50} />
          <Wait h={60} />
        </div>
        <div className="ip-col">
          <div className="ip-waits ip-broad"><Wait h={38} w="60%" /><Wait h={20} w="34%" /><Wait h={20} w="48%" /></div>
          <Wait h={78} /><Wait h={52} /><Wait h={220} /><Wait h={260} />
        </div>
      </div>
    </div>
  )
}

// valid: the link holds a real id, so asking again may help
export function InfoLost({ look: { C, Emblem }, path, valid, entry, onRetry, onEdit, what = 'title', children }) {
  return (
    <div className="yf ip" style={themeVars(C)}>
      <div className="ip-lost">
        <Emblem size={48} color={C.gold} strokeWidth={1} />
        <h1>{valid ? `This ${what} couldn’t be loaded` : 'This link leads nowhere'}</h1>
        <p>{valid ? 'The site it comes from didn’t answer. Try again in a moment.' : `There is no ${what} at this address.`}</p>
        {entry && <p>It is still in your list as <b>{entry.title}</b>.</p>}
        <div>
          {valid && <button type="button" className="ip-btn is-main" onClick={onRetry}>Try again</button>}
          {entry && <button type="button" className="ip-btn" onClick={onEdit}>Edit my entry</button>}
          <Link className="ip-btn" to={`${path}?page=Search`}>Search for a {what}</Link>
        </div>
      </div>
      {children}
    </div>
  )
}
