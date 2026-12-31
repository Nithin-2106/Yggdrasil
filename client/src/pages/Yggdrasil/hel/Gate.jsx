import { useCallback, useEffect, useRef, useState } from 'react'
import { askGate, shutHel, useLeft } from '../../../utils/hel'
import { crackState, place } from './place'
import Stone from './Stone'
import './hel.css'

// The fifth door. Signed in, there is a crack in the hall's floor. Held for two
// seconds it raises a stone that asks for a word, and the right word opens the
// door to Helheim. Whatever else happens puts it back to a crack in the floor.
const HOLD_MS = 1900
const prefersStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// (browsers refuse, and complain, before the page has been touched)
const buzz = p => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p) }

/**
 * hallRef: the hall's scene; active: the hall is what is on screen;
 * onStage(null | 'stone' | 'opening' | 'open' | 'walk'); onEnter(ms): the walk
 * through the door has begun and takes this long.
 */
export default function Gate({ hallRef, active, onStage, onEnter }) {
  const [at, setAt] = useState(() => place())
  const [stage, setStage] = useState(null), live = useRef(null)
  const [stone, setStone] = useState('up') // up, sink, split
  const [first, setFirst] = useState(false)
  const [wait, setWait] = useState(0) // seconds it stays silent
  const [say, setSay] = useState('')
  const [still] = useState(prefersStill)
  const cv = useRef(null), gate = useRef(null), crack = useRef(null), door = useRef(null)
  const holding = useRef(0), timers = useRef([])

  const go = useCallback(s => { live.current = s; setStage(s); onStage(s) }, [onStage])
  const later = useCallback((f, ms) => { const t = setTimeout(f, ms); timers.current.push(t); return t }, [])
  const stop = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; holding.current = 0; buzz(0) }, [])

  // Everything goes back to a crack in the floor
  const vanish = useCallback((why = '', atOnce = false) => {
    stop()
    shutHel()
    gate.current?.shut(atOnce)
    hallRef.current?.setActive(true)
    hallRef.current?.skip()
    go(null)
    setSay(why)
    later(() => crack.current?.focus({ preventScroll: true }), 50)
  }, [stop, go, later, hallRef])

  useEffect(() => {
    const onResize = () => setAt(place())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // The hall draws the crack; one that stands still has to be asked to
  useEffect(() => {
    const hall = hallRef
    crackState.on = true
    hall.current?.setHot(-1)
    return () => { crackState.on = false; hall.current?.setHot(-1) }
  }, [hallRef])

  // The drawing code comes once the hall is on screen
  useEffect(() => {
    if (!active || gate.current) return
    let gone = false
    import('./passage').then(({ createGate }) => {
      if (!gone && !gate.current) gate.current = createGate(cv.current, { still, onLost: () => { if (live.current) vanish('', true) } })
    }).catch(() => {}) // the crack stays shut
    return () => { gone = true }
  }, [active, still, vanish])
  useEffect(() => () => { stop(); gate.current?.destroy(); gate.current = null }, [stop])

  useEffect(() => {
    crackState.cold = wait > 0
    if (!wait) return
    const t = setTimeout(() => setWait(0), wait * 1000)
    return () => clearTimeout(t)
  }, [wait])

  // Gone back to the bridge while holding it
  useEffect(() => { if (!active && holding.current) { stop(); gate.current?.hold(false) } }, [active, stop])

  const release = () => { if (!holding.current) return; stop(); gate.current?.hold(false) }
  const hold = () => {
    if (!active || live.current || holding.current || !gate.current) return
    if (wait) { setSay('The crack is cold. Come back later.'); return }
    setSay('')
    gate.current.hold(true)
    buzz([20, 180, 20, 150, 30, 120, 30, 90, 40, 70, 50, 50, 60, 40, 80])
    const asked = askGate().then(r => ({ ...r }), () => null)
    const mine = holding.current = later(async () => {
      buzz(0)
      const r = await asked
      if (holding.current !== mine) return // let go meanwhile
      holding.current = 0
      if (!r || r.wait) {
        gate.current?.hold(false)
        if (r) setWait(r.wait)
        setSay(r ? 'The crack is cold. Come back later.' : 'Nothing stirs. Check your connection.')
        return
      }
      setFirst(!r.set); setStone('up'); go('stone'); gate.current?.stone()
    }, HOLD_MS)
  }

  const slab = useCallback(() => gate.current.slab(), [])
  const onOpen = () => {
    if (live.current !== 'stone') return
    setStone('split'); buzz([40, 60, 120])
    later(async () => {
      go('opening')
      hallRef.current?.setActive(false) // it stands still behind the door
      await gate.current?.open()
      if (live.current !== 'opening') return
      go('open')
      later(() => door.current?.focus({ preventScroll: true }), 60)
    }, still ? 0 : 750)
  }
  const onWrong = silence => {
    setStone('sink'); buzz([60, 40, 60])
    later(() => { if (silence) setWait(silence); vanish(silence ? 'The crack has gone cold.' : '') }, still ? 300 : 1250)
  }
  const enter = () => {
    if (live.current !== 'open' || !gate.current) return
    go('walk')
    onEnter(gate.current.walk())
  }

  const left = useCallback(() => { if (live.current && live.current !== 'walk') vanish('', true) }, [vanish])
  useLeft(left, !!stage)
  useEffect(() => {
    if (!stage || stage === 'walk') return
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); vanish() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stage, vanish])

  const { s, base, cx, tall } = at
  return (
    <div className="hel" inert={!active}>
      <button
        ref={crack} type="button" className="hel-crack" style={{ left: at.crack.x, top: at.crack.y }} inert={!!stage} aria-label="A crack in the floor"
        onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); hold() }}
        onPointerUp={release} onPointerCancel={release} onBlur={release} onContextMenu={e => e.preventDefault()}
        onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hold() } }} onKeyUp={release}
        onMouseEnter={() => { crackState.near = 1 }} onMouseLeave={() => { crackState.near = 0 }}
      />
      <canvas ref={cv} className="hel-gate" aria-hidden="true" />
      {stage === 'stone' && <Stone at={at} first={first} state={stone} slab={slab} still={still} onOpen={onOpen} onWrong={onWrong} onLeave={() => { if (stone === 'up') vanish() }} />}
      {stage === 'open' && <>
        <button
          ref={door} type="button" className="hel-door" onClick={enter} aria-label="Helheim"
          style={{ left: cx - 140 * s, top: base - 455 * s, width: 280 * s, paddingTop: 455 * s + (tall ? 22 : 28) * s }}
        >
          <span className="ygg-name">Helheim</span>
          {!tall && <span className="ygg-sub">The fifth door</span>}
        </button>
        <button type="button" className="hel-seal" onClick={() => vanish()}>Seal the gate</button>
      </>}
      <p className="hel-say" role="status">{say}</p>
    </div>
  )
}
