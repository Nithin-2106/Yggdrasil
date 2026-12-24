// What to watch or read next: three large picks, then the rest, then the
// same stories told in another realm. Hiding a pick brings up the next one.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { recommendAniList, recommendTmdb } from '../../utils/recommend'
import { TMDB_REALMS, isTmdbRealm } from '../../utils/tmdbRules'
import { addToPlan } from '../../utils/quickAdd'
import { tmdbPosterProps } from '../../utils/display'
import { REALM_KEYS, REALM_META, filmWord, infoHref } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'

const HIDDEN_KEY = 'ygg:fy-hidden:'

const readHidden = uid => {
  try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY + uid) || '[]')) } catch { return new Set() }
}
const writeHidden = (uid, set) => {
  try { localStorage.setItem(HIDDEN_KEY + uid, JSON.stringify([...set].slice(-500))) } catch { /* storage full */ }
}

const facts = parts => parts.filter(Boolean).join(' · ')
function fromAniList(realm, c) {
  const { item } = c
  const length = realm === 'manga' ? item.chapters && `${item.chapters}\u00a0chapters` : item.episodes > 1 && `${item.episodes}\u00a0episodes`
  return {
    key: `${realm}:${item.id}`, realm, item, title: item.title, cover: item.cover || item.thumb, href: infoHref(realm, item.id),
    facts: facts([item.year, length, item.score && `★\u00a0${item.score.toFixed(1)}`]), from: c.seedTitle, others: (c.seeds || 1) - 1,
    reason: c.reason, seedCover: c.seedCover, seedRealm: c.seedRealm,
  }
}
function fromTmdb(c) {
  const { item, realm } = c
  const poster = tmdbPosterProps(item.poster_path, '300px')
  return {
    key: `${realm}:${c.key}`, realm, item, kind: item.kind, title: item.name || item.title || item.original_name || 'Untitled',
    cover: poster.src, srcSet: poster.srcSet, href: infoHref(realm, item.id, item.kind),
    facts: facts([String(item.first_air_date || item.release_date || '').slice(0, 4), item.kind === 'movie' ? filmWord(realm) : 'Series', item.vote_average && `★\u00a0${item.vote_average.toFixed(1)}`]),
    from: c.seedTitle, others: c.seeds - 1,
  }
}

const fromRealm = tv => tv && { cards: tv.items.map(fromTmdb), seeds: tv.seeds, failed: tv.failed }

const NONE = { anime: [], manga: [], cross: [], seeds: { anime: 0, manga: 0 }, failed: true }

/** Picks for `lists`, per realm. `picks` is null while they load. */
function usePicks(lists, uid) {
  const [found, setFound] = useState({ lists: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    const hidden = readHidden(uid)
    const set = patch => { if (live) setFound(f => ({ ...(f.lists === lists && f.attempt === attempt ? f : {}), lists, attempt, ...patch })) }
    recommendAniList(lists, hidden).catch(() => NONE).then(al => set({ al }))
    for (const r of TMDB_REALMS) {
      recommendTmdb(r, lists[r], hidden).catch(() => ({ items: [], seeds: 0, failed: true })).then(tv => set({ [r]: tv }))
    }
    return () => { live = false }
  }, [lists, uid, attempt])
  const { al, drama, screen } = found.lists === lists && found.attempt === attempt ? found : {}
  return useMemo(() => ({
    retry: () => setAttempt(n => n + 1),
    anime: al && { cards: al.anime.map(c => fromAniList('anime', c)), seeds: al.seeds.anime, failed: al.failed && !al.anime.length },
    manga: al && { cards: al.manga.map(c => fromAniList('manga', c)), seeds: al.seeds.manga, failed: al.failed && !al.manga.length },
    drama: fromRealm(drama),
    screen: fromRealm(screen),
    cross: al ? al.cross.map(c => fromAniList(c.realm, c)) : [],
  }), [al, drama, screen])
}

