import { memo, useEffect, useRef } from 'react'
import { onTheMove } from '../../utils/moving'

// Living, code-drawn dusk behind the whole realm (no photo or painting):
//   1. smoke-dark sky with a fire-glow on the horizon that slowly breathes
//   2. storm clouds lit from below, drifting; now and then distant lightning
//   3. a round shield-wheel of runes turning far behind everything
//   4. a canvas of faint stars and embers rising on the wind
//   5. Odin's ravens, Huginn and Muninn, gliding across the sky
//   6. layered silhouettes: far peaks, Valhalla on its hill (shield-thatched
//      roof, spear-shaft rafters, doors flickering with hearth-light, smoke
//      rising from the roof), and a near field of planted spears and shields
//   7. drifting haze and a vignette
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

// ── Valhalla on its hill ─────────────────────────────────────────────────────
const HALL = { x0: 830, x1: 1330, eave: 308, ridge: 222, base: 332 }
const HILL_D = `M480 ${H} L480 380 Q740 322 1080 326 Q1420 322 1600 372 L1600 ${H} Z`

function hallPath() {
  const { x0, x1, eave, ridge, base } = HALL
  let d = `M${x0} ${base} L${x0} ${eave} L${x1} ${eave} L${x1} ${base} Z `
  // roof with a gentle sag along the ridge
  // the ridge dips in the middle like an upturned longship
  d += `M${x0 - 26} ${eave + 3} Q${x0 - 4} ${ridge + 40} ${x0 + 18} ${ridge} Q${(x0 + x1) / 2} ${ridge + 24} ${x1 - 18} ${ridge} Q${x1 + 4} ${ridge + 40} ${x1 + 26} ${eave + 3} Z `
  return d
}

// crossed gable beams and the spear-shaft rafters poking through the ridge
function hallBeams() {
  const { x0, x1, ridge } = HALL
  let d = ''
  for (const gx of [x0 + 12, x1 - 12]) {
    d += `M${gx - 12} ${ridge + 14} L${gx + 14} ${ridge - 24} M${gx + 12} ${ridge + 14} L${gx - 14} ${ridge - 24} `
  }
  for (let x = x0 + 52; x < x1 - 40; x += 40) {
    const sag = 12 * (1 - Math.pow((x - (x0 + x1) / 2) / ((x1 - x0) / 2), 2))
    const top = ridge + sag - 22
    d += `M${x} ${ridge + sag + 10} L${x + 5} ${top} `
    d += `M${x + 5} ${top} l-3 7 l6 0 Z `
  }
  return d
}

function roofShields() {
  const out = []
  const rows = [
    { y: 294, r: 7, step: 18, from: 826, to: 1334 },
    { y: 276, r: 7, step: 18, from: 836, to: 1324 },
    { y: 258, r: 6.5, step: 17, from: 852, to: 1308 },
  ]
  for (const row of rows) for (let x = row.from; x <= row.to; x += row.step) out.push({ x, y: row.y, r: row.r })
  return out
}

function doors() {
  const r = rng(77)
  const out = []
  for (let x = 852; x <= 1306; x += 26) {
    if (x > 1056 && x < 1104) continue // leave room for the great door
    out.push({ x, g: (r() * 3) | 0 })
  }
  return out
}

// ── near field: spears planted in the earth, shields resting against them ──
function nearField() {
  const r = rng(51)
  let ground = `M0 ${H} L0 392 `
  for (let x = 0; x <= W; x += 80) ground += `Q${x + 40} ${384 + r() * 10} ${x + 80} ${390 + r() * 8} `
  ground += `L${W} ${H} Z `
  let spears = ''
  let shields = []
  for (let x = 30 + r() * 40; x < W; x += 70 + r() * 120) {
    if (x > 560 && x < 1040 && r() < 0.7) continue // keep the centre open
    const lean = (r() - 0.5) * 26, h = 70 + r() * 60
    const tx = x + lean, ty = 392 - h
    spears += `M${x.toFixed(0)} 398 L${tx.toFixed(0)} ${ty.toFixed(0)} `
    spears += `M${tx.toFixed(0)} ${ty.toFixed(0)} l${(-3 + lean * 0.05).toFixed(1)} 10 l6 0 Z `
    if (r() < 0.45) shields.push({ x: x + 10 + r() * 10, y: 384, r: 13 + r() * 5 })
  }
  // two rune stones on the flanks
  const stones = `M150 398 L152 338 Q166 322 180 338 L182 398 Z M1460 398 L1462 330 Q1478 312 1494 330 L1496 398 Z`
  return { ground, spears, shields, stones }
}

