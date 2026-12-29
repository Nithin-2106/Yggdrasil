// Draws one of the places on a canvas and keeps it moving while it can be seen.
import { clamp, mk, rng } from '../../pages/Yggdrasil/bifrost/art'
import { onTheMove } from '../../utils/moving'
import { PAD, PLACES } from './places'

const MAX_PIXELS = 2.4e6
// Every frame of an ordinary screen; phones and tablets about half, to save battery
const gap = () => (window.matchMedia('(pointer: coarse)').matches ? 30 : 12)

/**
 * still: one picture, no movement. `ground()` gives the height, in pixels from
 * the top, of whatever stands on the place's ground.
 */
export function createScene(cv, name, { still = false, ground, mid } = {}) {
  const place = PLACES[name], g = cv.getContext('2d'), r = rng(12)
  const GAP = gap(), bits = Array.from({ length: 60 }, () => [r(), r(), r(), r()])
  let L, layers = [], front = [], S, raf = 0, last = 0, seen = true, dead = false, quality = 1, slow = 0, tx = 0, px = 0
  const free = list => list.forEach(c => { if (c) c.width = c.height = 0 })
  const sprites = () => { S = { ...place.sprites(), bits } }
  const canvases = v => (v instanceof HTMLCanvasElement ? [v] : Array.isArray(v) ? v.flatMap(canvases) : [])

  function build() {
    const w = cv.clientWidth, h = cv.clientHeight
    if (!w || !h) return
    const k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))) * quality
    free([...layers, ...front].map(q => q[0]))
    cv.width = Math.round(w * k); cv.height = Math.round(h * k)
    L = place.at({ w, h, k, cx: w / 2, s: clamp(Math.min(w / 1280, h / 740), .5, 1.3), ground: ground?.(), mid: mid?.() })
    layers = place.layers.map(([draw, drift]) => { const c = mk((w + PAD * 2) * k, h * k), q = c.getContext('2d'); q.scale(k, k); q.translate(PAD, 0); q.lineJoin = q.lineCap = 'round'; draw(q, L); return [c, drift, true] })
    front = place.front?.(L) || []
    draw(performance.now())
  }
  // `padded` layers reach PAD past each side; the hall's pillars reach 12% past every edge
  const lay = ([c, drift, padded]) => { const { w, h } = L, x = -px * drift; if (padded) g.drawImage(c, x - PAD, 0, w + PAD * 2, h); else g.drawImage(c, x - w * .12, -h * .12, w * 1.24, h * 1.24) }
  function draw(now) {
    if (!L) return
    g.setTransform(L.k, 0, 0, L.k, 0, 0); g.clearRect(0, 0, L.w, L.h)
    layers.forEach(lay); g.save(); place.live(g, L, still ? 6 : now / 1000, S); g.restore(); front.forEach(lay)
  }
  function frame(now) {
    if (dead) return
    raf = requestAnimationFrame(frame)
    const wait = now - last
    if (wait < GAP) return
    last = now
    // It holds still while the page is scrolled, so every bit of a frame goes to that
    if (onTheMove()) return
     px += (tx - px) * (1 - Math.exp(-wait / 500)); draw(now)
    // A device that can't keep up gets a softer picture, and at worst a still one
    slow = wait > 60 ? slow + 1 : Math.max(0, slow - 1)
    if (slow < 40) return
    slow = 0
    if (quality > .55) { quality *= .75; build() } else { still = true; run() }
  }
  function run() {
    cancelAnimationFrame(raf)
    if (dead || !seen || document.hidden) return
    if (still) draw(0); else { last = performance.now(); raf = requestAnimationFrame(frame) }
  }
  const onPointer = e => { tx = e.clientX / window.innerWidth * 2 - 1 }
  const onRestored = () => { if (dead) return; sprites(); build(); run() }
  let resizing, size = ''
  const measure = () => `${cv.clientWidth}:${cv.clientHeight}:${Math.round(ground?.() || 0)}:${Math.round(mid?.() || 0)}`
  const watchSize = new ResizeObserver(() => { clearTimeout(resizing); resizing = setTimeout(() => { if (dead || measure() === size) return; size = measure(); build(); run() }, size ? 90 : 0) })
  const watchView = new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; run() })
  sprites()
  watchSize.observe(cv); watchView.observe(cv)
  const base = cv.parentElement?.querySelector('[data-ground]')
  if (base) watchSize.observe(base)
  if (!still && window.matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', run)
  cv.addEventListener('contextrestored', onRestored)
  size = measure(); build(); run()
  return () => {
    dead = true; cancelAnimationFrame(raf); clearTimeout(resizing); watchSize.disconnect(); watchView.disconnect()
    window.removeEventListener('pointermove', onPointer); document.removeEventListener('visibilitychange', run); cv.removeEventListener('contextrestored', onRestored)
    free([...layers, ...front].map(q => q[0])); free(Object.values(S).flatMap(canvases))
  }
}
