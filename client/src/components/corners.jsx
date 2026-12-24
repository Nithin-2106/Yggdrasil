// The ornament in each corner of a card or panel. Every realm draws its own;
// they are placed the same everywhere. All four are one background, because
// a page can hold hundreds of cards and separate drawings made it scroll badly.
const TURNS = [['left', 'top'], ['right', 'top'], ['right', 'bottom'], ['left', 'bottom']]
const drawn = new Map()

/** `art(color)`: the top-left corner as SVG, on a 24 by 24 grid. */
export function makeCorners(art) {
  const background = (color, size, opacity) => {
    const key = `${art(color)}|${size}|${opacity}`
    if (!drawn.has(key)) {
      drawn.set(key, TURNS.map(([x, y], i) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"><g transform="rotate(${i * 90} 12 12)" opacity="${opacity}" fill="none" stroke="${color}" stroke-width="1.4">${art(color)}</g></svg>`
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y} / ${size}px ${size}px no-repeat`
      }).join(', '))
    }
    return drawn.get(key)
  }
  return function Filigree({ color, size = 14, opacity = 0.7, inset = 6 }) {
    return <span aria-hidden="true" style={{ position: 'absolute', inset, background: background(color, size, opacity), pointerEvents: 'none', zIndex: 3 }} />
  }
}
