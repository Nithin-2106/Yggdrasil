import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import ProfileIcon from '../../components/ProfileIcon'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { preload } from '../../utils/pages'
import { useAuth } from '../../context/AuthContext'
import Bifrost from './bifrost/Bifrost'
import Hall from './hall/Hall'
import Gate from './hel/Gate'
import Flourish from './Flourish'
import './Yggdrasil.css'

// Landing page, drawn live in code. Page 1 is Bifrost, the bridge of light to
// Asgard (bifrost/); "Cross the Bifröst" flies over it and through the door to
// page 2, the great hall inside (hall/), where four carved doors open onto the
// realms. Choosing one walks through its door, then routes into the realm.
// A click anywhere skips either journey.

const REALMS = [
  { id: 'alfheim', name: 'Alfheim', subtitle: 'Anime', path: '/alfheim', glow: '#8dffd0', description: 'Where spirits dance between worlds' },
  { id: 'valhalla', name: 'Valhalla', subtitle: 'Manga', path: '/valhalla', glow: '#ffc07a', description: 'Where legends are written in ink' },
  { id: 'midgard', name: 'Midgard', subtitle: 'Drama', path: '/midgard', glow: '#8fdcff', description: 'Where mortal stories burn brightest' },
  { id: 'jotunheim', name: 'Jotunheim', subtitle: 'Series & Movies', path: '/jotunheim', glow: '#cdb8ff', description: 'Where the tallest tales are told' },
]

// Behind the fifth door (hel/)
const HELHEIM = { name: 'Helheim', path: '/helheim', glow: '#a9dfe8' }

// A page that has just been revealed can't take focus until a frame of it has
// been drawn. A slow device can need several, so this tries until it works, or
// until the person has moved on to something else.
const focusWhenShown = (ref, tries = 60) => requestAnimationFrame(() => {
  const el = ref.current, at = document.activeElement
  if (!el || !tries || at === el || (at && at !== document.body && !at.closest('[inert]'))) return
  el.focus({ preventScroll: true })
  focusWhenShown(ref, tries - 1)
})

const PHASE_KEY = 'ygg:landing-phase'

