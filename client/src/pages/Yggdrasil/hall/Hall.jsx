import { useEffect, useRef, useState } from 'react'
import { doorBoxes, layout } from './layout'

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const measure = () => layout(window.innerWidth, window.innerHeight)

// Page 2: the canvas and, over its four doors, the realm buttons. The drawing
// code loads by itself once `wanted`; the buttons work without it. sceneRef
// gets the running scene: enter(i), skip().
export default function Hall({ realms, sceneRef, wanted, active, onChoose }) {
  const canvasRef = useRef(null)
  const activeRef = useRef(active)
  const [L, setL] = useState(measure)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const onResize = () => setL(measure())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!wanted) return
    let scene = null, gone = false
    import('./scene').then(({ createHall }) => {
      if (gone) return
      scene = createHall(canvasRef.current, { still: prefersReducedMotion() })
      scene.setActive(activeRef.current)
      sceneRef.current = scene
      setReady(true)
    }).catch(() => {}) // the names still show, on a plain dark page
    return () => { gone = true; scene?.destroy(); sceneRef.current = null }
  }, [wanted, sceneRef])

  useEffect(() => { activeRef.current = active; sceneRef.current?.setActive(active) }, [active, sceneRef])

  const boxes = doorBoxes(L), point = i => () => sceneRef.current?.setHot(i)
  return (
    <div className="ygg-doors" data-layout={L.tall ? 'tall' : L.flat ? 'flat' : 'row'} data-ready={ready}>
      <canvas ref={canvasRef} aria-hidden="true" />
      {realms.map((realm, i) => (
        <button
          key={realm.id} type="button" style={boxes[i]} aria-label={`${realm.name}, ${realm.subtitle}`}
          onClick={() => onChoose(realm, i)}
          onMouseEnter={point(i)} onMouseLeave={point(-1)} onFocus={point(i)} onBlur={point(-1)}
        >
          <span className="ygg-name">{realm.name}</span>
          <span className="ygg-sub">{realm.subtitle}</span>
          <span className="ygg-desc">{realm.description}</span>
        </button>
      ))}
    </div>
  )
}
