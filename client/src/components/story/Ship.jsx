// The course between the isles, and the longship on it. The ship moves slowly
// and by itself: React only says where it should be.
import { useEffect, useLayoutEffect, useRef } from 'react'
import ship from './ship.svg?raw'
import { berth, sailTime, LONGEST_OPENING } from './chart'
import { drawOpenWater, isleDefs } from './scenery'

const SVG = 'http://www.w3.org/2000/svg'
const ease = k => (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)

/** at, seen, done: see berth(); ready: your list has arrived, so it may set sail */
export default function Ship({ realm, map, width, at, seen, done, ready, calm }) {
  const course = useRef(null), wakes = useRef([]), hull = useRef(null)
  // The last place, as a share of the course (null: still in harbour), and the size it was drawn at
  const last = useRef(null)
  const ends = useRef([])

  useLayoutEffect(() => {
    const probe = document.createElementNS(SVG, 'path')
    let d = ''
    ends.current = map.pieces.map((piece, i) => {
      d += piece
      if (!i) return 0
      probe.setAttribute('d', d)
      return probe.getTotalLength()
    })
  }, [map])

  useEffect(() => {
    const path = course.current, el = hull.current
    if (!path || !el) return undefined
    const whole = path.getTotalLength(), size = map.phone ? .72 : 1.08
    const place = length => {
      const p = path.getPointAtLength(length), ahead = path.getPointAtLength(Math.min(whole, length + 26)), behind = path.getPointAtLength(Math.max(0, length - 26))
      const x = Math.max(48 * size, Math.min(width - 62 * size, p.x)), way = ahead.x < behind.x ? -1 : 1
      el.style.transform = `translate3d(${x.toFixed(2)}px,${(p.y + 9).toFixed(2)}px,0) scale(${way * size},${size})`
      wakes.current.forEach(w => { if (w) w.style.strokeDasharray = `${length} ${whole}` })
    }
    const harbour = map.isles[0].half
    if (!ready) { place(harbour); return undefined }

    const to = berth(map, ends.current, { at, seen, done })
    // The opening voyage counts as the opening until it has arrived
    const first = !last.current || last.current.opening
    const resized = !!last.current && last.current.width !== width
    const from = last.current ? last.current.share * whole : Math.max(harbour, to - LONGEST_OPENING)
    if (calm || resized || Math.abs(to - from) < 1) {
      last.current = { share: to / whole, width }
      place(to)
      return undefined
    }

    let frame = 0
    const time = sailTime(to - from, first), start = performance.now()
    last.current = { share: from / whole, width, opening: first }
    place(from)
    el.classList.add('is-sailing')
    const step = now => {
      const k = Math.max(0, Math.min(1, (now - start) / time)), length = from + (to - from) * ease(k)
      place(length)
      last.current = { share: length / whole, width, opening: first && k < 1 }
      if (k < 1) frame = requestAnimationFrame(step)
      else el.classList.remove('is-sailing')
    }
    frame = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(frame); el.classList.remove('is-sailing') }
  }, [map, width, at, seen, done, ready, calm])

  const water = map.open && `<g transform="translate(${map.open.x} ${map.open.y}) scale(${map.phone ? .72 : 1})">${drawOpenWater()}</g>`
  return (
    <>
      <svg className="sm-route" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: isleDefs(realm) }} />
        {water && <g dangerouslySetInnerHTML={{ __html: water }} />}
        <path ref={course} d={map.path} fill="none" stroke="var(--edge)" strokeWidth="2" strokeDasharray="2 11" strokeLinecap="round" opacity=".8" />
        <path ref={el => { wakes.current[0] = el }} d={map.path} fill="none" stroke="#f2cf7e" strokeWidth="8" opacity=".14" strokeDasharray="0 99999" />
        <path ref={el => { wakes.current[1] = el }} d={map.path} fill="none" stroke="#f2cf7e" strokeWidth="2.2" strokeDasharray="0 99999" />
      </svg>
      <div className="sm-ship" ref={hull} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ship }} />
    </>
  )
}
