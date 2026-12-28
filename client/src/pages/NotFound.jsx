// An address that leads nowhere: a fork in the woods, in fog, and a signpost
// with a plank for every realm.
import { Link, useNavigate } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import SagaShell from '../components/SagaShell'
import Scene from '../components/saga/Scene'
import { REALM_KEYS, REALM_META } from '../components/featureTheme'
import './NotFound.css'

export default function NotFound() {
  usePageTitle('Page not found')
  const navigate = useNavigate()
  const came = window.history.state?.idx > 0 // there is a page of ours to go back to
  return (
    <SagaShell className="nf">
      <section className="sg-place nf-wood" aria-labelledby="nf-title">
        <Scene place="lost" />
        <h1 id="nf-title">No road leads here</h1>
        <p>This page doesn’t exist, or it has moved. The signpost knows the way.</p>
        <nav className="nf-post" aria-label="Ways out" data-ground>
          <ul>
            {REALM_KEYS.map(k => {
              const m = REALM_META[k]
              return <li key={k} style={{ '--c': m.accent }}><Link to={m.path}><i aria-hidden="true">{m.rune}</i><span><b>{m.name}</b><small>{m.sub}</small></span></Link></li>
            })}
          </ul>
        </nav>
        <div className="nf-ways">
          {came && <button type="button" className="sg-btn" onClick={() => navigate(-1)}>Go back</button>}
          <Link className="sg-btn" to="/">Go to Yggdrasil</Link>
        </div>
      </section>
    </SagaShell>
  )
}
