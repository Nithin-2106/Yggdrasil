// The doors to the four realms, with a few numbers beside each: on your own
// profile and on the page others see.
import { Link } from 'react-router-dom'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { Card } from '../../components/info/Carving'
import Door from '../../components/saga/Door'
import { LOOK } from './look'

/** `about(realm)`: { say: words for its link, facts: [[word, number]], note } */
export default function Realms({ title, about }) {
  return (
    <Card look={LOOK} title={title} rune="ᛖ">
      <ul className="hs-realms">
        {REALM_KEYS.map(k => {
          const m = REALM_META[k], { say, facts, note } = about(k)
          return (
            <li key={k} style={{ '--c': m.accent }}>
              <Link to={m.path} aria-label={`Enter ${m.name}, ${m.sub.toLowerCase()}${say ? `, ${say}` : ''}`}>
                <Door id={m.path.slice(1)} />
                <span aria-hidden="true">
                  <b>{m.name}</b><small>{m.sub}</small>
                  {facts && <span className="hs-facts">{facts.map(([word, n]) => <span key={word}>{word}<em>{n.toLocaleString()}</em></span>)}</span>}
                  {note && <small>{note}</small>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
