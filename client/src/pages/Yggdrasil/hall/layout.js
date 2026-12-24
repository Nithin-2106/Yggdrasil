// Where the four doors stand in the hall, for a screen of this size: in a row,
// or two by two on upright screens.
// a door: AW wide, AH tall to the crown of its arch, in a frame JAMB thick
export const AW = 176, AH = 322, JAMB = 34, SPRING = AH - AW / 2

export function layout(w, h) {
  const tall = w / h < .95, flat = !tall && h <= 520
  const s = tall ? Math.min(w / 560, (h - 200) / 950) : flat ? h / 610 : Math.min(h / 900, w / 1250)
  const cx = w / 2, half = w / 2 / s, doors = []
  let floor, gallery = 0, eye
  if (tall) {
    const p = Math.min(w / 4, 200 * s), lab = Math.max(64, 84 * s), spare = Math.max(0, h - 60 - 2 * lab - 2 * (AH + 152) * s)
    floor = h - lab - spare * .42; gallery = floor - (AH + 152) * s - lab
    for (let i = 0; i < 4; i++) doors.push({ x: cx + (i % 2 ? p : -p), y: i < 2 ? gallery : floor })
    eye = floor - 120 * s
  } else {
    const p = Math.min(296, (half * 2 - 90) / 4) * s
    floor = h * (flat ? .765 : .735); eye = floor - 92 * s
    for (let i = 0; i < 4; i++) doors.push({ x: cx + (i - 1.5) * p, y: floor })
  }
  return { w, h, s, cx, half, tall, flat, floor, gallery, eye, doors }
}

// The button over each door: from its gable down to the name under it
export function doorBoxes(L) {
  const { s, tall, flat, doors, w } = L, width = tall ? Math.min(w / 2 - 8, 250 * s) : doors[1].x - doors[0].x - 10
  return doors.map(d => {
    const top = d.y - (AH + 125) * s
    return { left: d.x - width / 2, top, width, paddingTop: d.y - top + (tall || flat ? 8 : 16 * s) }
  })
}