const FAR_PEAKS = peaks(13, 268, 130, 64)
const MID_HILLS = hills(29, 360, 46, 180)
const HALL_D    = hallPath()
const BEAMS_D   = hallBeams()
const SHIELDS   = roofShields()
const DOORS     = doors()
const NEAR      = nearField()
const VENTS     = [{ x: 980, y: HALL.ridge + 14 }, { x: 1180, y: HALL.ridge + 14 }]

// ── storm clouds: overlapping ellipses, lit from beneath by the fire-glow ──
function cloudBank(seed, n, yMin, yMax) {
  const r = rng(seed)
  return Array.from({ length: n }, () => ({
    cx: r() * W, cy: yMin + r() * (yMax - yMin), rx: 140 + r() * 220, ry: 34 + r() * 40,
  }))
}
const CLOUDS_BACK  = cloudBank(61, 16, 40, 170)
const CLOUDS_FRONT = cloudBank(83, 12, 110, 230)

function Clouds({ bank, className, id, color, rim }) {
  return (
    <svg className={`val-clouds ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin slice">
      <defs>
        <radialGradient id={`${id}-f`}>
          <stop offset="0" stopColor={color} stopOpacity=".95" />
          <stop offset=".55" stopColor={color} stopOpacity=".7" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-r`} cy=".62">
          <stop offset="0" stopColor={rim} stopOpacity=".5" />
          <stop offset="1" stopColor={rim} stopOpacity="0" />
        </radialGradient>
      </defs>
      {bank.map((c, i) => <ellipse key={`r${i}`} cx={c.cx} cy={c.cy + c.ry * 0.45} rx={c.rx * 0.9} ry={c.ry * 0.9} fill={`url(#${id}-r)`} />)}
      {bank.map((c, i) => <ellipse key={`f${i}`} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} fill={`url(#${id}-f)`} />)}
    </svg>
  )
}

// A raven in flight; the wings flap on their own layer.
function Raven({ className }) {
  return (
    <div className={`val-raven ${className}`}>
      <div className="val-raven-bob">
        <svg className="val-raven-wings" viewBox="0 0 60 24" width="60" height="24">
          <path d="M30 13 C22 4 12 2 0 6 C10 7 18 10 24 15 Z M30 13 C38 4 48 2 60 6 C50 7 42 10 36 15 Z" fill="#050302" />
        </svg>
        <svg viewBox="0 0 60 24" width="60" height="24">
          <path d="M22 14 C26 11 34 11 38 13 L44 12 L40 15 C36 18 28 18 22 16 L16 18 L18 15 Z" fill="#050302" />
        </svg>
      </div>
    </div>
  )
}

