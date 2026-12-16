import { useEffect, useRef } from 'react'

// Living, code-drawn night over the world of mortals (no photo or painting):
//   1. slate night sky, a half moon with a breathing halo, and the faint arc
//      of Bifröst shimmering across the heavens
//   2. thin clouds drifting; a ring of runes like the coiled world serpent
//      turning far behind everything
//   3. a canvas of stars, and moonlight glinting on the sea below the moon
//   4. far mountains on the horizon and fjord cliffs on both flanks, a
//      watch-fire on one cliff and lamplit houses at its foot
//   5. the sea in three rolling layers; Jörmungandr's coils rising and
//      sinking between them, and a longship sailing slowly past
//   6. a vignette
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

// A fjord cliff: a tall jagged wall falling to the water, drawn for the left
// flank (the right one is the same shape mirrored).
function cliff(seed) {
  const r = rng(seed)
  let d = 'M0 400 L0 64 L14 40 L26 46 L38 18 '
  for (let y = 34; y < 400; y += 18 + r() * 26) {
    const x = Math.min(300, 60 + (y / 400) * 230 + (r() - 0.5) * 50)
    d += `L${x.toFixed(0)} ${y.toFixed(0)} `
  }
  return d + 'L340 400 Z'
}
const CLIFF_D = cliff(17)
const FAR_PEAKS = peaks(37, 330, 150, 70)

// one wave tile, 800 wide, crest near the top; tiles repeat seamlessly
const waveTile = (fill, crest) => `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='100' viewBox='0 0 800 100' preserveAspectRatio='none'><path d='M0 14 C100 2 150 2 200 12 S300 26 400 14 S500 2 600 12 S700 26 800 14 V100 H0 Z' fill='${fill}'/><path d='M0 14 C100 2 150 2 200 12 S300 26 400 14 S500 2 600 12 S700 26 800 14' fill='none' stroke='${crest}' stroke-width='1.2'/></svg>`,
)}")`
const WAVES = {
  back:  waveTile('#0b1a24', 'rgba(143,227,208,0.18)'),
  mid:   waveTile('#08141c', 'rgba(143,227,208,0.24)'),
  front: waveTile('#050c11', 'rgba(92,200,255,0.22)'),
}

// one coil of the world serpent breaking the surface, with a dorsal ridge
function Coil({ className, flip }) {
  return (
    <svg className={`mid-coil ${className}`} viewBox="0 0 200 90" style={flip ? { scale: '-1 1' } : undefined}>
      <path d="M8 90 C10 30 60 4 100 4 S190 30 192 90 L160 90 C158 50 132 32 100 32 S42 50 40 90 Z" fill="#07131a" stroke="rgba(255,138,110,0.35)" strokeWidth="1.2" />
      <path d="M40 30 l6 -12 l4 10 M64 14 l6 -12 l4 11 M92 6 l6 -12 l4 11 M120 8 l6 -12 l4 11 M146 18 l6 -12 l4 11" fill="none" stroke="rgba(255,138,110,0.45)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M30 60 C40 34 70 18 100 18 S160 34 170 60" fill="none" stroke="rgba(143,227,208,0.18)" strokeWidth="1" strokeDasharray="2 5" />
    </svg>
  )
}

// a longship with a striped sail, a dragon prow and shields on the rail
function Longship() {
  return (
    <div className="mid-ship">
      <div className="mid-ship-bob">
        <svg viewBox="0 0 220 130" width="220" height="130">
          <path d="M110 18 L110 98" stroke="#04090d" strokeWidth="3" />
          <path d="M64 26 L156 26 L150 88 L70 88 Z" fill="#0a1820" stroke="rgba(238,199,114,0.35)" strokeWidth="1" />
          {[0, 1, 2, 3].map(i => (
            <path key={i} d={`M${70 + i * 20} 27 L${78 + i * 20} 27 L${76 + i * 20} 87 L${70 + i * 19} 87 Z`} fill="rgba(255,138,110,0.22)" />
          ))}
          <path d="M14 96 C40 112 180 112 204 96 L214 74 C210 86 204 92 196 94 L26 94 C18 92 12 86 8 72 Z" fill="#04090d" />
          <path d="M8 72 C2 60 4 46 14 42 C22 40 26 46 22 52 C18 50 14 52 14 56 C14 64 12 68 8 72 Z" fill="#04090d" />
          <path d="M214 74 C222 66 220 56 212 54 C208 58 212 62 210 66 Z" fill="#04090d" />
          {[40, 62, 84, 106, 128, 150, 172].map(x => (
            <circle key={x} cx={x} cy="92" r="7" fill="#06111a" stroke="rgba(238,199,114,0.4)" strokeWidth="1" />
          ))}
        </svg>
      </div>
    </div>
  )
}

