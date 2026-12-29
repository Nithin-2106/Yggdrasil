// The Story map: every part of a story as an isle on a night sea, in order,
// with your longship lying where you are; a cover opens its page. The same in all four realms; a
// realm passes how to read its stories (`load`) and its list (`list`,
// storyList.js). Loaded only when a map is opened.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { REALM_META } from '../featureTheme'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import World from './World'
import Ship from './Ship'
import { Arch, Harbour, Rock } from './Isles'
import { chart } from './chart'
import { PALETTE, PHONE } from './scenery'
import { leftText, sharedLabel } from './storyModel'
import { headline, longWords, planAllWords, readVoyage, shortWords } from './voyage'
import '../sagaText.css'
import './StoryMap.css'

const NAV = 68        // the realm's bar covers this much of the sky
const MOST_SIDE = 12
const MOST_FIRES = 16

const useSize = () => {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const watch = useRef(null)
  const ref = useCallback(el => {
    watch.current?.disconnect()
    if (!el) return
    const read = () => setSize(s => {
      // In steps, so a line more of text doesn't redraw the whole sea
      const width = el.clientWidth, height = Math.ceil(el.offsetHeight / 60) * 60
      return s.width === width && s.height === height ? s : { width, height }
    })
    read()
    watch.current = new ResizeObserver(read)
    watch.current.observe(el)
  }, [])
  return [ref, size]
}

function Fires({ states }) {
  return (
    <div className="sm-fires" aria-hidden="true">
      {states.map((s, i) => (
        <svg key={i} className={`is-${s || 'none'}`} viewBox="-10 -22 20 30">
          <path className={`sm-flame${s === 'f' || s === 'w' ? ' sm-fire' : ''}`} d="M0 -19C7 -10 8 -5 4 0H-4C-8 -5 -5 -10 0 -19Z" />
          <path className="sm-cup" d="M-8 1H8L4 7H-4Z" />
        </svg>
      ))}
    </div>
  )
}

/** What the realm shows while a map loads, or when it can't. */
function Quiet({ realm, title, children, busy }) {
  return (
    <div className="sm-quiet" aria-busy={busy || undefined} style={{ '--edge': PALETTE[realm].edge }}>
      <h1>{title}</h1>
      {children}
    </div>
  )
}

