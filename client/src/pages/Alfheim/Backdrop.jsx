import { memo, useEffect, useRef } from 'react'
import { onTheMove } from '../../utils/moving'

// Living, code-drawn sky behind the whole realm (no photo or painting):
//   1. night gradient and a moon with a breathing halo
//   2. aurora curtains rippling across the sky
//   3. a vegvisir rune-wheel turning far behind everything
//   4. a canvas of twinkling stars, shooting stars and rising motes of light
//   5. layered silhouettes: far peaks, the elven city's spires (with lit
//      windows that flicker), and a near forest, each drifting at its own pace
//   6. mist rolling through, and a vignette
// Every layer animates only transform/opacity in CSS (the canvas is one
// layer), with no blend modes, live blur or scroll-linked work, so scrolling
// stays smooth.

const W = 1600, H = 420

// Small seeded RNG so the landscape is the same on every visit
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function peaks(seed, base, amp, step) {
  const r = rng(seed)
  let d = `M0 ${H} L0 ${base - r() * amp}`
  for (let x = step; x <= W + step; x += step) {
    const jitter = (r() - 0.5) * step * 0.6
    d += ` L${Math.min(W, x + jitter).toFixed(0)} ${(base - r() * amp).toFixed(0)}`
  }
  return d + ` L${W} ${H} Z`
}

function hills(seed, base, amp, step) {
  const r = rng(seed)
  let y = base - r() * amp
  let d = `M0 ${H} L0 ${y.toFixed(0)}`
  for (let x = step; x <= W + step; x += step) {
    const ny = base - r() * amp
    d += ` Q${(x - step / 2).toFixed(0)} ${(Math.min(y, ny) - amp * 0.35).toFixed(0)} ${x} ${ny.toFixed(0)}`
    y = ny
  }
  return d + ` L${W} ${H} Z`
}

// Elven spires: slim towers with long pointed roofs, a few with a side turret
const SPIRES = [
  // x, width, height (from ground), turret
  [985, 18, 150, false], [1030, 26, 215, true], [1082, 34, 300, true], [1128, 22, 190, false],
  [1165, 30, 250, true], [1212, 16, 140, false], [1250, 20, 175, false],
  [255, 14, 110, false], [290, 22, 160, true], [330, 14, 95, false],
]
const GROUND = 372

function spirePath() {
  let d = ''
  for (const [x, w, h, turret] of SPIRES) {
    const top = GROUND - h
    const roof = w * 2.6
    d += `M${x - w / 2} ${GROUND} L${x - w / 2} ${top} L${x} ${top - roof} L${x + w / 2} ${top} L${x + w / 2} ${GROUND} Z `
    // a little balcony ring
    d += `M${x - w / 2 - 4} ${top + 14} h${w + 8} v5 h${-(w + 8)} Z `
    if (turret) {
      const tx = x + w / 2 + 6, tw = w * 0.45, tt = top + h * 0.35
      d += `M${tx - tw / 2} ${GROUND} L${tx - tw / 2} ${tt} L${tx} ${tt - tw * 2.4} L${tx + tw / 2} ${tt} L${tx + tw / 2} ${GROUND} Z `
    }
  }
  // arched bridge linking the two tallest spires
  d += `M1047 ${GROUND - 120} Q1068 ${GROUND - 150} 1065 ${GROUND - 120} L1065 ${GROUND - 112} L1047 ${GROUND - 112} Z `
  d += `M1099 ${GROUND - 160} Q1124 ${GROUND - 186} 1150 ${GROUND - 160} L1150 ${GROUND - 152} Q1124 ${GROUND - 176} 1099 ${GROUND - 152} Z`
  return d
}

function windows() {
  const r = rng(91)
  const out = []
  for (const [x, , h] of SPIRES) {
    const n = Math.max(1, Math.round(h / 70))
    for (let i = 0; i < n; i++) {
      out.push({ x: x - 1.6, y: GROUND - h + 26 + i * (h - 40) / n + r() * 10, g: (r() * 3) | 0 })
    }
  }
  return out
}

