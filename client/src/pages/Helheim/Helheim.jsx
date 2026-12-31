import { useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { checkKey, shutHel, useHelOpen, useLeft } from '../../utils/hel'
import NotFound from '../NotFound'
import HelApp from './HelApp'
import { watchTraces } from './traces'

// Helheim (/helheim), the realm behind the fifth door (Yggdrasil/hel). Without
// its key there is no such page; whoever was in it when it closed is put back
// in the hall.
export default function Helheim() {
  const open = useHelOpen()
  const { state } = useLocation()
  const [been, setBeen] = useState(false)
  if (open && !been) setBeen(true)
  if (open) return <Inside />
  return been || state?.hel ? <Navigate to="/" replace /> : <NotFound />
}

function Inside() {
  const { key } = useLocation()
  useLeft(shutHel)
  useEffect(() => { checkKey() }, [])
  // Every page of it leads back to the hall once it has closed
  useLayoutEffect(() => {
    const now = window.history.state
    if (!now?.usr?.hel) window.history.replaceState({ ...now, usr: { ...now?.usr, hel: true } }, '')
  }, [key])
  useEffect(() => {
    const clean = watchTraces()
    window.addEventListener('pagehide', clean)
    // (and once more for what was still loading)
    return () => { window.removeEventListener('pagehide', clean); clean(); setTimeout(clean, 8000) }
  }, [])
  // The tab doesn't tell where you are, whatever a page calls itself
  useEffect(() => {
    const plain = () => { if (document.title !== 'Yggdrasil') document.title = 'Yggdrasil' }
    const watch = new MutationObserver(plain)
    watch.observe(document.head, { subtree: true, childList: true, characterData: true })
    plain()
    return () => watch.disconnect()
  }, [])
  return <HelApp />
}