export default function StoryMap({ realm, id, load, list, backTo }) {
  const [story, setStory] = useState(undefined) // undefined: loading; 'failed'; null: stands alone
  const [attempt, setAttempt] = useState(0)
  const word = REALM_META[realm].name
  const waiting = useAniListBusy()

  useEffect(() => {
    let live = true
    load().then(s => { if (live) setStory(s) }).catch(() => { if (live) setStory('failed') })
    return () => { live = false }
    // `load` reads the same id for as long as this page is mounted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realm, id, attempt])

  usePageTitle(`${story?.name ? `${story.name}, the story map` : 'Story map'} · ${word}`)

  if (story === undefined) return <Quiet realm={realm} title="Charting the story…" busy><p role="status">{waiting ? 'AniList is busy. This can take up to a minute.' : 'Finding every part of it.'}</p></Quiet>
  if (story === 'failed') return (
    <Quiet realm={realm} title="The chart couldn’t be drawn">
      <p>The site it comes from didn’t answer. Try again in a moment.</p>
      <button type="button" className="sm-btn" onClick={() => { setStory(undefined); setAttempt(a => a + 1) }}>Try again</button>
      <Link className="sm-btn is-quiet" to={backTo}>Back to its page</Link>
    </Quiet>
  )
  if (!story) return (
    <Quiet realm={realm} title="This one stands alone">
      <p>It has no other parts to sail to.</p>
      <Link className="sm-btn" to={backTo}>Back to its page</Link>
    </Quiet>
  )
  return <Voyage realm={realm} story={story} list={list} />
}

function Voyage({ realm, story, list }) {
  const location = useLocation()
  const calm = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [sceneRef, scene] = useSize()
  const [seaRef, sea] = useSize()
  const [allSide, setAllSide] = useState(false)
  const [adding, setAdding] = useState('')     // 'busy', or what came of it

  const voyage = readVoyage(story, list)
  const { signedIn, ready } = list
  const counts = [1, ...story.parts.map(v => v.length)].join()
  const map = useMemo(() => (sea.width ? chart(sea.width, counts.split(',').map(Number)) : null), [sea.width, counts])

  const phone = scene.width < PHONE
  const horizon = NAV + (phone ? 352 : 308)

  const planAll = async () => {
    const wanted = story.seasons ? [story.parts[0][0]] : voyage.missing.map(i => story.parts[i][0])
    let added = 0
    setAdding('busy')
    try {
      for (const p of wanted) if (await list.create(p, {})) added++
      setAdding(story.seasons ? 'Added to your plan.' : `${added} ${added === 1 ? 'part' : 'parts'} added to your plan.`)
    } catch { setAdding(added ? `Added ${added} of ${wanted.length}. The rest couldn’t be saved.` : 'That couldn’t be saved. Check your connection and try again.') }
  }

  const hereAt = voyage.here + 1 // isle 0 is where you set out
  const place = voyage.places[voyage.here].find(p => p.s === 'w')
  const seen = place ? (place.n ? Math.min(1, place.at / place.n) : place.at ? .5 : 0) : 0
  const says = p => longWords(voyage, p, signedIn)
  const planWords = signedIn && ready ? planAllWords(story, voyage) : ''

  // The best known side stories first, still in their own order
  const best = allSide || story.side.length <= MOST_SIDE ? null : new Set([...story.side].sort((a, b) => b.popularity - a.popularity).slice(0, MOST_SIDE).map(p => p.key))
  const side = best ? story.side.filter(p => best.has(p.key)) : story.side
  const Q = PALETTE[realm]

  return (
    <div className="sm-scene" ref={sceneRef} style={{ '--deep': Q.sea[3], '--dark': Q.stone[2], '--stone': Q.stone[0], '--edge': Q.edge, '--sky': Q.sky[0], '--hz': `${horizon}px` }}>
      {scene.width > 0 && scene.height > 0 && <World realm={realm} width={scene.width} height={scene.height} horizon={horizon} top={NAV} calm={calm} />}

      <header className="sm-head">
        <h1>{story.name}</h1>
        {story.parts.length <= MOST_FIRES && <Fires states={voyage.states} />}
        <p role="status">{headline(story, voyage, signedIn && ready)}<br />{leftText(voyage.left)}</p>
        {planWords && <button type="button" className="sm-link" disabled={adding === 'busy'} onClick={planAll}>{planWords}</button>}
        {adding && adding !== 'busy' && <p role="status">{adding}</p>}
        {list.failed && <p role="alert">Couldn’t load your list. <button type="button" className="sm-link" onClick={list.retry}>Try again</button></p>}
        {!signedIn && ready && <Link className="sm-link" to="/profile" state={{ from: location.pathname + location.search }}>Sign in to mark your place</Link>}
      </header>

      <div className="sm-sea" ref={seaRef}>
        {map && (
          <div className="sm-stops" style={{ height: map.height }}>
            <Ship realm={realm} map={map} width={sea.width} at={hereAt} seen={seen} done={voyage.states[voyage.here] === 'f'} ready={ready} calm={calm} />
            <ol>
              {map.isles.map((isle, i) => {
                const versions = i ? story.parts[i - 1] : null, state = i ? voyage.states[i - 1] : ''
                const passed = i > 0 && voyage.passed.includes(i - 1), now = i === hereAt && state !== 'f'
                return (
                  <li key={i} className={`sm-stop is-${state || 'none'}${passed ? ' is-passed' : ''}${now ? ' is-here' : ''}`} style={{ left: isle.x, top: isle.y, width: isle.room, '--p': `${isle.cover}px` }}>
                    <div className="sm-isle" style={{ height: isle.height }}>
                      <div>
                        <div className="sm-arches">
                          {i ? versions.map((p, k) => <Arch key={p.key} part={p} state={voyage.places[i - 1][k].s} says={says(p)} />)
                            : story.origin ? <Arch part={story.origin} state="" says={story.origin.kind} /> : <Harbour realm={realm} />}
                        </div>
                        <Rock seed={i + 3} width={isle.width} pad={isle.pad} kind={i ? (i + 1) % 3 : 3} lit={state === 'f'} flag={state === 'p'} />
                      </div>
                      {i > 0 && !versions[0].out && <span className="sm-mist" />}
                      {i > 0 && <span className="sm-num" aria-hidden="true">{i}</span>}
                    </div>
                    <div className="sm-label">
                      <b title={i ? versions[0].title : undefined}>{i ? sharedLabel(versions) : story.origin?.label || 'The harbour'}</b>
                      <span>{i ? (signedIn && ready ? shortWords(voyage, versions, i - 1) : versions.length > 1 ? 'Either one will do' : versions[0].out ? '' : 'Not out yet') : story.origin ? 'Where it began' : 'Where you set out'}</span>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {story.side.length > 0 && (
          <section className="sm-side">
            <h2>Smaller isles</h2>
            <p>Side stories, recaps and other tellings. Nice to visit, but not needed.</p>
            <ol>
              {side.map((p, i) => {
                const state = voyage.mine.get(p.key).place.s
                return (
                  <li key={p.key}>
                    <div><Arch part={p} state={state} says={says(p)} /><Rock seed={i + 40} width={78} pad={26} kind={4} lit={state === 'f'} flag={state === 'p'} /></div>
                    <b title={p.title}>{p.label}</b><span>{p.kind}</span>
                  </li>
                )
              })}
            </ol>
            {best && <button type="button" className="sm-link" onClick={() => setAllSide(true)}>Show all {story.side.length}</button>}
          </section>
        )}
      </div>
    </div>
  )
}
