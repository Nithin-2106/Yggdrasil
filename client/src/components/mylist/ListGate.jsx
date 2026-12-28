// My List before you sign in, the same in every realm: what the list does for
// you, shown with its own pieces, and the way in.
import { Link, useLocation } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { REALM_META, themeVars } from '../featureTheme'
import { knot } from '../info/infoFormat'
import SerpentScore from '../score/SerpentScore'
import { SMALL_GROOVE, smallSerpent } from '../score/serpent'
import { Heading, Roof } from './MyListControls'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import './MyList.css'
import './ListGate.css'

const WHAT = {
  anime: 'every anime you watch', manga: 'every manga you read',
  drama: 'every drama and film you watch', screen: 'every series and movie you watch',
}
const swum = smallSerpent(62)

export default function ListGate({ realm, look: { C, STATUS_COLOR, Emblem } }) {
  const meta = REALM_META[realm], { pathname, search } = useLocation()
  usePageTitle(`My List · ${meta.name}`)
  const unit = meta.unit.slice(0, -1), from = pathname + search
  const marks = [[meta.active, 'ᚹ'], ['Completed', 'ᚲ'], [meta.plan, 'ᛈ'], ['On Hold', 'ᛁ'], ['Dropped', 'ᛞ']]
  return (
    <div className="ml lg" style={{ ...themeVars(C), '--ml-knot': knot(C.gold) }}>
      <Heading count={null} />
      <Roof />
      <section className="ml-hall lg-hall" aria-labelledby="lg-title">
        <div className="lg-say">
          <Emblem size={46} color={C.gold} strokeWidth={1.3} />
          <h2 id="lg-title">Your list is kept here</h2>
          <p>Sign in to keep {WHAT[realm]} in one place, with your scores and how far you are.</p>
          <div className="lg-ways">
            <Link className="ml-btn is-main" to="/profile" state={{ from }}>Sign in</Link>
            <Link className="ml-btn" to="/profile" state={{ from, create: true }}>Create an account</Link>
          </div>
          <small>It’s free, and private unless you share your profile.</small>
        </div>
        <ul className="lg-what">
          <li>
            <svg className="ml-serpent" viewBox="14 10 372 28" aria-hidden="true"><path className="is-groove" d={SMALL_GROOVE} /><path className="is-skin" d={swum.skin} /><path className="is-head" d={swum.head} /></svg>
            <div><h3>Keep your place</h3><p>Press + after each {unit}, and the serpent swims on.</p></div>
          </li>
          <li>
            <span aria-hidden="true"><SerpentScore rating={9} /></span>
            <div><h3>Score what you finish</h3><p>From 1 to 10. The serpent closes its ring as the score grows.</p></div>
          </li>
          <li>
            <span className="lg-marks" aria-hidden="true">{marks.map(([key, rune]) => <i key={key} style={{ '--sc': STATUS_COLOR[key] || C.text }}>{rune}</i>)}</span>
            <div><h3>Know where things stand</h3><p>{meta.active}, completed, planned, on hold or dropped, each with its own rune.</p></div>
          </li>
        </ul>
      </section>
      <div className="ml-end" aria-hidden="true"><Emblem size={24} color={C.gold} strokeWidth={1.6} /></div>
    </div>
  )
}
