// Drawing helpers for the realms' backdrops

import { onTheMove } from '../../utils/moving'

// Small seeded RNG so a landscape is the same on every visit
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A jagged range as points [x, y], for a w-wide drawing. */
export function ridge(seed, base, amp, step, w = 1600) {
  const r = rng(seed)
  const points = [[0, base - r() * amp]]
  for (let x = step; x <= w + step; x += step) {
    const jitter = (r() - 0.5) * step * 0.6
    points.push([Math.min(w, x + jitter), base - r() * amp])
  }
  return points
}
const at = ([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`

/** …and as a filled shape down to `h`. */
export const ridgePath = (points, w = 1600, h = 420) =>
  `M0 ${h} L${points.map(at).join(' L')} L${w} ${h} Z`

// A soft round light, drawn once and stamped many times on a canvas
export function glowSprite(color) {
  const c = document.createElement('canvas'); c.width = c.height = 48
  const g = c.getContext('2d'), grad = g.createRadialGradient(24, 24, 0, 24, 24, 24)
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.2, color); grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 48, 48)
  return c
}

/**
 * Runs a backdrop's full-screen canvas: `scatter(w, phone)` lays things out
 * as fractions of the viewport, `draw(ctx, now, { w, h, phone })` paints a
 * frame. Things are scattered again only when the width changes: a phone's
 * address bar showing or hiding just stretches them, so nothing jumps. Stops
 * while the tab is hidden; reduced motion gets one still frame. Phones and
 * touch tablets draw at about 30 frames a second, to save battery.
 * Returns the clean-up.
 */
export function runSky(cv, { scatter, draw }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const ctx = cv.getContext('2d')
  const view = { w: 0, h: 0, phone: false }
  let raf = 0, timer, laidOutFor = -1, last = 0, lowPower = false
  const paint = now => { ctx.globalAlpha = 1; ctx.clearRect(0, 0, view.w, view.h); draw(ctx, now, view) }
  const size = () => {
    view.w = cv.width = window.innerWidth
    view.h = cv.height = window.innerHeight
    view.phone = view.w < 760
    lowPower = view.phone || window.matchMedia('(pointer: coarse)').matches
    if (view.w !== laidOutFor) { laidOutFor = view.w; scatter(view.w, view.phone) }
    // Resizing wipes the canvas, and no frame is drawn while the page is scrolling
    paint(performance.now())
  }
  const frame = now => {
    raf = requestAnimationFrame(frame)
    if ((lowPower && now - last < 30) || onTheMove()) return
    last = now
    paint(now)
  }
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) }
  const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : run())
  const onResize = () => { clearTimeout(timer); timer = setTimeout(size, 150) }
  size()
  if (!reduced) {
    run()
    document.addEventListener('visibilitychange', onVis)
  }
  window.addEventListener('resize', onResize)
  return () => {
    cancelAnimationFrame(raf); clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('resize', onResize)
  }
}
