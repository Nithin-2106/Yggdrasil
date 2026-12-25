// The Story map: every part of a story as an isle on a night sea, in order,
// with your longship lying where you are. The same in all four realms; a
// realm passes how to read its stories (`load`) and its list (`list`,
// storyList.js). Loaded only when a map is opened.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { REALM_META } from '../featureTheme'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import World from './World'
import Ship from './Ship'
import { Arch, Harbour, Rock } from './Isles'
import { chart } from './chart'
import { createSaveLine } from './saveLine'
import { PALETTE, PHONE } from './scenery'
import { leftText, sharedLabel, undoPatch } from './storyModel'
import { actionFor, chosenOf, headline, longWords, planAllWords, readVoyage, shortWords } from './voyage'
import '@fontsource/metamorphous/400.css'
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
  const stops = useRef(null)
  const [picked, setPicked] = useState(null)    // a part's key; null: wherever you are
  const [allSide, setAllSide] = useState(false)
  const [note, setNote] = useState(null)        // { text, undo }
  const [line] = useState(createSaveLine)
  const follow = useRef(false)

  const voyage = readVoyage(story, list)
  const { signedIn, ready } = list
  const here = chosenOf(story.parts[voyage.here], voyage.places[voyage.here])
  const everyPart = [...(story.origin ? [story.origin] : []), ...story.parts.flat(), ...story.side]
  const part = everyPart.find(p => p.key === picked) || here

  const counts = [1, ...story.parts.map(v => v.length)].join()
  const map = useMemo(() => (sea.width ? chart(sea.width, counts.split(',').map(Number)) : null), [sea.width, counts])

  const phone = scene.width < PHONE
  const horizon = NAV + (phone ? 352 : 308)

  // A finished part: go on with the ship, if the next isle is out of sight
  const hereAt = voyage.here + 1
  useEffect(() => {
    if (!follow.current || !map) return undefined
    follow.current = false
    const timer = setTimeout(() => {
      const y = stops.current.getBoundingClientRect().top + map.isles[hereAt].water
      if (y < 200 || y > window.innerHeight - 260) window.scrollBy({ top: y - window.innerHeight * .5, behavior: calm ? 'auto' : 'smooth' })
    }, 1200)
    return () => clearTimeout(timer)
  }, [hereAt, map, calm])

  const add = (name, work) => { setNote(null); line.add(name, work, setNote) }
  const edit = (entry, patch, done) => { setNote(null); line.edit(list, entry, patch, done, setNote) }
  const undoAdded = (added, text) => ({ text, undo: () => add('undo', async () => { for (const e of added) await list.drop(e) }) })

  const act = action => {
    const entry = voyage.entryOf(part)
    if (action.finishes) { follow.current = true; setPicked(null) } else setPicked(part.key)
    if (action.create) return add(part.key, async () => {
      const added = await list.create(part, action.patch)
      return added && undoAdded([added], action.patch.status ? 'Added to your list.' : 'Added to your plan.')
    })
    return edit(entry, action.patch, { text: 'Saved.', undo: () => { setPicked(part.key); edit({ ...entry, ...action.patch }, undoPatch(entry, action.patch)) } })
  }
  const planAll = () => add('plan', async () => {
    const wanted = story.seasons ? [story.parts[0][0]] : voyage.missing.map(i => story.parts[i][0]), added = []
    try { for (const p of wanted) { const e = await list.create(p, {}); if (e) added.push(e) } }
    catch (err) { if (!added.length) throw err; return { ...undoAdded(added, `Added ${added.length} of ${wanted.length}. The rest couldn’t be saved.`), bad: true } }
    return undoAdded(added, story.seasons ? 'Added to your plan.' : `${added.length} ${added.length === 1 ? 'part' : 'parts'} added to your plan.`)
  })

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
        {planWords && <button type="button" className="sm-link" onClick={planAll}>{planWords}</button>}
        {!signedIn && ready && <Link className="sm-link" to="/profile" state={{ from: location.pathname + location.search }}>Sign in to mark your place</Link>}
      </header>

      <div className="sm-sea" ref={seaRef}>
        {map && (
          <div className="sm-stops" ref={stops} style={{ height: map.height }}>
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
                          {i ? versions.map((p, k) => <Arch key={p.key} part={p} state={voyage.places[i - 1][k].s} says={says(p)} chosen={part.key === p.key} onChoose={setPicked} />)
                            : story.origin ? <Arch part={story.origin} state="" says={story.origin.kind} chosen={part.key === story.origin.key} onChoose={setPicked} /> : <Harbour realm={realm} />}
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
                    <div><Arch part={p} state={state} says={says(p)} chosen={part.key === p.key} onChoose={setPicked} /><Rock seed={i + 40} width={78} pad={26} kind={4} lit={state === 'f'} flag={state === 'p'} /></div>
                    <b title={p.title}>{p.label}</b><span>{p.kind}</span>
                  </li>
                )
              })}
            </ol>
            {best && <button type="button" className="sm-link" onClick={() => setAllSide(true)}>Show all {story.side.length}</button>}
          </section>
        )}
      </div>

      <Board part={part} voyage={voyage} list={list} says={says(part)} note={note} onAct={act} />
    </div>
  )
}

/** The carved board at the foot of the screen: the chosen part and what to do with it. */
function Board({ part, voyage, list, says, note, onAct }) {
  const place = voyage.mine.get(part.key)?.place
  const action = list.signedIn && list.ready ? actionFor(voyage, part) : null
  const board = useRef(null)
  // The up arrow keeps clear of it
  useLayoutEffect(() => {
    const el = board.current, root = document.documentElement
    const watch = new ResizeObserver(() => root.style.setProperty('--sm-board', `${el.offsetHeight}px`))
    watch.observe(el)
    return () => { watch.disconnect(); root.style.removeProperty('--sm-board') }
  }, [])
  return (
    <div className="sm-helm">
      <section className="sm-board" ref={board} aria-label="The chosen part">
        <div className="sm-pic">{part.cover ? <img src={part.cover} alt="" /> : <span />}</div>
        <div className="sm-say">
          <h2 title={part.title}>{part.label}</h2>
          <p>{[part.kind, part.meta, says].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="sm-btns">
          {list.failed && <button type="button" className="sm-btn" onClick={list.retry}>Load my list again</button>}
          {action && <button type="button" className="sm-btn" onClick={() => onAct(action)}>{action.label}</button>}
          <Link className="sm-btn is-quiet" to={part.href}>Open page</Link>
        </div>
        {place?.s === 'w' && place.n > 1 && <div className="sm-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, place.at / place.n * 100)}%` }} /></div>}
        <p className={`sm-note${note?.bad ? ' is-bad' : ''}`} role={note?.bad ? 'alert' : 'status'}>
          {list.failed ? 'Couldn’t load your list.' : note?.text}
          {note?.undo && !list.failed && <button type="button" onClick={note.undo}>Undo</button>}
        </p>
      </section>
    </div>
  )
}
