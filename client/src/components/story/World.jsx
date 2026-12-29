// The world round the voyage, behind the Story map. It is drawn as SVG text
// from numbers alone (scenery.js) and only redrawn when the page's size or
// realm changes. Far things shift less than near ones as the pointer moves.
import { memo, useEffect, useMemo, useRef } from 'react'
import { drawLand, drawSky, runWeather } from './scenery'
import { swimSerpent } from './serpent'

const inner = svg => ({ __html: svg })

function World({ realm, width, height, horizon, top, calm }) {
  const world = useRef(null), air = useRef(null), deep = useRef(null)
  const sky = useMemo(() => drawSky(realm, width, height, horizon, top), [realm, width, height, horizon, top])
  const land = useMemo(() => drawLand(realm, width, horizon), [realm, width, horizon])

  useEffect(() => (calm ? undefined : runWeather(air.current, realm)), [realm, calm])
  useEffect(() => swimSerpent(deep.current, realm, width, height, horizon, calm), [realm, width, height, horizon, calm])

  useEffect(() => {
    if (calm || !window.matchMedia?.('(pointer: fine)').matches) return undefined
    let frame = 0, x = 0
    const shift = () => {
      frame = 0
      for (const el of world.current?.querySelectorAll('[data-shift]') || []) el.style.transform = `translate3d(${(-x * el.dataset.shift).toFixed(1)}px,0,0)`
    }
    const onMove = e => { x = e.clientX / window.innerWidth - .5; frame ||= requestAnimationFrame(shift) }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('pointermove', onMove) }
  }, [calm])

  const layer = { viewBox: `0 0 ${land.width} ${land.height}`, style: { left: -land.over, width: land.width, height: land.height } }
  return (
    <>
      <div className="sm-world" ref={world} aria-hidden="true">
        <svg className="sm-back" viewBox={`0 0 ${width} ${height}`} style={{ width, height }} dangerouslySetInnerHTML={inner(sky)} />
        <canvas className="sm-deep" ref={deep} />
        <svg className="sm-layer" data-shift="8" {...layer} dangerouslySetInnerHTML={inner(land.far)} />
        <svg className="sm-layer" data-shift="16" {...layer} dangerouslySetInnerHTML={inner(land.mid)} />
        <i className="sm-shoot" />
        <div className="sm-fog" />
        <svg className="sm-layer" data-shift="34" {...layer} dangerouslySetInnerHTML={inner(land.near)} />
        <i className="sm-fall" data-shift="34" style={land.fall} />
        <svg className="sm-gulls" viewBox="0 0 120 60"><path d="M8 30Q15 23 21 30Q27 23 34 30M52 16Q58 10 63 16Q68 10 74 16M80 40Q85 35 89 40Q93 35 98 40" fill="none" stroke="#dbe7ef" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </div>
      {!calm && <canvas className="sm-air" ref={air} aria-hidden="true" />}
    </>
  )
}
export default memo(World)