export default function Yggdrasil() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isPhone = useMediaQuery('(max-width: 760px)')
  usePageTitle(null)
  // Within one visit, coming Back from a realm returns to the hall rather than
  // the bridge.
  const [phase, setPhaseState] = useState(() => (sessionStorage.getItem(PHASE_KEY) === 'realms' ? 'realms' : 'bridge'))
  const setPhase = useCallback(p => { sessionStorage.setItem(PHASE_KEY, p); setPhaseState(p) }, [])
  // The hall gets ready once you head for it, or a moment after the bridge has appeared.
  const [hallWanted, setHallWanted] = useState(phase === 'realms')
  const warmHall = useCallback(() => setHallWanted(true), [])
  useEffect(() => { const t = setTimeout(warmHall, 6000); return () => clearTimeout(t) }, [warmHall])
  const [diving, setDiving] = useState(false)
  const [skipped, setSkipped] = useState(false) // the flight was cut short: no fade either
  const [entering, setEntering] = useState(null) // the realm being walked into

  const [hel, setHel] = useState(null) // the fifth door's stage; null while it is a crack in the floor

  const bridgeRef = useRef(null)
  const hallRef = useRef(null)
  const enterRef = useRef(null)
  const realmTitleRef = useRef(null)
  const busy = useRef(false)
  const timers = useRef([])

  const later = useCallback((fn, ms) => { timers.current.push(setTimeout(fn, ms)) }, [])
  // An animation on the way in: `done` runs when it ends, or when a click ends it early
  const playing = useRef(null)
  const play = (ms, done, step = {}) => {
    const p = { ...step, since: performance.now(), end: skipped => { if (playing.current === p) { playing.current = null; done(skipped) } } }
    playing.current = p
    later(() => p.end(false), ms)
  }
  const onClickCapture = e => {
    const p = playing.current
    // (the second half of a double click on the way in isn't a wish to skip it)
    if (!p || performance.now() - p.since < 300) return
    if (!p.through) { e.preventDefault(); e.stopPropagation() }
    p.end(true)
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const cross = () => {
    if (busy.current || phase !== 'bridge') return
    busy.current = true
    warmHall()
    setDiving(true)
    const flight = bridgeRef.current?.dive() ?? 0
    const arrive = skipped => {
      busy.current = false
      if (skipped) later(() => hallRef.current?.skip(), 0) // once the hall is on
      focusWhenShown(realmTitleRef)
    }
    play(flight, skipped => {
      setPhase('realms')
      setDiving(false)
      setSkipped(skipped)
      if (skipped) arrive(true)
      else play(700, arrive, { through: true }) // the doors show: a click also opens one
    })
  }

  const backToBridge = useCallback(() => {
    if (busy.current) return
    busy.current = true
    bridgeRef.current?.reset()
    setSkipped(false)
    setPhase('bridge')
    later(() => { busy.current = false; focusWhenShown(enterRef) }, 700)
  }, [later, setPhase])

  useEffect(() => {
    if (phase !== 'realms') return
    const onKey = e => { if (e.key === 'Escape' && !hel && !e.defaultPrevented) backToBridge() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, backToBridge, hel])

  const chooseRealm = (realm, i) => {
    if (busy.current) return
    busy.current = true
    preload(realm.path) // while the walk plays
    const walk = hallRef.current?.enter(i) ?? 0
    if (!walk) { navigate(realm.path); return }
    setEntering(realm)
    play(walk + 350, () => navigate(realm.path))
  }

  const enterHelheim = walk => {
    const arrive = () => navigate(HELHEIM.path, { state: { hel: true } })
    preload(HELHEIM.path)
    if (!walk) { arrive(); return }
    busy.current = true
    setEntering(HELHEIM)
    play(walk + 350, arrive)
  }

  return (
    <div className={`ygg${diving ? ' is-diving' : ''}${entering ? ' is-entering' : ''}${skipped ? ' is-skipped' : ''}`} data-phase={phase} data-hel={hel || undefined} onClickCapture={onClickCapture}>
      <Bifrost sceneRef={bridgeRef} active={phase === 'bridge'} />

      <div className="ygg-profile" inert={!!hel}>
        <ProfileIcon size={isPhone ? 34 : 38} />
      </div>

      {/* Page 1: the bridge */}
      <section className="ygg-shore" aria-label="Yggdrasil" inert={phase !== 'bridge'}>
        <div className="ygg-crest">
          <h1 className="ygg-title">
            <span className="ygg-sr">Yggdrasil</span>
            <span className="ygg-carved" data-text="YGGDRASIL" aria-hidden="true"><span>YGGDRASIL</span></span>
          </h1>
          <p className="ygg-tag"><Flourish />Keeper of Worlds<Flourish /></p>
        </div>
        <button
          ref={enterRef} type="button" className="ygg-cross" onClick={cross} onPointerDown={warmHall}
          onMouseEnter={() => { warmHall(); bridgeRef.current?.setHot(true) }} onMouseLeave={() => bridgeRef.current?.setHot(false)}
          onFocus={warmHall}
        >
          Cross the Bifröst
        </button>
      </section>

      {/* Page 2: the hall of realms */}
      <section className="ygg-hall" aria-label="Choose a realm" inert={phase !== 'realms' || !!hel}>
        <header className="ygg-hall-head">
          <h2 ref={realmTitleRef} className="ygg-realm-title" tabIndex={-1}>Choose Your Realm</h2>
          <p className="ygg-tag"><Flourish />Four doors, four worlds<Flourish /></p>
        </header>
        <Hall realms={REALMS} sceneRef={hallRef} wanted={hallWanted} active={phase === 'realms'} onChoose={chooseRealm} />
        <button type="button" className="ygg-back" aria-label="Back to the bridge" onClick={backToBridge}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          <span>Back to the bridge</span>
        </button>
      </section>
      {user && hallWanted && <Gate hallRef={hallRef} active={phase === 'realms' && (!entering || entering === HELHEIM)} onStage={setHel} onEnter={enterHelheim} />}
      <p className="ygg-arrive" style={{ '--glow': entering?.glow }} aria-hidden="true">{entering?.name}</p>
    </div>
  )
}