function forest(seed) {
  const r = rng(seed)
  let d = `M0 ${H} L0 ${H - 34} `
  for (let x = 0; x <= W; x += 9 + r() * 16) {
    const h = 26 + r() * 52, w = 10 + r() * 10, base = H - 30 + r() * 8
    // three stacked tiers make a spruce
    for (let t = 0; t < 3; t++) {
      const tb = base - t * h * 0.28, th = h * (0.55 - t * 0.1), tw = w * (1 - t * 0.22)
      d += `M${(x - tw).toFixed(0)} ${tb.toFixed(0)} L${x.toFixed(0)} ${(tb - th).toFixed(0)} L${(x + tw).toFixed(0)} ${tb.toFixed(0)} Z `
    }
  }
  return d + `M0 ${H - 34} L${W} ${H - 34} L${W} ${H} L0 ${H} Z`
}

const FAR_PEAKS  = peaks(7, 250, 120, 70)
const MID_HILLS  = hills(23, 330, 60, 160)
const SPIRES_D   = spirePath()
const WINDOWS    = windows()
const FOREST_D   = forest(41)

// One aurora curtain: hundreds of thin rays standing on a wavy hem. Each ray
// glows brightest just above the hem and fades upward, so the curtain follows
// the wave. Drawn once; CSS only ripples and fades the whole layer.
function curtainRays(seed, hem, step = 5) {
  const r = rng(seed)
  const rays = []
  for (let x = 0; x < 1600; x += step) {
    const y = hem(x)
    const len = 110 + r() * 150 + Math.sin(x / 37) * 30
    rays.push({ x, y: y - len, h: len + 14, o: 0.18 + r() * 0.4, w: step * (1.8 + r() * 1.2) })
  }
  return rays
}
const hemA = x => 300 + Math.sin(x / 210) * 46 + Math.sin(x / 83 + 1) * 14
const hemB = x => 250 + Math.sin(x / 260 + 2) * 52 + Math.sin(x / 61) * 10
const hemC = x => 205 + Math.sin(x / 300 + 4) * 40 + Math.sin(x / 97 + 2) * 12
const RAYS_A = curtainRays(3, hemA, 4)
const RAYS_B = curtainRays(5, hemB, 5)
const RAYS_C = curtainRays(9, hemC, 6)

function Curtain({ id, color, rays, className }) {
  return (
    <svg className={`alf-curtain ${className}`} viewBox="0 0 1600 420" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0" />
          <stop offset=".55" stopColor={color} stopOpacity=".22" />
          <stop offset=".88" stopColor={color} stopOpacity=".7" />
          <stop offset=".93" stopColor="#eafff6" stopOpacity=".55" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {rays.map((ry, i) => (
        <rect key={i} x={ry.x} y={ry.y} width={ry.w} height={ry.h} fill={`url(#${id})`} opacity={ry.o} />
      ))}
    </svg>
  )
}

