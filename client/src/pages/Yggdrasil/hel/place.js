// Where the crack in the hall's floor lies, and where the fifth door would
// stand, for a screen of this size.
import { layout } from '../hall/layout'

// Shared with the hall, which draws the crack (floor.js). on: there is one;
// reach: how far its light has run; near: pointed at; cold: it won't answer
export const crackState = { on: false, reach: 0, near: 0, cold: false }

export const BOARD = 40 // a floorboard's width at the wall, before scaling
/** A point on the floor: b boards from the middle, z times as far from the eye as the wall's foot is. */
export const onFloor = L => (b, z) => [L.cx + b * BOARD * L.s * z, L.eye + (L.floor - L.eye) * z]
/** The seam where two boards have pulled apart. */
export function spot(L) {
  const y = L.tall ? Math.min(L.h - 32, L.floor + 42) : L.h * (L.flat ? .945 : .915), z = (y - L.eye) / (L.floor - L.eye)
  const i = L.tall ? 0 : Math.round((L.flat ? L.w * .27 : Math.min(L.w * .27, 380 * L.s)) / (BOARD * L.s * z) - .5)
  return { z, b: i + (L.tall ? 0 : 1) }
}

export function place(w = window.innerWidth, h = window.innerHeight) {
  const L = layout(w, h), { tall, flat } = L, o = spot(L), [x, y] = onFloor(L)(o.b, o.z)
  const base = tall ? Math.min(h - 58, L.floor + 5 * L.s) : flat ? h * .83 : h * .872
  const s = Math.min(tall ? w * .8 / 270 : 9, (base - (tall ? 74 : flat ? 44 : h * .12)) / 470)
  // the stone stands in the split, as tall as there is room for
  const stone = Math.round(Math.max(334, base - (tall ? h * .11 : Math.max(6, h * .3))))
  return { L, w, h, tall, flat, crack: { x, y }, base, s, cx: w / 2, stone }
}
