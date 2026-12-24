// Whether anything on the page (the page itself or a row in it) is being
// scrolled. The realms' drifting skies hold still for that moment, so every
// bit of a frame goes to the scroll.
let last = -Infinity
if (typeof window !== 'undefined') {
  // Rows don't pass their scrolls up, but they can be caught on the way down
  window.addEventListener('scroll', () => { last = performance.now() }, { passive: true, capture: true })
}
export const onTheMove = () => performance.now() - last < 160