export default function Backdrop() {
  const skyRef = useRef(null)

  // Stars, and moonlight glinting on the water below the moon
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
    const starSprite = sprite('rgba(210,230,255,.8)')
    let stars = [], glints = []
    let raf = 0, w = 0, h = 0, phone = false, laidOutFor = -1

    // Stars and glints are stored as fractions of the viewport and only
    // re-scattered when the width changes. A height-only resize (a phone's
    // address bar showing or hiding) just stretches them, so nothing jumps.
    const size = () => {
      w = window.innerWidth; h = window.innerHeight
      cv.width = w; cv.height = h
      phone = w < 760
      if (w !== laidOutFor) {
        laidOutFor = w
        stars = Array.from({ length: phone ? 70 : 140 }, () => {
          const big = Math.random() < 0.07
          return { fx: Math.random(), fy: Math.pow(Math.random(), 1.4) * 0.66, s: big ? 5 + Math.random() * 3 : 1.6 + Math.random() * 2, ph: Math.random() * 6.28, sp: .4 + Math.random() * 1.3, base: big ? .7 : .25 + Math.random() * .45 }
        })
        glints = Array.from({ length: phone ? 40 : 90 }, () => {
          const t = Math.random()
          return { t, spread: Math.random() - 0.5, l: 4 + t * 16, ph: Math.random() * 6.28, sp: 1 + Math.random() * 2.5 }
        })
      }
      if (reduced) draw(performance.now())
    }
    const draw = now => {
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const s of stars) {
        ctx.globalAlpha = s.base * (0.55 + 0.45 * Math.sin(now * 0.001 * s.sp + s.ph))
        ctx.drawImage(starSprite, s.fx * w - s.s / 2, s.fy * h - s.s / 2, s.s, s.s)
      }
      // the moon sits at 74vw (phones: 80vw); its light spreads wider nearer the shore
      const mx = w * (phone ? 0.88 : 0.74), top = h - h * 0.19
      ctx.fillStyle = 'rgb(255,244,214)'
      for (const g of glints) {
        const a = Math.sin(now * 0.001 * g.sp + g.ph)
        if (a <= 0.2) continue
        ctx.globalAlpha = (a - 0.2) * 0.55
        const x = mx + g.spread * (30 + g.t * w * 0.22)
        ctx.fillRect(x - g.l / 2, top + g.t * h * 0.19, g.l, 1.2)
      }
    }
    const frame = now => { draw(now); raf = requestAnimationFrame(frame) }
    const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame) }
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
    <div className="mid-backdrop" aria-hidden="true">
      <div className="mid-sky" />

      {/* Bifröst, the bridge of the gods, arcing faintly across the sky */}
      <svg className="mid-bifrost" viewBox="0 0 1000 500" preserveAspectRatio="none">
        {['#FF8A6E', '#EEC772', '#8FE3D0', '#5CC8FF', '#9C8CFF'].map((c, i) => (
          <path key={c} d={`M${-40 + i * 9} 520 Q500 ${-60 + i * 18} ${1040 - i * 9} 520`} fill="none" stroke={c} strokeWidth="9" opacity=".9" />
        ))}
      </svg>

      <div className="mid-moon"><div className="mid-moon-halo" /><div className="mid-moon-disc" /></div>
      <div className="mid-cloud mid-cloud-a" />
      <div className="mid-cloud mid-cloud-b" />

      <SerpentRing />

      <svg className="mid-far" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <path d={FAR_PEAKS} fill="#0d1c27" stroke="rgba(143,227,208,0.18)" strokeWidth="1" />
      </svg>

      {/* fjord cliffs; the right one carries a watch-fire and a lamplit hamlet */}
      <svg className="mid-cliff mid-cliff-left" viewBox="0 0 340 400" preserveAspectRatio="none">
        <path d={CLIFF_D} fill="#060f15" stroke="rgba(92,200,255,0.16)" strokeWidth="1.2" />
      </svg>
      <svg className="mid-cliff mid-cliff-right" viewBox="0 0 340 400" preserveAspectRatio="none">
        <path d={CLIFF_D} fill="#060f15" stroke="rgba(92,200,255,0.16)" strokeWidth="1.2" />
        <path d="M150 400 L150 372 L168 360 L186 372 L186 400 Z M200 400 L200 378 L214 368 L228 378 L228 400 Z M236 400 L236 370 L256 356 L276 370 L276 400 Z" fill="#060f15" />
      </svg>
      <svg className="mid-cliff mid-cliff-right mid-lamps" viewBox="0 0 340 400" preserveAspectRatio="none">
        <rect x="163" y="380" width="6" height="8" fill="#EEC772" />
        <rect x="211" y="384" width="5" height="7" fill="#EEC772" />
        <rect x="246" y="378" width="6" height="8" fill="#EEC772" />
        <rect x="262" y="380" width="5" height="8" fill="#EEC772" />
      </svg>
      <div className="mid-beacon" />

      <canvas ref={skyRef} className="mid-stars" />

      {/* the sea, back to front, with the serpent and a longship between */}
      <div className="mid-wave mid-wave-back" style={{ backgroundImage: WAVES.back }} />
      <Coil className="mid-coil-a" />
      <Coil className="mid-coil-b" />
      <Coil className="mid-coil-c" flip />
      <div className="mid-wave mid-wave-mid" style={{ backgroundImage: WAVES.mid }} />
      <Longship />
      <div className="mid-wave mid-wave-front" style={{ backgroundImage: WAVES.front }} />

      <div className="mid-vignette" />
    </div>
  )
}

// A ring of runes edged with serpent scales; turns slowly.
function SerpentRing() {
  return (
    <svg className="mid-ring" viewBox="0 0 200 200">
      <defs><path id="mid-ring-path" d="M100 100m-86 0a86 86 0 1 1 172 0a86 86 0 1 1-172 0" /></defs>
      <circle cx="100" cy="100" r="97" />
      <circle cx="100" cy="100" r="93" strokeDasharray="3 4" />
      <circle cx="100" cy="100" r="78" />
      <text><textPath href="#mid-ring-path" textLength="536">ᛗ ᛁ ᛞ ᚷ ᚨ ᚱ ᛞ · ᛃ ᚢ ᚱ ᛗ ᚢ ᚾ ᚷ ᚨ ᚾ ᛞ ᚱ · ᛒ ᛁ ᚠ ᚱ ᚢ ᛊ ᛏ · ᛗ ᚨ ᚾ ᚾ ᚨ ᛉ ·</textPath></text>
      <circle cx="100" cy="100" r="40" />
      <path d="M100 60 V140 M60 100 H140" />
      <circle cx="100" cy="100" r="8" />
    </svg>
  )
}
