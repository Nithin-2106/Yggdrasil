// Your Top 10s, one realm at a time, and your Legends. They are made and changed
// on each realm's dashboard and in Legends; here they hang on the wall.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { personHref } from '../../components/legends/personHref'
import { LISTS, listName } from '../../utils/legends'
import { radioKeys } from '../../utils/radioKeys'
import { LOOK } from './look'

const BOARDS = {
  anime: [['', '/api/animetop10/list']],
  manga: [['', '/api/mangatop10/list']],
  drama: ['Korean', 'Chinese', 'Japanese'].map(r => [r, `/api/top10/${r}`]),
  screen: ['Series', 'Movies'].map(r => [r, `/api/top10/${r}`]),
  legends: LISTS.map(k => [k, `/api/top10/${k}`, listName(k)]),
}
// Legends stand beside the realms here
const HOMES = { ...REALM_META, legends: { name: 'Legends', path: '/legends', rune: 'ᛗ', accent: '#e9a08f' } }

function Choice({ label, options, value, onChange }) {
  return (
    <div className="hs-choice" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([key, name, rune, color]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} tabIndex={value === key ? 0 : -1} style={color && { '--c': color }} onClick={() => onChange(key)}>
          {rune && <i aria-hidden="true">{rune}</i>}{name}
        </button>
      ))}
    </div>
  )
}

export default function Favourites() {
  const [realm, setRealm] = useState(REALM_KEYS[0])
  const [part, setPart] = useState({}) // realm → which of its boards
  const [lists, setLists] = useState({}) // address → entries, or null when it couldn't load
  const m = HOMES[realm], boards = BOARDS[realm], at = part[realm] || boards[0][0]
  const url = boards.find(([name]) => name === at)[1]
  const known = url in lists, entries = lists[url]

  useEffect(() => {
    if (known) return undefined
    let live = true
    axios.get(url)
      .then(r => (r.data?.entries || []).filter(e => e.title).sort((a, b) => a.position - b.position), () => null)
      .then(list => { if (live) setLists(l => ({ ...l, [url]: list })) })
    return () => { live = false }
  }, [url, known])
  const retry = () => setLists(l => Object.fromEntries(Object.entries(l).filter(([k]) => k !== url)))

  return (
    <Card look={LOOK} title="Your Top 10s" rune="ᛏ">
      <div className="hs-picks">
        <Choice label="Realm" options={Object.entries(HOMES).map(([k, h]) => [k, h.name, h.rune, h.accent])} value={realm} onChange={setRealm} />
        {boards.length > 1 && <Choice label="Top 10 of" options={boards.map(([name, , label]) => [name, label || name])} value={at} onChange={name => setPart(p => ({ ...p, [realm]: name }))} />}
      </div>
      {entries?.length ? (
        <ol className="hs-top" key={url} style={{ '--c': m.accent }}>
          {entries.map(e => {
            const href = realm === 'legends' ? personHref(at, e.tmdbId) : entryHref(realm, e), inner = <><span><Cover src={e.coverImage} realm={realm} /><b>{e.position}</b></span><p>{e.title}</p></>
            return <li key={e.position}>{href ? <Link to={href}>{inner}</Link> : inner}</li>
          })}
        </ol>
      ) : (
        <div className="hs-none" role="status">
          {!known ? <p>Taking them down from the wall…</p>
            : entries === null ? <><p>Couldn’t load this Top 10.</p><button type="button" className="ip-btn" onClick={retry}>Try again</button></>
            : <><p>No {at && `${boards.find(([name]) => name === at)[2] || at} `}Top 10 here yet.</p><Link className="ip-btn" to={realm === 'legends' ? `${m.path}?list=${at}` : m.path}>Make one in {m.name}</Link></>}
        </div>
      )}
    </Card>
  )
}