function Backdrop() {
  const skyRef = useRef(null)

  // Faint stars between the clouds and embers rising on the wind
  useEffect(() => {
    const cv = skyRef.current
    if (!cv) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = cv.getContext('2d')
    const sprite = color => {
      const c = document.createElement('canvas'); c.width = c.height = 48
      const g = c.getContext('2d'), grad = g.createRadialGradient(24, 24, 0, 24, 24, 24)
      grad.addColorStop(0, 'rgba(255,250,235,1)'); grad.addColorStop(.2, color); grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad; g.fillRect(0, 0, 48, 48)
      return c
    }
    const emberSprites = [sprite('rgba(255,159,90,.8)'), sprite('rgba(255,130,70,.8)'), sprite('rgba(245,207,120,.8)')]
    const starSprite = sprite('rgba(220,226,255,.7)')
    let stars = [], embers = []
    let raf = 0, last = performance.now(), w = 0, h = 0
    let lowPower = false // phones and touch tablets: half the frames

    const spawnEmber = anywhere => ({
      x: Math.random() * w * 1.1 - w * 0.05, y: anywhere ? h * 0.3 + Math.random() * h * 0.7 : h + 10,
      r: .8 + Math.random() * 1.8, vy: .35 + Math.random() * .7, vx: .15 + Math.random() * .35,
      ph: Math.random() * 6.28, fl: 2 + Math.random() * 5, d: .35 + Math.random() * .65,
      s: emberSprites[(Math.random() * emberSprites.length) | 0],
    })
    // Particles are only re-scattered when the width changes. A phone's
    // address bar showing or hiding changes just the height: the canvas
    // grows or shrinks and the stars stay where they are.
    const size = () => {
      const nw = window.innerWidth, nh = window.innerHeight
      if (w && nw === w) {
        if (nh !== h) { h = nh; cv.height = h; draw(performance.now(), 0) }
        return
      }
      w = nw; h = nh
      cv.width = w; cv.height = h
      const phone = w < 760
      lowPower = phone || window.matchMedia('(pointer: coarse)').matches
      stars = Array.from({ length: phone ? 30 : 64 }, () => ({
        x: Math.random() * w, y: Math.pow(Math.random(), 1.6) * h * 0.45,
        s: 1.4 + Math.random() * 2, ph: Math.random() * 6.28, sp: .3 + Math.random(), base: .15 + Math.random() * .3,
      }))
      embers = Array.from({ length: phone ? 18 : 42 }, () => spawnEmber(true))
      draw(performance.now(), 0)
    }
    const draw = (now, dt) => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const s of stars) {
        ctx.globalAlpha = s.base * (0.5 + 0.5 * Math.sin(now * 0.001 * s.sp + s.ph))
        ctx.drawImage(starSprite, s.x - s.s / 2, s.y - s.s / 2, s.s, s.s)
      }
      for (const p of embers) {
        if (dt) {
          p.y -= p.vy * dt
          p.x += (p.vx + Math.sin(now * .0011 + p.ph) * .35) * dt
          if (p.y < h * 0.12 || p.x > w + 20) Object.assign(p, spawnEmber(false))
        }
        const sz = p.r * 8 * p.d
        const fade = Math.min(1, (p.y - h * 0.12) / (h * 0.3))
        ctx.globalAlpha = (.35 + .65 * Math.abs(Math.sin(now * .001 * p.fl + p.ph))) * p.d * Math.max(0, fade)
        ctx.drawImage(p.s, p.x - sz / 2, p.y - sz / 2, sz, sz)
      }
    }
    const frame = now => {
      raf = requestAnimationFrame(frame)
      if ((lowPower && now - last < 30) || onTheMove()) return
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

  const landProps = { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMax slice' }

  return (
    <div className="val-backdrop" aria-hidden="true">
      <div className="val-sky" />
      <div className="val-fireglow" />

      <Clouds bank={CLOUDS_BACK} className="val-clouds-back" id="val-cb" color="#1c120f" rim="#FF8C50" />
      <div className="val-flash" />
      <svg className="val-bolt" viewBox="0 0 120 300">
        <path d="M70 0 L52 92 L74 96 L40 190 L60 192 L28 300 L84 168 L62 166 L96 70 L74 68 Z" fill="rgba(215,228,255,.85)" />
      </svg>
      <Clouds bank={CLOUDS_FRONT} className="val-clouds-front" id="val-cf" color="#150d0a" rim="#FF7840" />

      <ShieldWheel />
      <canvas ref={skyRef} className="val-embers" />

      <Raven className="val-raven-a" />
      <Raven className="val-raven-b" />

      {/* landscape, far to near */}
      <svg className="val-land val-land-far" {...landProps}>
        <defs>
          <linearGradient id="val-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a2620" /><stop offset="1" stopColor="#1a110d" />
          </linearGradient>
        </defs>
        <path d={FAR_PEAKS} fill="url(#val-far)" stroke="rgba(157,184,230,.22)" strokeWidth="1" />
      </svg>
      <div className="val-haze val-haze-back" />
      <svg className="val-land val-land-mid" {...landProps}>
        <defs>
          <radialGradient id="val-spill" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FF9F5A" stopOpacity=".28" />
            <stop offset="1" stopColor="#FF9F5A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={MID_HILLS} fill="#140d0a" />
        <path d={HILL_D} fill="#110b08" />
        <ellipse cx="1080" cy="338" rx="340" ry="36" fill="url(#val-spill)" />
        <path d={HALL_D} fill="#0d0806" stroke="rgba(245,207,120,.25)" strokeWidth="1" />
        <path d={BEAMS_D} fill="#0d0806" stroke="#0d0806" strokeWidth="4" strokeLinecap="round" />
        <path d={BEAMS_D} fill="none" stroke="rgba(245,207,120,.3)" strokeWidth="1" />
        {SHIELDS.map((s, i) => (
          <g key={i} fill="none" stroke="rgba(245,207,120,.2)" strokeWidth=".9">
            <circle cx={s.x} cy={s.y} r={s.r} />
            <circle cx={s.x} cy={s.y} r="1.4" fill="rgba(245,207,120,.3)" stroke="none" />
          </g>
        ))}
        {/* the great door */}
        <path d={`M1068 ${HALL.base} L1068 306 Q1080 294 1092 306 L1092 ${HALL.base} Z`} fill="#FFB067" opacity=".85" />
      </svg>
      {/* hearth-light in the doors, three groups flickering out of step */}
      {[0, 1, 2].map(g => (
        <svg key={g} className={`val-land val-land-mid val-doors val-doors-${g}`} {...landProps}>
          {DOORS.filter(dr => dr.g === g).map((dr, i) => (
            <rect key={i} x={dr.x} y={HALL.base - 17} width="7" height="17" rx="2.5" fill="#FFB067" />
          ))}
        </svg>
      ))}
      {/* smoke rising from the roof vents, three puffs per vent in turn */}
      {[0, 1, 2].map(p => (
        <svg key={p} className={`val-land val-land-mid val-smoke val-smoke-${p}`} {...landProps}>
          <defs>
            <radialGradient id={`val-puff-${p}`}>
              <stop offset="0" stopColor="#6b5a52" stopOpacity=".45" />
              <stop offset="1" stopColor="#6b5a52" stopOpacity="0" />
            </radialGradient>
          </defs>
          {VENTS.map((v, i) => <circle key={i} cx={v.x} cy={v.y - 18} r="26" fill={`url(#val-puff-${p})`} />)}
        </svg>
      ))}
      <div className="val-haze val-haze-front" />
      <svg className="val-land val-land-near" {...landProps}>
        <path d={NEAR.ground} fill="#0c0806" />
        <path d={NEAR.stones} fill="#0c0806" stroke="rgba(255,159,90,.18)" strokeWidth="1" />
        <path d={NEAR.spears} fill="#0c0806" stroke="#0c0806" strokeWidth="3" strokeLinecap="round" />
        {NEAR.shields.map((s, i) => (
          <g key={i}>
            <circle cx={s.x} cy={s.y} r={s.r} fill="#0c0806" stroke="rgba(245,207,120,.2)" strokeWidth="1" />
            <circle cx={s.x} cy={s.y} r={s.r * 0.25} fill="none" stroke="rgba(245,207,120,.22)" strokeWidth="1" />
          </g>
        ))}
      </svg>

      <div className="val-vignette" />
    </div>
  )
}

// A round shield ringed with runes, its boards drawn as spokes; turns slowly.
function ShieldWheel() {
  const boards = Array.from({ length: 16 }, (_, i) => i * 22.5)
  return (
    <svg className="val-wheel" viewBox="0 0 200 200">
      <defs><path id="val-wheel-ring" d="M100 100m-88 0a88 88 0 1 1 176 0a88 88 0 1 1-176 0" /></defs>
      <circle cx="100" cy="100" r="97" />
      <circle cx="100" cy="100" r="80" />
      <text><textPath href="#val-wheel-ring" textLength="548">ᚹ ᚨ ᛚ ᚺ ᚨ ᛚ ᛚ ᚨ · ᚨ ᚾ ᛋ ᚢ ᛉ · ᛏ ᛁ ᚹ ᚨ ᛉ · ᛒ ᛖ ᚱ ᛋ ᛖ ᚱ ᚲ ᛁ ᚱ · ᚷ ᛖ ᛁ ᚱ ᚨ ·</textPath></text>
      {boards.map(angle => {
        const rad = (angle * Math.PI) / 180
        return <line key={angle} x1={100 + 24 * Math.cos(rad)} y1={100 + 24 * Math.sin(rad)} x2={100 + 80 * Math.cos(rad)} y2={100 + 80 * Math.sin(rad)} />
      })}
      <circle cx="100" cy="100" r="24" />
      <circle cx="100" cy="100" r="11" />
    </svg>
  )
}

// Drawn once: typing in a filter must not draw the landscape again
export default memo(Backdrop)
