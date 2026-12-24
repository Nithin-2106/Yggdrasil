import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// The canvas behind page 1. The scene's code loads by itself, so opening a
// realm directly never downloads it. Without WebGL2 (or if it fails to load)
// a plain moonlit gradient stands in. sceneRef gets the running scene:
// dive(), reset(), setHot().
export default function Bifrost({ sceneRef, active }) {
  const canvasRef = useRef(null)
  const activeRef = useRef(active)
  const [state, setState] = useState('loading')
  // Browsers may take the graphics chip away (a phone switching apps); when
  // it comes back the scene starts again on a new canvas.
  const [round, setRound] = useState(0)

  useEffect(() => {
    let scene = null, gone = false
    import('./scene').then(async ({ createBifrost }) => {
      if (gone) return
      scene = await createBifrost(canvasRef.current, {
        still: prefersReducedMotion(), settled: round > 0, active: activeRef.current, cancelled: () => gone,
        onLost: () => setState('plain'),
        onRestored: () => { setState('loading'); setRound(r => r + 1) },
      })
      if (gone) { scene?.destroy(); return }
      scene?.setActive(activeRef.current)
      sceneRef.current = scene
      setState(scene ? 'ready' : 'plain')
    }).catch(() => { if (!gone) setState('plain') })
    return () => { gone = true; scene?.destroy(); sceneRef.current = null }
  }, [round, sceneRef])

  useEffect(() => { activeRef.current = active; sceneRef.current?.setActive(active) }, [active, sceneRef])

  return <div className="ygg-bifrost" data-state={state} aria-hidden="true"><canvas key={round} ref={canvasRef} /></div>
}
