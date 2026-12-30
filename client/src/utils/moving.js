// Whether anything on the page (the page itself or a row in it) is being
// scrolled. The page is marked with `data-scrolling` meanwhile, so lists can
// hold back the highlight of rows passing under the mouse, and the pictures
// drawn frame by frame stop, so all of each frame goes to the scroll.
// (Don't pause the backdrops' CSS animations with it: on phones Chrome's page
// crashed within a few swipes when they were.)
const REST_MS = 160
let moving = false, last = 0
const waiting = new Set() // what to carry on with once it rests

function settle() {
  const left = REST_MS - (performance.now() - last)
  if (left > 0) { setTimeout(settle, left); return }
  moving = false
  delete document.documentElement.dataset.scrolling
  const next = [...waiting]
  waiting.clear()
  next.forEach(fn => fn())
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  // Rows don't pass their scrolls up, but they can be caught on the way down
  window.addEventListener('scroll', () => {
    last = performance.now()
    if (moving) return
    moving = true
    document.documentElement.dataset.scrolling = ''
    setTimeout(settle, REST_MS)
  }, { passive: true, capture: true })
}

/**
 * Draws a moving picture about 30 times a second, and not at all while anything
 * is scrolled. In between nothing is asked of the browser: asking for every
 * frame and skipping half of them would still wake the whole page for each.
 */
export function steadyFrames(draw) {
  let on = false, timer = 0, raf = 0
  const frame = now => { timer = setTimeout(ask, 24); draw(now) }
  function ask() {
    if (moving) waiting.add(ask)
    else raf = requestAnimationFrame(frame)
  }
  const stop = () => { on = false; clearTimeout(timer); cancelAnimationFrame(raf); waiting.delete(ask) }
  return { start() { if (!on) { on = true; ask() } }, stop }
}
