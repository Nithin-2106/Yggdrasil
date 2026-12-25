// The world round the voyage, drawn as SVG to the page's size, back to front:
// sky and sea, far mountains, the realm's landmark, and the cliffs that frame
// the fjord. Also the isles, and each realm's weather. Everything here is
// drawn from numbers and the palettes below; no title or list data goes in.

// sky, sea (top to bottom), northern lights, hills, moonlit edge, stone
export const PALETTE = {
  anime: { sky: ['#050a18', '#0c2133', '#1f4a52'], sea: ['#17404a', '#0e2c3a', '#091c2a', '#050d17'], lights: '#7DF2C4', hill: ['#12303d', '#0b202b'], edge: '#9fd9dc', stone: ['#2c4152', '#152534', '#0a141e'] },
  manga: { sky: ['#0d0810', '#29141b', '#7a3d24'], sea: ['#50301f', '#33201e', '#1f1417', '#0f0a0d'], lights: '#ff9b5c', hill: ['#40221f', '#251517'], edge: '#efc09a', stone: ['#4d3a35', '#2b1f1f', '#150e10'] },
  drama: { sky: ['#040a16', '#0a2140', '#22557f'], sea: ['#1a4a70', '#0e2f50', '#091d36', '#040c18'], lights: '#7cc7ff', hill: ['#153656', '#0c223a'], edge: '#a9d5f5', stone: ['#2f4460', '#17273c', '#0a1422'] },
  screen: { sky: ['#070616', '#1b1740', '#554b92'], sea: ['#3e3870', '#26214c', '#161333', '#090818'], lights: '#c3b3ff', hill: ['#2c275a', '#1a1638'], edge: '#cdc4f5', stone: ['#443f66', '#241f41', '#110e24'] },
}

export const PHONE = 620

