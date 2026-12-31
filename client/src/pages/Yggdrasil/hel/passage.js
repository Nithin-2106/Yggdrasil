// Everything Helheim does over the hall: the crack running, the floor splitting,
// the fifth door rising, and the walk through it. It draws only while something
// is happening; with the gate shut the canvas is empty and nothing runs.
import { clamp, lerp, rng } from '../bifrost/art'
import { VH, VW, archPath } from '../hall/art'
import { AH, AW } from '../hall/layout'
import { BOARD, crackState, onFloor, place } from './place'
import { DH, DW, DY, drawBeam, drawDoor, drawFlake, drawHelWorld, drawPuff, drawStone } from './art'

const smooth = t => t * t * (3 - 2 * t), out = t => 1 - Math.pow(1 - clamp(t), 3)
const TIMES = { split: 900, rise: 2300, walk: 2300, shut: 1100 }

export function createGate(cv, { still, onLost }) {
  const g = cv.getContext('2d'); let P, k, door, slab, worlds = [], big = [], puff, flake, beam, q = 1, slow = 0, jobs = [], working = 0, raf = 0, dead = false, last = 0, hold = 0, want = 0, stage = 'idle', t0 = 0, from = 0, up = 0, open = 0, calm = false
  const r = rng(5), bits = Array.from({ length: 46 }, () => [r(), r(), r(), r()]), jag = Array.from({ length: 26 }, () => [r(), r()])
  function size() { P = place(); k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3e6 / (P.w * P.h))) * q; cv.width = Math.round(P.w * k); cv.height = Math.round(P.h * k)
  }
  const q0 = () => AH * 1.1 * P.s / VH
  // Its drawings are made one at a time while the crack is held, so none of
  // them stops the picture; finish() makes whatever is still missing.
  const free = list => list.forEach(c => { if (c) c.width = c.height = 0 })
  const plan = () => { jobs = [() => { puff ||= drawPuff(); flake ||= drawFlake(); beam ||= drawBeam() }]; if (!slab) jobs.push(() => { slab = drawStone(320, P.stone, Math.min(window.devicePixelRatio || 1, 2)) }); if (!door) jobs.push(() => { door = drawDoor(P.s * k) }, ...[0, 1, 2].map(n => () => { worlds[n] = drawHelWorld(q0() * k * 1.12, n) })) }
  const finish = () => { clearTimeout(working); working = 0; while (jobs.length) jobs.shift()() }
  const work = () => { working = 0; if (dead) return; jobs.shift()?.(); if (jobs.length) working = setTimeout(work, 90) }
  const forget = () => { free([slab, door, ...worlds, ...big]); slab = door = null; worlds = []; big = [] }
  function warm() { const q = Math.min(1.2, Math.max(P.w / VW, P.h / VH) * k), next = () => { if (dead || big.length > 2) return; big.push(drawHelWorld(q, big.length)); setTimeout(next, 40) }; setTimeout(next, 60) }
  function world(x, y, v, t, e) {
    const set = e > .12 && big.length > 2 ? big : worlds; set.forEach((c, n) => { const dep = [.2, .7, 1.3][n], q = v * (1 + (dep - .2) * e * .1); g.drawImage(c, x - VW * q / 2 + Math.sin(t * .2) * 5 * dep, y - VH * q / 2, VW * q, VH * q)
      if (n === 1) { g.globalAlpha = .5; for (let i = 0; i < 3; i++) { const X = ((i / 3 + t * .012) % 1 - .5) * 1100; g.drawImage(puff, x + (X - 300) * v, y + 190 * v, 620 * v, 170 * v) } g.globalAlpha = 1 } })
    for (const [a, b, c, d] of bits) { const u = (b + t * (.02 + c * .04)) % 1, z = (3 + c * 6) * v; g.globalAlpha = (.25 + .6 * d) * Math.sin(u * Math.PI); g.drawImage(flake, x + ((a - .5) * 640 + Math.sin(t * .6 + d * 9) * 26) * v - z, y + (u - .5) * 1000 * v - z, z * 2, z * 2) } g.globalAlpha = 1
  }
  // the split in the floor: boards broken off short, each at its own length
  function mouth(o) { const { L } = P, at = onFloor(L), H = L.floor - L.eye, zb = (P.base - L.eye) / H, n = Math.ceil(P.s * 215 / (BOARD * L.s * zb)), a = [], b = []
    const deep = P.s * 15 / H; for (let i = -n; i < n; i++) { const e = Math.pow(1 - Math.pow((i + .5) / n, 2), .55) * o, [j, m] = jag[(i + n) % jag.length], up = Math.max(1.005, zb - deep * e * (.5 + j * .9)), dn = zb + deep * e * (.7 + m * 1.5); for (const u of [.02, .3, .55, .8, .98]) { const v = (jag[(i + n + (u * 10 | 0)) % jag.length][1] - .5) * deep * .5 * e; a.push(at(i + u, Math.max(1.003, up + v))); b.push(at(i + u, dn + v)) } } return [a, b.reverse()] }
  const trace = p => { g.beginPath(); p.forEach(q => g.lineTo(...q)) }
  function render(now) {
    const t = still ? 6 : now / 1000, { w, h, s, base, cx } = P; let rise = 0, e = 0, veil = hold * .34, shake = 0
    const d = now - t0
    if (stage === 'opening') { open = Math.max(open, out(d / TIMES.split)); rise = smooth(clamp((d - 450) / (TIMES.rise - 450))); if (!still && rise > 0 && rise < 1) shake = 2.2 * (1 - rise) + .5; if (d >= TIMES.rise) { stage = 'open'; ready?.() } }
    if (stage === 'open' || stage === 'walk') { open = rise = 1 }
    if (stage === 'walk') e = smooth(clamp(d / TIMES.walk))
    if (stage === 'shut') { const u = clamp(d / TIMES.shut); rise = up * (1 - smooth(clamp(u * 1.5))); open = from * (1 - smooth(clamp(u * 1.6 - .5))); hold = Math.min(hold, 1 - u); shake = still ? 0 : 1.2 * (1 - u); if (u >= 1) { stage = 'idle'; open = 0; hold = want = 0 } }
    veil = Math.max(veil, open * (stage === 'stone' || !up && stage === 'shut' ? .6 : .8))
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); if (!puff || (stage === 'idle' && hold <= 0)) return
    const S = Math.exp(Math.log(Math.max(w / (AW * s), h / ((AH - AW * .3) * s)) * 1.7) * e), my = base - AH * s * .5, eye = lerp(my, h / 2, smooth(clamp(e * 1.9))), X = x => cx + (x - cx) * S, Y = y => eye + (y - my) * S
    const f0 = g.createRadialGradient(cx, my, 0, cx, my, Math.max(w, h) * .8); f0.addColorStop(0, `rgba(3,7,10,${veil})`); f0.addColorStop(1, `rgba(2,4,7,${Math.min(1, veil * 1.16)})`); g.fillStyle = f0; g.fillRect(0, 0, w, h)
    g.save(); if (shake) g.translate((Math.random() - .5) * shake * 2, (Math.random() - .5) * shake)
    if (open > 0) {
      const [a, b] = mouth(open), Q = p => p.map(([x, y]) => [X(x), Y(y)])
      // cold light standing up out of the split, behind the door
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = open * (stage === 'stone' ? .42 : 1 - .35 * rise) * (1 - e); for (const [q, z] of [[1, 1], [.62, .8], [1.5, .55]]) { const W = 560 * s * q * S, H = 680 * s * open * z * S; g.drawImage(beam, X(cx) - W / 2 + Math.sin(t * .4 + q * 5) * 10 * s, Y(base) - H, W, H) } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
      trace([...Q(a), ...Q(b)]); g.closePath(); const pit = g.createLinearGradient(0, Y(base - 17 * s), 0, Y(base + 20 * s)); pit.addColorStop(0, '#04070a'); pit.addColorStop(.45, '#1c3a44'); pit.addColorStop(1, '#8fc3cf'); g.fillStyle = pit; g.fill(); g.strokeStyle = 'rgba(150,126,98,.6)'; g.lineWidth = 1.3 * S; trace(Q(a)); g.stroke(); { const p = Q(b), d = 6 * P.S * S; trace([...p, ...p.map(([x, y]) => [x, y + d]).reverse()]); g.closePath(); g.fillStyle = '#17120f'; g.fill(); g.strokeStyle = 'rgba(176,148,112,.7)'; g.lineWidth = 1.3 * S; trace(p); g.stroke() }
      if (rise > 0) { const y = base + (1 - rise) * 480 * s
        g.save(); if (e < .02) { trace([[0, 0], [w, 0], [w, base], ...b.map(([x, q]) => [x, q - 2 * s]), [0, base]]); g.clip() }
        g.save(); g.translate(X(cx), Y(y)); g.scale(S * s, S * s); archPath(g, AW / 2 + 1, AH + 1); g.restore(); g.save(); g.clip()
        const kf = Math.max(w / VW, h / VH) * 1.05, near = q0() * S, v = e ? Math.pow(Math.pow(near, -10) + Math.pow(kf, -10), -.1) : near; world(X(cx), Y(y - AH * s * .5), v, t, e); const dark = 1 - clamp((rise - .55) / .45); if (dark) { g.fillStyle = `rgba(3,6,9,${dark})`; g.fillRect(0, 0, w, h) } g.restore()
        if (e < .97) g.drawImage(door, X(cx - DW / 2 * s), Y(y - DY * s), DW * s * S, DH * s * S); g.restore() }
      // mist pouring over the edge
      if (e < .6) for (let i = 0; i < 9; i++) { const [m, n, c] = bits[i], u = (m + t * (.03 + c * .03)) % 1, z = (90 + n * 90) * s * (.7 + u * .6); g.globalAlpha = Math.sin(u * Math.PI) * (stage === 'stone' ? .2 : .36) * open * (1 - e / .6); g.drawImage(puff, X(cx + (i / 8 - .5) * 420 * s * (1 + u * .35)) - z, Y(base + 10 * s) - z * .34 * S, z * 2 * S, z * .68 * S) } g.globalAlpha = 1
      if (stage !== 'walk') { g.globalCompositeOperation = 'lighter'; for (const [a1, b1, c, d1] of bits.slice(0, 26)) { const u = (b1 + t * (.05 + c * .08)) % 1, z = (2 + c * 4) * s; g.globalAlpha = (1 - u) * open * (.4 + .6 * d1); g.drawImage(flake, cx + (a1 - .5) * 430 * s + Math.sin(t + d1 * 9) * 18 - z, base - u * 420 * s - z, z * 2, z * 2) } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 }
    }
    g.restore()
  }
  let ready = null
  function frame(now) { if (dead) return; const wait = now - last, dt = Math.min(.05, wait / 1000); last = now; soften(wait); if (stage === 'stone') open = still ? .72 : Math.min(.72, open + dt * 1.1); if (stage === 'idle' || stage === 'stone') hold = clamp(hold + (want ? dt / 1.8 : -dt * 1.6)); render(now); crackState.reach = hold; raf = 0; if (stage === 'idle' && !want && hold <= 0) return; if (stage === 'stone' && hold >= 1 && open >= .72) calm = true; if (document.hidden || (stage === 'stone' && calm) || (still && (stage === 'open' || stage === 'stone'))) return; raf = requestAnimationFrame(frame) }
  // A device that can't keep up gets a softer picture
  function soften(wait) { slow = wait > 34 && wait < 400 ? slow + 1 : Math.max(0, slow - 1); if (slow < 10 || q < .5) return; slow = 0; q *= .75; size() }
  const wake = () => { if (raf || dead) return; last = performance.now(); raf = requestAnimationFrame(frame) }
  let resizing; const onSize = () => { clearTimeout(resizing); resizing = setTimeout(() => { if (P.w === window.innerWidth && P.h === window.innerHeight) return; forget(); size(); if (stage !== 'idle') { plan(); finish(); if (stage !== 'stone') warm() } calm = false; if (stage !== 'idle') wake() }, 120) }
  // The graphics chip was reset (a phone switching apps): the drawings are gone
  const onRestored = () => { puff = flake = beam = null; forget(); onLost() }
  cv.addEventListener('contextrestored', onRestored)
  window.addEventListener('resize', onSize); document.addEventListener('visibilitychange', wake); size()
  return {
    hold(v) { want = v ? 1 : 0; if (v && !working) { plan(); work() } wake() },
    /** The stone's face, for the form on it */
    slab() { plan(); while (!slab) jobs.shift()(); if (jobs.length && !working) working = setTimeout(work, 1200); return slab }, // (the rest once it has risen)
    stone() { stage = 'stone'; want = 1; if (still) hold = 1; calm = false; wake() },
    async open() { plan(); finish(); await new Promise(ok => { ready = ok; stage = 'opening'; t0 = performance.now() - (still ? TIMES.rise : 0); want = 1; hold = 1; wake() }); warm() },
    walk() { if (still) return 0; stage = 'walk'; t0 = performance.now(); wake(); return TIMES.walk },
    shut(now) { from = open; up = stage === 'open' || stage === 'opening' ? 1 : 0; want = 0; calm = false; if (now || still) { stage = 'idle'; hold = open = 0; crackState.reach = 0; wake(); return } stage = 'shut'; t0 = performance.now(); wake() },
    destroy() { dead = true; crackState.reach = 0; cancelAnimationFrame(raf); clearTimeout(working); clearTimeout(resizing); cv.removeEventListener('contextrestored', onRestored); forget(); free([puff, flake, beam]); window.removeEventListener('resize', onSize); document.removeEventListener('visibilitychange', wake) },
  }
}
