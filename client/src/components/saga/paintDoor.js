// A realm's door from the great hall, drawn once on three canvases: the world
// behind it, the carved frame, and what lights up when you point at it.
import { DOORS, drawAwake, drawWorld, portal } from '../../pages/Yggdrasil/hall/art'
import { mk } from '../../pages/Yggdrasil/bifrost/art'
import { AH, AW } from '../../pages/Yggdrasil/hall/layout'

export const WIDE = 330, TALL = 520 // the drawing, in the hall's units
const WORLD = AH * 1.1 / 1000

export function paintDoor(id, { world, frame, awake }, k) {
  const fit = (c, w, h) => { c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); return g }
  // the world, a little wider than the opening
  let g = fit(world, AW + 8, AH + 8)
  for (const layer of drawWorld(id, WORLD * k)) { const w = 1600 * WORLD, h = 1000 * WORLD; g.drawImage(layer, (AW + 8 - w) / 2, (AH + 8 - h) / 2, w, h); layer.width = layer.height = 0 }
  // the frame, with its opening cut out
  g = fit(frame, WIDE, TALL); g.translate(WIDE / 2, TALL - 30); g.lineJoin = 'round'; portal(g, id)
  const hole = mk(AW * k, AH * k), q = hole.getContext('2d'); q.scale(k, k); q.beginPath(); q.moveTo(0, AH); q.lineTo(0, AW / 2); q.arc(AW / 2, AW / 2, AW / 2, Math.PI, 0); q.lineTo(AW, AH); q.fill()
  g.globalCompositeOperation = 'destination-out'; g.drawImage(hole, -AW / 2, -AH, AW, AH); hole.width = 0
  g = fit(awake, WIDE, TALL); const lit = drawAwake(DOORS.find(d => d.id === id), k); g.drawImage(lit, (WIDE - 300) / 2, 0, 300, 520); lit.width = 0
}
