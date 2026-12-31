import { useEffect, useRef } from 'react'
import { drawInside } from '../Yggdrasil/hel/art'

// The hall over the river, drawn once and still; mist and ash drift over it
const ASH = Array.from({ length: 12 }, (_, i) => ({ left: `${(i * 37 + 6) % 100}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${17 + (i * 5) % 12}s` }))
export default function Backdrop() {
  const ref = useRef(null)
  useEffect(() => {
    let width = window.innerWidth, timer = 0
    const draw = () => { if (ref.current) drawInside(ref.current) }
    // (a phone's address bar changes the height all the time)
    const onResize = () => { if (window.innerWidth === width) return; width = window.innerWidth; clearTimeout(timer); timer = setTimeout(draw, 150) }
    draw()
    window.addEventListener('resize', onResize)
    return () => { clearTimeout(timer); window.removeEventListener('resize', onResize) }
  }, [])
  return <div className="hbk" aria-hidden="true"><canvas ref={ref} /><b /><b /><i />{ASH.map((style, i) => <u key={i} style={style} />)}</div>
}