// The same numbers every time, so nothing moves when the page is drawn again
const random = seed => () => {
  seed = seed + 0x6D2B79F5 | 0
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}
const f1 = n => n.toFixed(1)
const stops = (colors, at) => colors.map((c, i) => `<stop offset="${at[i]}" stop-color="${c}"/>`).join('')
const fade = (id, color, list) => `<${id}>${list.map(([at, o]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${o}"/>`).join('')}</${id.split(' ')[0]}>`
const mix = (a, b, k) => `color-mix(in srgb,${a} ${k}%,${b})`

// ── The realm's landmark on the horizon ──────────────────────────────────────
const LANDMARK = {
  // the elves' towers
  anime(e, s) {
    let o = ''
    for (const [x, w, h] of [[-92, 9, 34], [-70, 12, 58], [-46, 10, 42], [-24, 15, 84], [2, 20, 118], [26, 13, 72], [46, 15, 92], [70, 9, 48], [90, 11, 60], [110, 8, 32]]) {
      o += `<path d="M${x - w / 2} 0V${-h}L${x} ${-h - w * 2.5}L${x + w / 2} ${-h}V0Z" fill="${s}" stroke="${e}" stroke-width=".8"/><path d="M${x - w / 2 - 2} ${-h + 7}h${w + 4}" stroke="${e}" stroke-width="1.2"/>`
      for (let y = -h + 15; y < -8; y += 17) o += `<path d="M${x - 1.3} ${y}h2.6v5h-2.6z" fill="#ffd98a"/>`
    }
    return `${o}<path d="M8 -62Q24 -78 40 -62M-20 -48Q-10 -60 -4 -48" fill="none" stroke="${e}" stroke-width="2"/>`
  },
  // the hall of the slain, shields along its eaves and its doors open
  manga(e, s) {
    let o = `<path d="M-20 -78L-60 -330H60L20 -78Z" fill="url(#sm-hall)"/><path d="M-112 0V-30L-128 -26L-98 -72Q0 -84 98 -72L128 -26L112 -30V0Z" fill="${s}" stroke="${e}"/><path d="M-44 0V-46L0 -112L44 -46V0Z" fill="${s}" stroke="${e}" stroke-width="1.2"/><path d="M-50 -38L0 -114L50 -38M0 -114L-9 -126M0 -114L9 -126M-98 -72L-108 -84M98 -72L108 -84" fill="none" stroke="#e7b566" stroke-width="2.2" stroke-linecap="round"/><path d="M-13 0V-28Q0 -44 13 -28V0Z" fill="#ffc861"/><circle cy="-66" r="8" fill="none" stroke="#ffc861" stroke-width="1.6"/><path d="M-8 -66H8M0 -74V-58" stroke="#ffc861" stroke-width="1.2"/>`
    for (let x = -104; x <= 104; x += 13) if (Math.abs(x) > 48) o += `<circle cx="${x}" cy="-28" r="4.5" fill="${x / 13 & 1 ? '#a8483c' : '#d8b265'}" stroke="#150d0c"/><path d="M${x - 1.5} -15h3v6h-3z" fill="#ffc861" opacity=".8"/>`
    return o
  },
  // a harbour town under the rainbow bridge
  drama(e, s) {
    let o = ''
    for (const [c, k] of [['#ff8a7a', 0], ['#ffd27a', 5], ['#8ff0c0', 10], ['#7cc7ff', 15], ['#b9a6ff', 20]]) o += `<path d="M46 -14C70 ${-190 + k} 200 ${-290 + k} 420 ${-300 + k}" fill="none" stroke="${c}" stroke-width="5" opacity=".34" mask="url(#sm-fade)"/>`
    for (const [x, w, h] of [[-112, 28, 17], [-80, 24, 22], [-50, 30, 19], [84, 28, 20], [114, 24, 16]]) o += `<path d="M${x - w / 2} 0V${-h}L${x - w / 2 - 4} ${-h + 2}L${x} ${-h - w * .75}L${x + w / 2 + 4} ${-h + 2}L${x + w / 2} ${-h}V0Z" fill="${s}" stroke="${e}" stroke-width=".9"/><path d="M${x - 6} ${-h + 6}h4v5h-4zM${x + 3} ${-h + 6}h4v5h-4z" fill="#ffd98a"/>`
    return `${o}<path d="M-24 0V-28L-31 -25L-15 -52V-62L-21 -60L0 -100L21 -60L15 -62V-52L31 -25L24 -28V0Z" fill="${s}" stroke="${e}"/><path d="M0 -100V-112M-15 -52L-24 -58M15 -52L24 -58" stroke="${e}" stroke-width="1.8"/><path d="M-6 0V-14Q0 -22 6 -14V0Z" fill="#ffd98a"/><circle cy="-46" r="4" fill="#ffd98a"/>`
  },
  // the giants' fortress of ice
  screen(e, s) {
    let o = ''
    for (const [x, w, h, l] of [[-104, 26, 44, -8], [-74, 30, 84, -9], [-36, 34, 120, -5], [4, 42, 158, 3], [44, 32, 110, 7], [78, 30, 72, 10], [106, 22, 38, 9]]) o += `<path d="M${x - w / 2} 0L${x - w * .34 + l * .6} ${-h * .72}L${x + l} ${-h}L${x + w * .36 + l * .6} ${-h * .66}L${x + w / 2} 0Z" fill="${s}" stroke="${e}"/><path d="M${x + l} ${-h}L${x + l * .4 + 2} ${-h * .5}L${x} 0H${x + w / 2}L${x + w * .36 + l * .6} ${-h * .66}Z" fill="${e}" opacity=".26"/>`
    return `${o}<path d="M-9 0V-24Q4 -46 17 -24V0Z" fill="#dff0ff" opacity=".85"/><ellipse cx="4" cy="-16" rx="40" ry="34" fill="url(#sm-ice)"/>`
  },
}

// ── Sky, moon and sea ────────────────────────────────────────────────────────
// Jörmungandr, asleep under the voyage: a tapering body, ribbed and finned
function serpent(W, H, hz, phone, color) {
  const y0 = hz + (phone ? 120 : 210), y1 = H - (phone ? 330 : 250)
  if (y1 - y0 < 260) return ''
  // More bends in a longer sea, so the body keeps its shape
  const rows = Math.max(1, (y1 - y0) / (phone ? 1250 : 900))
  const at = t => [W / 2 + Math.sin(t * (phone ? 13 : 6.7) * rows + .5) * W * (phone ? .47 : .44), y0 + (y1 - y0) * t + Math.cos(t * (phone ? 26 : 14.8) * rows) * 18]
  const N = Math.min(700, Math.round((phone ? 260 : 200) * rows)), left = [], right = [], step = .4 / N
  let ribs = '', fins = ''
  for (let i = 0; i <= N; i++) {
    const t = i / N, [x, y] = at(t), [x2, y2] = at(t + step), a = Math.atan2(y2 - y, x2 - x)
    const w = (phone ? 20 : 36) * Math.min(1, t * 3.2 * rows) * (t > .9 ? 1 - (t - .9) * (phone ? 9.9 : 4.2) : 1), nx = -Math.sin(a), ny = Math.cos(a), c = Math.cos(a), s = Math.sin(a)
    left.push(`${f1(x + nx * w)} ${f1(y + ny * w)}`)
    right.unshift(`${f1(x - nx * w)} ${f1(y - ny * w)}`)
    if (i % 2 && t > .05) ribs += `M${f1(x + nx * w * .9)} ${f1(y + ny * w * .9)}Q${f1(x + c * 9)} ${f1(y + s * 9)} ${f1(x - nx * w * .9)} ${f1(y - ny * w * .9)}`
    if (i % 6 === 0 && t > .12 && t < .95) fins += `M${f1(x - nx * w)} ${f1(y - ny * w)}l${f1(-nx * 13 - c * 11)} ${f1(-ny * 13 - s * 11)}l${f1(c * 20)} ${f1(s * 20)}Z`
  }
  const [hx, hy] = at(1), [px, py] = at(1 - 2 / N), turn = Math.atan2(hy - py, hx - px) * 180 / Math.PI, flip = Math.abs(turn) > 90 ? -1.1 : 1.1
  const head = phone ? '' : `<g transform="translate(${f1(hx)} ${f1(hy)}) rotate(${f1(turn)}) scale(1.1 ${flip})"><path d="M-22 -30C4 -46 34 -34 52 -18L100 -8L104 2L84 5L98 14L60 24C34 36 2 38 -22 28L-6 0Z" fill="${color}" opacity=".13"/><path d="M-6 -36L-34 -58L10 -40M10 -38L-6 -64L30 -34" fill="${color}" opacity=".1"/><path d="M30 -13Q40 -20 50 -10" fill="none" stroke="#ffd98a" stroke-width="2.6" stroke-linecap="round" opacity=".55"/><circle cx="90" cy="-4" r="2" fill="${color}" opacity=".3"/></g>`
  return `<g fill="${color}" opacity=".085"><path d="M${[...left, ...right].join('L')}Z"/><path d="${fins}"/></g><path d="${ribs}" fill="none" stroke="${color}" stroke-width="1.3" opacity=".09"/>${head}`
}

/** hz: how far down the horizon lies; top: the height the realm's bar covers */
export function drawSky(realm, W, H, hz, top) {
  const Q = PALETTE[realm], E = Q.edge, phone = W < PHONE, narrow = !phone && W < 1100, r = random(11)
  const mx = W * (phone ? .76 : narrow ? .9 : .78), my = top + (phone ? 272 : narrow ? 74 : 150), mr = phone ? 27 : narrow ? 32 : 44
  let stars = '', lights = '', waves = '', glitter = ''
  for (let i = 0; i < W / 8; i++) stars += `<circle cx="${f1(r() * W)}" cy="${f1(r() ** 1.3 * hz * .8)}" r="${f1(.4 + r() ** 3 * 1.7)}" opacity="${f1(.3 + r() * .65)}"/>`
  for (let x = -60; x < W * .8; x += 4) for (const [base, sway, q] of [[top + 150, 42, 1], [top + 104, 26, .6]]) {
    const y = base + Math.sin(x / 140 + base - top) * sway + Math.sin(x / 45) * 8, h = 70 + r() * 90, dim = Math.min(1, (W * .8 - x) / (W * .35))
    lights += `<rect x="${x}" y="${f1(y - h)}" width="${f1(6 + r() * 5)}" height="${f1(h + 12)}" fill="url(#sm-au)" opacity="${(q * dim * (.22 + r() * .5)).toFixed(2)}"/>`
  }
  for (let i = 0; i < Math.min(700, H / 6); i++) {
    const y = hz + 8 + (H - hz) * r() ** 1.15, k = (y - hz) / (H - hz), w = 14 + k * 70 * r() + r() * 26
    waves += `<path d="M${f1(r() * W)} ${f1(y)}q${f1(w / 4)} -${f1(1 + k * 2)} ${f1(w / 2)} 0t${f1(w / 2)} 0" opacity="${(.06 + r() * .15).toFixed(2)}"/>`
  }
  for (let i = 0; i < 70; i++) {
    const k = i / 70, w = (8 + k * 62) * (.35 + r())
    glitter += `<path d="M${f1(mx - w / 2 + (r() - .5) * (24 + k * 120))} ${f1(hz + 3 + i * 5.4)}h${f1(w)}" opacity="${(.62 * (1 - k) ** 1.3).toFixed(2)}"/>`
  }
  return `<defs><linearGradient id="sm-sk" x2="0" y2="1">${stops(Q.sky, [0, .55, 1])}</linearGradient><linearGradient id="sm-se" x2="0" y2="1">${stops(Q.sea, [0, .1, .42, 1])}</linearGradient>${fade('radialGradient id="sm-mo"', '#f5f0da', [[.2, .5], [.45, .14], [1, 0]])}<radialGradient id="sm-ms" cx=".38" cy=".35"><stop stop-color="#fffbe9"/><stop offset="1" stop-color="#d9cfab"/></radialGradient><linearGradient id="sm-au" x2="0" y2="1"><stop stop-color="${Q.lights}" stop-opacity="0"/><stop offset=".8" stop-color="${Q.lights}" stop-opacity=".36"/><stop offset=".94" stop-color="#f2fff9" stop-opacity=".26"/><stop offset="1" stop-color="${Q.lights}" stop-opacity="0"/></linearGradient>${fade('radialGradient id="sm-ml"', '#fff3cf', [[0, .26], [1, 0]])}</defs>`
    + `<rect width="${W}" height="${hz}" fill="url(#sm-sk)"/><g fill="#eef5ff">${stars}</g>${lights}<circle cx="${mx}" cy="${my}" r="${mr * 4.6}" fill="url(#sm-mo)"/><circle cx="${mx}" cy="${my}" r="${mr * 1.9}" fill="none" stroke="#f4efd8" opacity=".12"/><circle cx="${mx}" cy="${my}" r="${mr}" fill="url(#sm-ms)"/><g fill="#c9be97" opacity=".5"><ellipse cx="${mx - mr * .3}" cy="${my - mr * .25}" rx="${mr * .24}" ry="${mr * .2}"/><circle cx="${mx + mr * .35}" cy="${my + mr * .2}" r="${mr * .16}"/><circle cx="${mx + mr * .1}" cy="${my - mr * .55}" r="${mr * .09}"/><ellipse cx="${mx - mr * .1}" cy="${my + mr * .5}" rx="${mr * .2}" ry="${mr * .12}"/></g>`
    + `<rect y="${hz}" width="${W}" height="${H - hz}" fill="url(#sm-se)"/><ellipse cx="${mx}" cy="${hz + 130}" rx="${phone ? 120 : 240}" ry="230" fill="url(#sm-ml)"/>${serpent(W, H, hz, phone, E)}<g stroke="#fff0c9" stroke-width="1.7" stroke-linecap="round">${glitter}</g><g fill="none" stroke="${E}" stroke-width="1.2" stroke-linecap="round">${waves}</g>`
}

// ── The land, in three layers ────────────────────────────────────────────────
// Every peak has a moonlit side, a shaded one and (far off) snow
function peaks(seed, W, hz, step, low, high, color, lit, snow) {
  const r = random(seed), at = []
  for (let x = -step; x < W + step; x += step * (.7 + r() * .6)) at.push([x, low + r() * (high - low)])
  return at.sort((a, b) => b[1] - a[1]).map(([x, h]) => {
    const w = h * (.95 + r() * .45), j = () => (r() - .5) * w * .1, top = hz - h
    const ridge = [[x, top], [x + w * .05 + j(), top + h * .28], [x - w * .04 + j(), top + h * .5], [x + w * .09 + j(), top + h * .76], [x + w * .03, hz + 2]].map(p => p.map(f1).join(' ')).join('L')
    return `<path d="M${f1(x)} ${f1(top)}L${f1(x - w * .22 + j() * .5)} ${f1(top + h * .3)}L${f1(x - w * .5 + j())} ${f1(top + h * .62)}L${f1(x - w * .85)} ${hz + 2}H${f1(x + w * .85)}L${f1(x + w * .45 + j())} ${f1(top + h * .55)}L${f1(x + w * .2 + j() * .5)} ${f1(top + h * .26)}Z" fill="${color}"/><path d="M${ridge}H${f1(x + w * .85)}L${f1(x + w * .45)} ${f1(top + h * .55)}L${f1(x + w * .2)} ${f1(top + h * .26)}Z" fill="${lit}" opacity=".5"/>`
      + (snow ? `<path d="M${f1(x)} ${f1(top)}L${f1(x - w * .2)} ${f1(top + h * .28)}L${f1(x - w * .12)} ${f1(top + h * .24)}L${f1(x - w * .08)} ${f1(top + h * .34)}L${f1(x)} ${f1(top + h * .25)}L${f1(x + w * .06)} ${f1(top + h * .36)}L${f1(x + w * .12)} ${f1(top + h * .24)}L${f1(x + w * .2)} ${f1(top + h * .28)}Z" fill="#eef4ff" opacity="${snow}"/>` : '')
  }).join('')
}

function cliff(right, W, pageW, hz, phone, Q) {
  const r = random(right ? 61 : 37), cw = phone ? 58 : Math.min(230, pageW * .16), ch = phone ? 150 : 236, foot = hz + (phone ? 22 : 46), at = []
  const X = v => (right ? W - v : v)
  for (let i = 0; i <= 9; i++) {
    const u = i / 9
    at.push([cw * (1 - u * u * .92) + (i % 9 ? (r() - .5) * cw * .13 : 0), foot - ch * (1 - (1 - u) ** 1.5) - (i % 2) * 7])
  }
  const line = at.map(([x, y]) => `${f1(X(x))} ${f1(y)}`).join('L')
  let pines = '', cracks = ''
  at.forEach(([x, y], i) => {
    if (i > 1) for (let n = 0; n < (phone ? 2 : 3); n++) {
      const o = X(Math.max(0, x - 3 - n * 9)), h = (phone ? 13 : 20) + r() * (phone ? 12 : 22), b = y + 4
      for (const [a, up] of [[.26, 0], [.36, .3], [.44, .55]]) pines += `M${f1(o - h * a)} ${f1(b)}L${f1(o)} ${f1(b - h * (1 - up))}L${f1(o + h * a)} ${f1(b)}Z`
    }
    if (i && i < 8) cracks += `M${f1(X(x * .94))} ${f1(y + 10)}L${f1(X(x * .8))} ${f1(y + 34 + r() * 20)}L${f1(X(x * .86))} ${f1(y + 58 + r() * 26)}`
  })
  const toe = []
  for (let i = 0; i <= 8; i++) toe.push(`${f1(X(cw * (i / 8)))} ${f1(foot + 4 + (i % 2) * 6 + r() * 5)}`)
  const foam = `M${f1(X(cw * 1.06))} ${foot}Q${f1(X(cw * .8))} ${foot + 13} ${f1(X(cw * .52))} ${foot + 11}T${X(0)} ${foot + 16}M${f1(X(cw * 1.18))} ${foot + 8}Q${f1(X(cw * .86))} ${foot + 22} ${f1(X(cw * .4))} ${foot + 21}`
  // The waterfall down the left one
  const fx = cw * .36, fy = hz - ch * .52, fb = hz + (phone ? 18 : 38)
  const water = right ? '' : `<path d="M${f1(fx - 4)} ${f1(fy)}C${f1(fx - 6)} ${f1(fy + 40)} ${f1(fx - 3)} ${hz - 40} ${f1(fx - 7)} ${fb}H${f1(fx + 9)}C${f1(fx + 5)} ${hz - 40} ${f1(fx + 7)} ${f1(fy + 40)} ${f1(fx + 4)} ${f1(fy)}Z" fill="#e6f3f6" opacity=".62"/><ellipse cx="${f1(fx)}" cy="${fb}" rx="${phone ? 17 : 30}" ry="${phone ? 6 : 9}" fill="#e6f3f6" opacity=".4"/>`
  return {
    svg: `<path d="${foam}" fill="none" stroke="${Q.edge}" stroke-width="1.5" stroke-linecap="round" opacity=".45"/><path d="M${toe.join('L')}L${line}L${X(0)} ${hz - ch}Z" fill="${mix(Q.stone[2], Q.hill[1], 55)}"/><path d="${cracks}" fill="none" stroke="${Q.edge}" opacity=".2"/><path d="${pines}" fill="${Q.stone[2]}"/><path d="M${line}" fill="none" stroke="${Q.edge}" stroke-width="1.3" opacity=".5"/>${water}`,
    fall: { left: fx - 5, top: fy, width: phone ? 8 : 12, height: fb - 1 - fy },
  }
}

/** Each layer runs a little past both sides, so it can shift with the pointer. */
export function drawLand(realm, pageW, hz) {
  const Q = PALETTE[realm], phone = pageW < PHONE, over = pageW * .04, W = pageW + over * 2, k = phone ? .62 : 1, r = random(29)
  const lx = over + pageW * (phone ? .3 : .25)
  const left = cliff(false, W, pageW, hz, phone, Q), right = cliff(true, W, pageW, hz, phone, Q)
  const glints = Array.from({ length: phone ? 9 : 16 }, (_, i) => {
    const x = lx + (r() - .5) * 250 * k, w = (8 + r() * 30) * k
    return `<path d="M${f1(x - w / 2)} ${hz + 5 + i * 4.5}h${f1(w)}" stroke="#ffd98a" stroke-width="1.6" stroke-linecap="round" opacity="${(.5 - i * .028).toFixed(2)}"/>`
  }).join('')
  return {
    over, width: W, height: hz + 140,
    far: peaks(5, W, hz, phone ? 84 : 150, phone ? 44 : 50, phone ? 76 : 100, mix(Q.hill[0], Q.sky[2], 62), mix(Q.edge, Q.hill[0], 38), .42),
    mid: `<defs>${fade('linearGradient id="sm-hall" x2="0" y2="1"', '#ffc861', [[0, 0], [1, .34]])}${fade('radialGradient id="sm-ice"', '#dff0ff', [[0, .5], [1, 0]])}${fade('linearGradient id="sm-fg"', '#fff', [[0, 1], [.8, 0]])}<mask id="sm-fade" maskUnits="userSpaceOnUse" x="0" y="-320" width="440" height="330"><rect x="30" y="-320" width="400" height="330" fill="url(#sm-fg)"/></mask>${fade('radialGradient id="sm-lg"', '#ffd98a', [[0, .3], [1, 0]])}</defs>`
      + peaks(23, W, hz, phone ? 70 : 120, 18, phone ? 40 : 52, Q.hill[0], mix(Q.edge, Q.hill[0], 24), 0)
      + `<ellipse cx="${lx}" cy="${hz - 20}" rx="${190 * k}" ry="${70 * k}" fill="url(#sm-lg)"/><path d="M${lx - 190 * k} ${hz + 2}Q${lx - 120 * k} ${hz - 20 * k} ${lx} ${hz - 20 * k}T${lx + 190 * k} ${hz + 2}Z" fill="${Q.hill[1]}" stroke="${Q.edge}" stroke-opacity=".4"/><g transform="translate(${lx} ${hz - 13 * k}) scale(${k})">${LANDMARK[realm](mix(Q.edge, Q.hill[1], 72), Q.hill[1])}</g>${glints}`,
    near: left.svg + right.svg,
    fall: { ...left.fall, left: left.fall.left - over },
  }
}

// ── An isle ──────────────────────────────────────────────────────────────────
// A dark mass with a moonlit edge and its shape in the water. kind: 0 pines,
// 1 standing stones, 2 a hut with its lights on, 3 a pier, 4 bare rock.
/** lit: a torch burns; flag: it is in your plan */
export function drawIsle({ seed, width, pad, kind, lit, flag }) {
  const r = random(seed * 97 + 5), W = width + pad, n = 11, at = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, h = Math.min(1, Math.sin(u * Math.PI) * 1.75), inner = i % n
    at.push([u * W + (inner ? (r() - .5) * 7 : 0), 44 - h * 27 - (inner ? r() * 8 : 0)])
  }
  const top = `M${at.map(p => p.map(f1).join(' ')).join('L')}`
  let growth = '', lights = '', cracks = ''
  const grove = (right, count) => {
    for (let k = 0; k < count; k++) {
      const o = 9 + k * 9 + r() * 4, x = right ? W - o : o, b = 36 - k * 6, h = 17 + r() * 15
      growth += `<path d="M${f1(x - 5)} ${b}L${f1(x)} ${f1(b - h)}L${f1(x + 5)} ${b}ZM${f1(x - 7)} ${b + 5}L${f1(x)} ${f1(b + 5 - h * .62)}L${f1(x + 7)} ${b + 5}Z"/>`
    }
  }
  if (kind === 0) { grove(false, 2 + (r() * 2 | 0)); grove(true, 2) }
  else if (kind === 1) {
    grove(true, 2)
    for (const [x, h, q] of [[13, 25, 4], [24, 34, 4.5], [36, 20, 4]]) growth += `<path d="M${x - q} 40L${x - q + 1} ${36 - h}Q${x} ${31 - h} ${x + q - 1} ${36 - h}L${x + q} 40Z" fill="var(--stone)" stroke="var(--edge)" stroke-width=".7"/>`
  } else if (kind === 2) {
    grove(true, 2)
    growth += '<g transform="translate(-3 -9)" fill="var(--stone)"><path d="M5 24L20 9L35 24L31 24V38H9V24Z"/><path d="M4 25L20 9L36 25M20 9L17 5M20 9L23 5" fill="none" stroke="var(--edge)" stroke-width="1.3"/></g>'
    lights = '<path transform="translate(-3 -9)" d="M13 28h4v5h-4zM22 28h4v5h-4z" fill="#ffc861"/>'
  } else if (kind === 3) {
    grove(false, 3)
    growth += `<path d="M${W - 26} 43H${W + 16}M${W - 14} 43V52M${W} 43V53M${W + 13} 41V53" stroke="var(--edge)" stroke-width="2" fill="none"/>`
  }
  for (let i = 2; i < n; i += 2) cracks += `M${f1(at[i][0])} ${f1(at[i][1])}l${f1((r() - .5) * 14)} ${f1(9 + r() * 7)}l${f1((r() - .5) * 12)} ${f1(8 + r() * 5)}`
  const torch = lit ? `<g transform="translate(${f1(W - pad * .62)} 14)"><ellipse cy="-6" rx="26" ry="24" fill="url(#sm-glow)"/><path d="M-1.5 0V12H1.5V0" fill="#05090f"/><g class="sm-fire"><path d="M0 -19C6 -10 7 -6 4 0H-4C-7 -6 -4 -10 0 -19Z" fill="#ffc861"/><path d="M0 -10C3 -5 3 -3 2 0H-2C-3 -3 -2 -5 0 -10Z" fill="#fff6d8"/></g><path d="M-6 0H6L4 5H-4Z" fill="#05090f"/></g>` : ''
  const banner = flag ? `<g transform="translate(${f1(W - pad * .55)} 20)"><path d="M0 6V-30" stroke="#0a0f17" stroke-width="2.4"/><path d="M1 -30Q10 -34 21 -29L16 -23L21 -17Q10 -21 1 -17Z" fill="#b9a6ff" stroke="#ece5ff" stroke-width=".7"/></g>` : ''
  return { width: W, svg: `<path d="${top}Z" transform="translate(0 65.5) scale(1 -.45)" fill="url(#sm-shade)"/><g fill="var(--dark)">${growth}</g>${lights}<path d="${top}Q${W * .75} 49 ${W / 2} 47T0 44Z" fill="url(#sm-stone)"/><path d="${cracks}" fill="none" stroke="#050b12" stroke-width="1.2" opacity=".7"/><path d="${top}" fill="none" stroke="${lit ? '#d8b265' : 'var(--edge)'}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-9 45Q${W / 4} 52 ${W / 2} 49T${W + 9} 45M${W * .12} 53Q${W * .5} 58 ${W * .86} 53" fill="none" stroke="#bfe6e6" stroke-width="1.3" stroke-linecap="round" opacity=".5"/>${banner}${torch}` }
}

/** The gradients the isles use, once for the whole map. */
export const isleDefs = realm => `${fade('radialGradient id="sm-glow"', '#ffc861', [[0, .55], [1, 0]])}<linearGradient id="sm-stone" x2="0" y2="1">${stops(PALETTE[realm].stone, [0, .55, 1])}</linearGradient>${fade('linearGradient id="sm-shade" x2="0" y2="1"', '#02070c', [[0, 0], [1, .65]])}`

/** What fills open water at the end of the last row: a compass, or on a phone the serpent's back. */
export function drawOpenWater(realm, phone) {
  const Q = PALETTE[realm]
  if (!phone) return `<g fill="none" stroke="var(--edge)" opacity=".42"><circle r="62"/><circle r="56" stroke-dasharray="1 7" stroke-width="3"/>${[45, 0].map(o => [0, 90, 180, 270].map(a => `<path transform="rotate(${a + o})" d="M0 ${o ? -48 : -82}L${o ? 6 : 9} ${o ? -10 : -12}L0 0L${o ? -6 : -9} ${o ? -10 : -12}ZM0 ${o ? -48 : -82}V0" fill="var(--dark)"/>`).join('')).join('')}<circle r="5" fill="var(--edge)"/></g>`
  return `<g transform="scale(.9)" opacity=".85"><g fill="${Q.stone[0]}" stroke="${Q.edge}" stroke-width="1.2"><path d="M-62 22C-58 -4 -34 -4 -30 22H-39C-41 8 -51 8 -53 22Z"/><path d="M-22 22C-18 -16 14 -16 18 22H7C5 -3 -9 -3 -11 22Z"/><path d="M27 22C27 0 30 -22 44 -32C52 -37 64 -33 72 -25L60 -22L68 -18C60 -16 54 -19 50 -21C42 -12 40 4 40 22Z"/></g><circle cx="55" cy="-28" r="1.8" fill="#ffd98a"/><path d="M-70 23Q-46 28 -20 23T24 23T50 23M-50 31Q-20 35 8 31T44 31" fill="none" stroke="${Q.edge}" stroke-width="1.2" opacity=".6"/></g>`
}

// ── Weather ──────────────────────────────────────────────────────────────────
const AIR = {
  anime: { colors: ['#c8ffe9', '#ffe9a8'], rise: -.12, sway: .45, size: 15, pulse: 900 },  // fireflies
  manga: { colors: ['#ffb45c', '#ff7a45'], rise: -.65, sway: .35, size: 9, pulse: 300 },   // embers
  drama: { rain: true },
  screen: { colors: ['#ffffff', '#e6deff'], rise: .7, sway: .45, size: 6, still: .65 },    // snow
}

/** Runs the realm's weather on a canvas over the window; returns what stops it. */
export function runWeather(canvas, realm) {
  const c = canvas.getContext('2d')
  if (!c) return () => {}
  const air = AIR[realm]
  let W, H, bits = [], frame = 0, last = 0, wait = 22
  const glow = (air.colors || []).map(color => {
    const dot = document.createElement('canvas')
    dot.width = dot.height = 32
    const x = dot.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, '#fff'); g.addColorStop(.22, color); g.addColorStop(1, `${color}00`)
    x.fillStyle = g
    x.fillRect(0, 0, 32, 32)
    return dot
  })
  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight
    if (w === W && h <= H) return // a phone's address bar coming and going
    W = canvas.width = w
    H = canvas.height = h
    wait = W < PHONE ? 30 : 22
    const count = (W < PHONE ? 20 : 44) * (air.rain ? 1.6 : 1) | 0
    bits = Array.from({ length: count }, () => ({ x: Math.random() * W, y: Math.random() * H, s: .4 + Math.random() * .6, p: Math.random() * 6.3, i: Math.random() < .65 ? 0 : 1 }))
  }
  const draw = t => {
    frame = requestAnimationFrame(draw)
    if (t - last < wait) return
    const d = Math.min(3, (t - last) / 16.7)
    last = t
    c.clearRect(0, 0, W, H)
    for (const b of bits) {
      if (air.rain) {
        b.y += 6 * b.s * d; b.x -= 1.5 * b.s * d
        c.strokeStyle = `rgba(191,224,255,${.2 * b.s})`
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + 3.5 * b.s, b.y - 15 * b.s); c.stroke()
      } else {
        b.y += air.rise * b.s * d; b.x += Math.sin(t / 1400 + b.p) * air.sway * d
        const z = air.size * b.s
        c.globalAlpha = air.still ? air.still * b.s : .35 + .45 * Math.sin(t / air.pulse + b.p) ** 2
        c.drawImage(glow[b.i], b.x - z / 2, b.y - z / 2, z, z)
      }
      if (b.y > H + 16) { b.y = -14; b.x = Math.random() * W * 1.1 }
      if (b.y < -16) b.y = H + 14
      if (b.x < -16) b.x = W + 14
      if (b.x > W + 20) b.x = -14
    }
    c.globalAlpha = 1
  }
  fit()
  window.addEventListener('resize', fit)
  frame = requestAnimationFrame(draw)
  return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', fit) }
}