function Backdrop() {
  const skyRef = useRef(null)

  // Stars (twinkling), the odd shooting star, and motes of light rising
  useEffect(() => {
    const cv = skyRef.current
    if (!cv) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = cv.getContext('2d')
    const sprite = color => {
      const c = document.createElement('canvas'); c.width = c.height = 48
      const g = c.getContext('2d'), grad = g.createRadialGradient(24, 24, 0, 24, 24, 24)
      grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.2, color); grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad; g.fillRect(0, 0, 48, 48)
      return c
    }
    const moteSprites = [sprite('rgba(125,242,196,.7)'), sprite('rgba(125,242,196,.7)'), sprite('rgba(242,207,126,.7)'), sprite('rgba(185,166,255,.7)')]
    const starSprite = sprite('rgba(220,230,255,.8)')
    let stars = [], motes = [], shooter = null, nextShot = performance.now() + 4000
    let raf = 0, last = performance.now(), w = 0, h = 0
    // Phones and touch tablets draw at ~30fps to save battery
    let lowPower = false
    const FRAME_MS_LOW = 30

    const spawnMote = anywhere => ({
      x: Math.random() * w, y: anywhere ? h * 0.35 + Math.random() * h * 0.65 : h + 16,
      r: 1 + Math.random() * 2.2, vy: .12 + Math.random() * .3, ph: Math.random() * 6.28, sw: .4 + Math.random(),
      d: .3 + Math.random() * .7, s: moteSprites[(Math.random() * moteSprites.length) | 0],
    })
    const size = () => {
      const nw = window.innerWidth, nh = window.innerHeight
      // Only a width change re-scatters the sky. A height change (a phone's
      // address bar sliding in and out) keeps every star, stretched to fit.
      if (stars.length && nw === w) {
        if (nh === h) return
        const k = nh / h
        for (const s of stars) s.y *= k
        for (const p of motes) p.y *= k
        h = nh; cv.height = h
        if (reduced) draw(performance.now(), 0)
        return
      }
      w = nw; h = nh
      cv.width = w; cv.height = h
      const phone = w < 760
      lowPower = phone || window.matchMedia('(pointer: coarse)').matches
      const nStars = phone ? 70 : 150
      stars = Array.from({ length: nStars }, () => {
        const big = Math.random() < 0.08
        return { x: Math.random() * w, y: Math.pow(Math.random(), 1.4) * h * 0.72, s: big ? 5 + Math.random() * 3 : 1.6 + Math.random() * 2.2, ph: Math.random() * 6.28, sp: .4 + Math.random() * 1.4, base: big ? .7 : .25 + Math.random() * .45 }
      })
      motes = Array.from({ length: phone ? 14 : 30 }, () => spawnMote(true))
      if (reduced) draw(performance.now(), 0)
    }
    const draw = (now, dt) => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const s of stars) {
        ctx.globalAlpha = s.base * (0.55 + 0.45 * Math.sin(now * 0.001 * s.sp + s.ph))
        ctx.drawImage(starSprite, s.x - s.s / 2, s.y - s.s / 2, s.s, s.s)
      }
      if (dt) {
        for (const p of motes) {
          p.y -= p.vy * dt
          p.x += Math.sin(now * .0005 * p.sw + p.ph) * .25 * dt
          if (p.y < h * 0.2) Object.assign(p, spawnMote(false))
          const sz = p.r * 7 * p.d
          const fade = Math.min(1, (p.y - h * 0.2) / (h * 0.25))
          ctx.globalAlpha = (.2 + .6 * Math.abs(Math.sin(now * .001 * p.sw + p.ph))) * p.d * fade
          ctx.drawImage(p.s, p.x - sz / 2, p.y - sz / 2, sz, sz)
        }
        // shooting star every 7–14 s
        if (!shooter && now > nextShot) {
          shooter = { x: w * (0.25 + Math.random() * 0.6), y: h * (0.04 + Math.random() * 0.2), t: 0, ang: Math.PI * (0.78 + Math.random() * 0.1) }
        }
        if (shooter) {
          shooter.t += dt / 50
          const len = 140, dist = shooter.t * 520
          const hx = shooter.x + Math.cos(shooter.ang) * dist, hy = shooter.y + Math.sin(shooter.ang) * dist
          const tx = hx - Math.cos(shooter.ang) * len, ty = hy - Math.sin(shooter.ang) * len
          const g = ctx.createLinearGradient(hx, hy, tx, ty)
          const a = Math.sin(Math.min(1, shooter.t) * Math.PI)
          g.addColorStop(0, `rgba(255,248,220,${0.9 * a})`); g.addColorStop(1, 'rgba(255,248,220,0)')
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke()
          if (shooter.t >= 1) { shooter = null; nextShot = now + 7000 + Math.random() * 7000 }
        }
      }
    }
    const frame = now => {
      raf = requestAnimationFrame(frame)
      if ((lowPower && now - last < FRAME_MS_LOW) || onTheMove()) return
      const dt = Math.min(48, now - last) / 16.7; last = now
      draw(now, dt)
    }
    const run = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame) }
    const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : run())
    let t
    const onResize = () => { clearTimeout(t); t = setTimeout(size, 150) }
    size()
    if (!reduced) {
      run()
      document.addEventListener('visibilitychange', onVis)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf); clearTimeout(t)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <div className="alf-backdrop" aria-hidden="true">
      <div className="alf-sky" />
      <div className="alf-moon"><div className="alf-moon-halo" /><div className="alf-moon-disc" /></div>

      <div className="alf-aurora-wrap">
        <Curtain id="alf-cA" className="alf-curtain-a" color="#7DF2C4" rays={RAYS_A} />
        <Curtain id="alf-cB" className="alf-curtain-b" color="#B9A6FF" rays={RAYS_B} />
        <Curtain id="alf-cC" className="alf-curtain-c" color="#9AD8FF" rays={RAYS_C} />
      </div>

      <Vegvisir />
      <canvas ref={skyRef} className="alf-stars" />

      {/* landscape, far to near */}
      <svg className="alf-land alf-land-far" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="alf-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#25325a" /><stop offset="1" stopColor="#111a33" />
          </linearGradient>
        </defs>
        <path d={FAR_PEAKS} fill="url(#alf-far)" stroke="rgba(154,216,255,.25)" strokeWidth="1" />
      </svg>
      <div className="alf-mist alf-mist-back" />
      <svg className="alf-land alf-land-mid" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <path d={MID_HILLS} fill="#0f1730" />
        <path d={SPIRES_D} fill="#0c1328" stroke="rgba(242,207,126,.22)" strokeWidth="1" />
      </svg>
      {/* window lights in three groups that flicker out of step */}
      {[0, 1, 2].map(g => (
        <svg key={g} className={`alf-land alf-land-mid alf-windows alf-windows-${g}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
          {WINDOWS.filter(wd => wd.g === g).map((wd, i) => (
            <rect key={i} x={wd.x} y={wd.y} width="3.2" height="6" rx="1.6" fill="#FFE2A0" />
          ))}
        </svg>
      ))}
      <div className="alf-mist alf-mist-front" />
      <svg className="alf-land alf-land-near" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <path d={FOREST_D} fill="#070b16" />
      </svg>

      <div className="alf-vignette" />
    </div>
  )
}

// The vegvisir ("wayfinder") stave, redrawn as a slow-turning rune wheel.
function Vegvisir() {
  const arms = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <svg className="alf-vegvisir" viewBox="0 0 200 200">
      <defs><path id="alf-vg-ring" d="M100 100m-88 0a88 88 0 1 1 176 0a88 88 0 1 1-176 0" /></defs>
      <circle cx="100" cy="100" r="97" />
      <circle cx="100" cy="100" r="80" />
      <text><textPath href="#alf-vg-ring" textLength="548">ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ · ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ · ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ · ᚨ ᛚ ᚠ ᚺ ᛖ ᛁ ᛗ ·</textPath></text>
      {arms.map(angle => {
        const rad = (angle * Math.PI) / 180, perp = rad + Math.PI / 2
        const p = (r, off = 0) => [100 + r * Math.cos(rad) + off * Math.cos(perp), 100 + r * Math.sin(rad) + off * Math.sin(perp)]
        const [x1, y1] = p(22), [x2, y2] = p(76), [b1x, b1y] = p(54, 9), [b2x, b2y] = p(54, -9)
        const [t1x, t1y] = p(66, 9), [t2x, t2y] = p(66, -9)
        return (
          <g key={angle}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
            <line x1={b1x} y1={b1y} x2={t1x} y2={t1y} />
            <line x1={b2x} y1={b2y} x2={t2x} y2={t2y} />
            <circle cx={x2} cy={y2} r="2.2" />
          </g>
        )
      })}
      <circle cx="100" cy="100" r="22" />
      <circle cx="100" cy="100" r="6" />
    </svg>
  )
}

// Drawn once: typing in a filter must not draw the landscape again
export default memo(Backdrop)
