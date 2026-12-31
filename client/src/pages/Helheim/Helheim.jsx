import { useEffect, useRef } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { usePageTitle } from '../../hooks/usePageTitle'
import { checkKey, shutHel, useHelOpen, useLeft } from '../../utils/hel'
import Flourish from '../Yggdrasil/Flourish'
import { drawInside } from '../Yggdrasil/hel/art'
import NotFound from '../NotFound'
import './Helheim.css'

// Helheim (/helheim), the realm behind the fifth door (Yggdrasil/hel). Without
// its key there is no such page; whoever was in it when it closed is put back
// in the hall.
export default function Helheim() {
  const open = useHelOpen()
  const { state } = useLocation()
  if (open) return <Inside />
  return state?.hel ? <Navigate to="/" replace /> : <NotFound />
}

function Inside() {
  usePageTitle(null) // the tab doesn't tell
  const navigate = useNavigate()
  const canvas = useRef(null), title = useRef(null)
  useLeft(shutHel)
  useEffect(() => { checkKey() }, [])
  useEffect(() => {
    let timer = 0
    const draw = () => { if (canvas.current) drawInside(canvas.current) }
    const onResize = () => { clearTimeout(timer); timer = setTimeout(draw, 120) }
    draw()
    title.current?.focus({ preventScroll: true })
    window.addEventListener('resize', onResize)
    return () => { clearTimeout(timer); window.removeEventListener('resize', onResize) }
  }, [])
  return (
    <div className="ygg">
      <main className="hh">
        <canvas ref={canvas} aria-hidden="true" />
        <div>
          <h1 ref={title} tabIndex={-1}>Helheim</h1>
          <p className="ygg-tag"><Flourish />What is hidden stays here<Flourish /></p>
          <p className="hh-note">The hall stands empty for now. Your hidden titles will be kept here.</p>
          <button type="button" className="ygg-cross" onClick={shutHel}>Seal the gate</button>
          <nav aria-label="Other realms">
            <span>Or go to</span>
            {REALM_KEYS.map(k => {
              const m = REALM_META[k]
              return <button key={k} type="button" style={{ '--glow': m.accent }} onClick={() => navigate(m.path, { replace: true })}>{m.name}</button>
            })}
          </nav>
        </div>
      </main>
    </div>
  )
}
