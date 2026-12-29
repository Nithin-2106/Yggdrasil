// The up arrow in the corner of the Archive and the Chronicle: it appears once
// you are well down the page. A page sets its colours with --bt-c (the line
// and arrow) and --bt-bg.
import { useEffect, useState } from 'react'
import './BackToTop.css'

export default function BackToTop({ style }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => { frame = 0; setShown(window.scrollY > Math.max(1200, window.innerHeight * 1.5)) }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])
  const go = () => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' })
    // Keyboard users carry on from the page's title, not from the hidden button
    const title = document.querySelector('main h1')
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }) }
  }
  return (
    <button type="button" className={`to-top${shown ? ' is-shown' : ''}`} style={style} onClick={go} aria-label="Back to top" title="Back to top" tabIndex={shown ? 0 : -1} aria-hidden={!shown}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
    </button>
  )
}