export default function Picks({ lists, uid, realm, compact }) {
  const page = compact ? 6 : 12
  const picks = usePicks(lists, uid)
  const [hidden, setHidden] = useState(() => readHidden(uid))
  const [lastHidden, setLastHidden] = useState(null)
  const [added, setAdded] = useState({}) // key -> 'busy' | 'ok' | what went wrong
  const [shown, setShown] = useState({}) // how many small picks, per realm
  const count = shown[realm] || page

  const keep = change => {
    const next = new Set(hidden)
    change(next)
    setHidden(next)
    writeHidden(uid, next)
  }
  const hide = c => { keep(s => s.add(c.key)); setLastHidden(c) }
  const unhide = () => { keep(s => s.delete(lastHidden.key)); setLastHidden(null) }
  const add = async c => {
    setAdded(a => ({ ...a, [c.key]: 'busy' }))
    try {
      await addToPlan(c.realm, c.item, { kind: c.kind })
      setAdded(a => ({ ...a, [c.key]: 'ok' }))
    } catch (err) {
      setAdded(a => ({ ...a, [c.key]: err.message || 'Couldn’t add it' }))
    }
  }

  const here = realm === 'all' ? REALM_KEYS : [realm]
  const waiting = here.some(r => !picks[r])
  const failed = here.filter(r => picks[r]?.failed)
  const open = r => (picks[r]?.cards || []).filter(c => !hidden.has(c.key))
  // Each realm's best, then each one's second, and so on. The first three are
  // the large ones; while a realm is loading, the others don't take its place.
  const lined = Array.from({ length: 12 }, (_, i) => here.map(r => open(r)[i])).flat().filter(Boolean)
  const large = waiting ? lined.filter(c => c === open(c.realm)[0]).length : 3
  const first = lined.slice(0, large)
  const rest = waiting ? [] : lined.slice(large)
  // At most two from the same story: long franchises have a dozen
  const told = {}
  const cross = picks.cross
    .filter(c => !hidden.has(c.key) && (realm === 'all' || c.realm === realm || c.seedRealm === realm))
    .filter(c => { told[c.from] = (told[c.from] || 0) + 1; return told[c.from] <= 2 })
  const act = { added, onAdd: add, onHide: hide }

  return (
    <section className="or-next" aria-labelledby="or-next">
      <header className="or-head">
        <h2 id="or-next">What comes next</h2>
        <p>Drawn from the titles you score highest.</p>
      </header>
      <p className="or-undo" role="status">
        {lastHidden && <>{lastHidden.title} won’t be suggested again. <button type="button" onClick={unhide}>Undo</button></>}
      </p>

      {!waiting && failed.length > 0 && (
        <div className="sg-alert" role="alert">
          <span>Couldn’t reach {[...new Set(failed.map(r => (isTmdbRealm(r) ? 'TMDB' : 'AniList')))].join(' or ')} for {failed.map(r => REALM_META[r].name).join(' and ')} picks.</span>
          <button type="button" className="sg-btn" onClick={picks.retry}>Try again</button>
        </div>
      )}

      {waiting && !first.length ? (
        <div className="or-fates" aria-busy="true" aria-label="Reading your ratings">{[0, 1, 2].map(i => <span key={i} className="sg-skel or-fate-wait" />)}</div>
      ) : first.length ? (
        <ul className="or-fates">{first.map(c => <Fate key={c.key} c={c} {...act} />)}</ul>
      ) : !failed.length && (
        <p className="sg-note">{here.some(r => picks[r]?.seeds) ? 'Nothing new right now. Rate a few more titles and look again.' : 'Finish or rate a few titles and your picks appear here.'}</p>
      )}

      {rest.length > 0 && (
        <>
          <ul className="sg-board or-grid">{rest.slice(0, count).map(c => <Small key={c.key} c={c} showRealm={realm === 'all'} {...act} />)}</ul>
          {rest.length > count && <p className="or-more"><button type="button" className="sg-btn" onClick={() => setShown(s => ({ ...s, [realm]: count + page }))}>Show more picks</button></p>}
        </>
      )}

      {cross.length > 0 && (
        <div className="sg-board or-cross">
          <h3>Same story, another realm</h3>
          <ul>
            {cross.slice(0, 6).map(c => (
              <li key={c.key} style={{ '--c': REALM_META[c.realm].accent }}>
                <Cover src={c.seedCover} realm={c.seedRealm} />
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
                <Link to={c.href} aria-label={`${c.title}, open in ${REALM_META[c.realm].name}`}><Cover src={c.cover} realm={c.realm} /></Link>
                <div>
                  <Link to={c.href} className="or-name">{c.title}</Link>
                  <p>{c.reason} {c.from}</p>
                  <Acts c={c} {...act} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

const because = c => <>Because you loved <em>{c.from}</em>{c.others > 0 && ` and ${c.others} more`}</>

function Fate({ c, ...act }) {
  return (
    <li className="sg-board or-fate" style={{ '--c': REALM_META[c.realm].accent }}>
      <Link to={c.href} aria-label={`${c.title}, open in ${REALM_META[c.realm].name}`}><Cover src={c.cover} srcSet={c.srcSet} realm={c.realm} /></Link>
      <div>
        <p className="or-realm">{REALM_META[c.realm].sub} · {REALM_META[c.realm].name}</p>
        <h3><Link to={c.href}>{c.title}</Link></h3>
        <p>{c.facts}</p>
        <p className="or-why">{because(c)}</p>
        <Acts c={c} {...act} />
      </div>
    </li>
  )
}

function Small({ c, showRealm, ...act }) {
  return (
    <li className="or-pick" style={{ '--c': REALM_META[c.realm].accent }}>
      <Link to={c.href} aria-label={`${c.title}, open in ${REALM_META[c.realm].name}`}><Cover src={c.cover} srcSet={c.srcSet} realm={c.realm} /></Link>
      <Link to={c.href} className="or-name" tabIndex={-1}>{c.title}</Link>
      <p>{showRealm && <b>{REALM_META[c.realm].sub}</b>} {c.facts}</p>
      <p className="or-why">{because(c)}</p>
      <Acts c={c} {...act} />
    </li>
  )
}

function Acts({ c, added, onAdd, onHide }) {
  const state = added[c.key]
  const plan = REALM_META[c.realm].plan
  const problem = state && state !== 'busy' && state !== 'ok' ? state : ''
  return (
    <div className="or-acts">
      {state === 'ok' ? <span className="or-added" role="status">In {plan}</span> : (
        <button type="button" className="or-add" disabled={state === 'busy'} onClick={() => onAdd(c)} aria-label={`Add ${c.title} to ${plan}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>{state === 'busy' ? 'Adding…' : problem ? 'Try again' : 'Plan'}
        </button>
      )}
      {state !== 'ok' && (
        <button type="button" className="or-hide" onClick={() => onHide(c)} aria-label={`Don’t suggest ${c.title} again`} title="Don’t suggest again">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      )}
      {problem && <span className="or-problem" role="alert">{problem}</span>}
    </div>
  )
}
