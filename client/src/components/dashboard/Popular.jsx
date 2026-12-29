// Most popular: the ten titles with the biggest following, in two columns,
// each with a + that puts it in your list. The link opens the Archive's Most
// Popular tab, which holds the all-time ones.
import { memo, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useNear } from '../../hooks/useNear'
import { archiveHref, loadBatch } from '../archive/archiveModel'
import { Card } from '../info/Carving'
import { REALM_META, shortStatus } from '../featureTheme'
import PopSelect from '../PopSelect'
import { about } from './dashKit'
import { All, Cover, Fill, Score } from './DashParts'
import '../Features.css'

const TEN = 10
const TIMES = [{ key: 'year', label: 'Past year', since: 365 }, { key: 'all', label: 'All time' }]

/** The ten most popular of a type: { state, items, retry }. The last ones stay while others load. */
function usePopular(source, type, since, near) {
  const key = `${type}|${since || ''}`
  const [st, setSt] = useState({ key: null, items: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!near) return undefined
    const leaving = new AbortController()
    loadBatch(source, { tab: 'popular', type, genre: '', year: '', since }, { items: [], cursor: null }, leaving.signal, TEN).then(
      r => { if (!leaving.signal.aborted) setSt({ key, items: r.items.slice(0, TEN), failed: false }) },
      () => { if (!leaving.signal.aborted) setSt({ key, items: [], failed: true }) })
    return () => leaving.abort()
  }, [source, key, type, since, near, attempt])
  const here = st.key === key
  return {
    state: here && st.failed ? 'error' : here || st.items.length ? 'ready' : 'loading', turning: !here, items: st.items,
    retry: () => { setSt({ key: null, items: [], failed: false }); setAttempt(a => a + 1) },
  }
}

const Plus = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

/** Adds a title to your list; once it is there it says so. */
function Add({ m, entry, add, plan }) {
  const [now, setNow] = useState('') // '' | 'busy' | 'failed' | 'added'
  if (entry && now !== 'added' && now !== 'busy') return <span className="dv-add is-in" role="img" aria-label={`In your list: ${entry.status}`} title={shortStatus(entry.status)}><Tick /></span>
  // Pressed just now, the button stays: the keyboard's place is on it
  const still = !!entry || now === 'busy'
  const press = () => { if (still) return; setNow('busy'); add(m).then(() => setNow('added'), () => setNow('failed')) }
  return (
    <>
      {now === 'failed' && <span className="dv-oops" role="alert">Not added</span>}
      <button type="button" className={`dv-add${entry ? ' is-in' : ''}`} onClick={press} aria-disabled={still} aria-label={entry ? `In your list: ${entry.status}` : `Add ${m.title} to ${plan}`} title={entry ? shortStatus(entry.status) : `Add to ${plan}`}>{entry ? <Tick /> : <Plus />}</button>
      <span className="ml-sr" role="status">{entry ? `Added ${m.title}` : ''}</span>
    </>
  )
}

/** source: the realm's Archive source; add(title) puts one in your list, or null (signed out) */
export default memo(function Popular({ realm, source, look, words, find, poster, add }) {
  const [near, ref] = useNear('600px')
  const [time, setTime] = useState(TIMES[0]), [type, setType] = useState('all')
  const box = usePopular(source, type, time.since, near)
  const options = useMemo(() => source.typeGroups.flatMap(g => g.options), [source])
  const chosen = options.find(o => o.value === type), what = `the most popular ${words.all}`
  const { plan } = REALM_META[realm]
  return (
    <Card look={look} ref={ref} data-box="popular" title="Most popular" rune="ᚠ" end={<All to={archiveHref(realm, { tab: 'popular', type })} what={what} text={time.since ? 'All-time list' : undefined} />}>
      <div className="dv-by">
        <div role="group" aria-label="Popular when">
          {TIMES.map(t => <button key={t.key} type="button" aria-pressed={t === time} onClick={() => setTime(t)}>{t.label}</button>)}
        </div>
        <PopSelect label="Type" groups={source.typeGroups} value={type} onChange={setType} display={type === 'all' ? 'All types' : chosen.full || chosen.label} className={type === 'all' ? '' : 'is-set'} />
      </div>
      <Fill box={box} what={what} as="best" count={TEN} empty={!box.items.length && 'Nothing found for this choice.'}>{() => (
        <ol className="dv-best" aria-busy={box.turning} style={{ '--half': Math.ceil(box.items.length / 2) }}>
          {box.items.map((m, i) => (
            <li key={m.key}>
              <Link to={m.to}>
                <i>{i + 1}</i><Cover image={poster(m, '50px')} Emblem={look.Emblem} />
                <span>
                  <b>{m.title}</b>
                  <small><Score m={m} as="u" />{about(m)}</small>
                  {m.following > 0 && <small>{m.following.toLocaleString()} {words.follow}</small>}
                </span>
              </Link>
              {(add || find(m)) && <Add m={m} entry={find(m)} add={add} plan={plan} />}
            </li>
          ))}
        </ol>
      )}</Fill>
    </Card>
  )
})
