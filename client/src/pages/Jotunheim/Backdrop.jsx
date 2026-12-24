import { memo, useEffect, useRef } from 'react'
import { ridge, ridgePath, glowSprite, runSky } from '../TmdbRealm/landscape'
import './backdrop.css'

// Living, code-drawn winter in the land of giants (no photo or painting):
//   1. a violet polar sky with curtains of northern light and a frosty moon
//   2. a ring of runes turning far behind everything
//   3. three ranges of ice mountains, snow on their peaks; between them two
//      frost giants: one watching over the ridge, one slowly walking past
//   4. snow fields with ice shards standing in them
//   5. a canvas of stars and falling snow
//   6. a vignette
// Every layer animates only transform/opacity in CSS (the canvas is one
// layer), with no blend modes, live blur or scroll-linked work, so scrolling
// stays smooth.

const W = 1600, H = 420

const FAR  = ridge(11, 300, 210, 105)
const MID  = ridge(29, 330, 200, 150)
const NEAR = ridge(52, 380, 150, 210)

// Snow on every summit: a cap with a ragged lower edge, lit from the moon's side
function caps(points, depth) {
  return points.slice(1, -1).map(([x, y], i) => {
    const [lx, ly] = points[i], [rx, ry] = points[i + 2]
    if (y > ly || y > ry) return ''
    const l = Math.min(1, depth / (ly - y || 1)), r = Math.min(1, depth / (ry - y || 1))
    const ax = x + (lx - x) * l, ay = y + (ly - y) * l
    const bx = x + (rx - x) * r, by = y + (ry - y) * r
    const pt = (t, drop) => `${(ax + (bx - ax) * t).toFixed(0)} ${(ay + (by - ay) * t + drop).toFixed(0)}`
    return `M${x.toFixed(0)} ${y.toFixed(0)} L${ax.toFixed(0)} ${ay.toFixed(0)} L${pt(.25, -depth * .3)} L${pt(.42, depth * .28)} L${pt(.6, -depth * .25)} L${pt(.78, depth * .16)} L${bx.toFixed(0)} ${by.toFixed(0)} Z`
  }).join(' ')
}
// The side of each peak turned to the moon
function faces(points, h = H) {
  return points.slice(1, -1).map(([x, y], i) => {
    const [lx, ly] = points[i], [rx, ry] = points[i + 2]
    if (y > ly || y > ry) return ''
    return `M${x.toFixed(0)} ${y.toFixed(0)} L${rx.toFixed(0)} ${ry.toFixed(0)} L${rx.toFixed(0)} ${h} L${(x + (rx - lx) * .06).toFixed(0)} ${h} L${(x - (rx - x) * .08).toFixed(0)} ${(y + (h - y) * .45).toFixed(0)} Z`
  }).join(' ')
}

function Range({ className, points, fill, face, snow, depth }) {
  return (
    <svg className={`jot-range ${className}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <path d={ridgePath(points)} fill={fill} />
      <path d={faces(points)} fill={face} />
      <path d={caps(points, depth)} fill={snow} />
    </svg>
  )
}

// A frost giant: carved from ice, crowned with shards, a beard of icicles.
function Giant({ className }) {
  return (
    <div className={`jot-giant ${className}`}>
      <svg viewBox="0 -24 200 284" width="100%" height="100%">
        {/* crown of ice */}
        <path d="M80 26 L72 2 L86 14 L88 -12 L97 10 L103 -20 L109 10 L118 -10 L118 14 L130 4 L121 28 Z" fill="#2b2447" stroke="rgba(205,214,240,.35)" strokeWidth="1" />
        {/* shoulders, arms and cloak */}
        <path d="M100 60 L132 62 L162 74 L184 100 L190 146 L182 188 L190 260 L10 260 L18 188 L10 146 L16 100 L38 74 L68 62 Z" fill="#191430" stroke="rgba(181,155,255,.28)" strokeWidth="1.2" />
        <path d="M132 62 L162 74 L184 100 L190 146 L182 188 L168 150 L158 104 Z" fill="rgba(181,155,255,.10)" />
        <path d="M38 74 L46 108 L36 150 L44 204 M162 74 L156 108 L166 150 L158 204 M72 100 L100 128 L128 100 M100 128 L96 178 L104 224" fill="none" stroke="rgba(205,214,240,.16)" strokeWidth="1.2" strokeLinejoin="round" />
        {/* shards on the shoulders */}
        <path d="M34 78 L28 52 L42 68 L48 46 L56 66 Z M166 78 L172 52 L158 68 L152 46 L144 66 Z" fill="#2b2447" stroke="rgba(205,214,240,.3)" strokeWidth="1" />
        {/* face and beard */}
        <path d="M80 24 L120 24 L125 46 L118 66 L112 98 L106 80 L100 112 L94 80 L88 98 L82 66 L75 46 Z" fill="#221b3d" stroke="rgba(205,214,240,.3)" strokeWidth="1" />
        <path d="M82 38 L96 42 M118 38 L104 42 M100 42 L97 54 L103 54" fill="none" stroke="rgba(205,214,240,.4)" strokeWidth="1.4" strokeLinecap="round" />
        <g className="jot-eyes" fill="#D9F4FF">
          <path d="M85 43 L95 46 L86 47.5 Z" /><path d="M115 43 L105 46 L114 47.5 Z" />
        </g>
      </svg>
    </div>
  )
}

// Shards of ice standing in the snow, drawn for the left edge (mirrored on
// the right one)
function Shards({ className }) {
  return (
    <svg className={`jot-shards ${className}`} viewBox="0 0 340 300" preserveAspectRatio="none">
      <path d="M0 300 L0 70 L26 20 L58 300 Z" fill="#17122b" stroke="rgba(181,155,255,.30)" strokeWidth="1.2" />
      <path d="M26 20 L38 130 L30 300 L58 300 Z" fill="rgba(181,155,255,.10)" />
      <path d="M44 300 L78 110 L112 300 Z" fill="#1d1735" stroke="rgba(205,214,240,.28)" strokeWidth="1.2" />
      <path d="M78 110 L84 200 L80 300 L112 300 Z" fill="rgba(205,214,240,.08)" />
      <path d="M102 300 L150 190 L172 300 Z M182 300 L204 236 L224 300 Z M246 300 L258 266 L272 300 Z" fill="#17122b" stroke="rgba(181,155,255,.24)" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}

function Backdrop() {
  const skyRef = useRef(null)

  // Stars above, snow falling in front of everything
  useEffect(() => {
    const star = glowSprite('rgba(222,212,255,.8)')
    const flake = glowSprite('rgba(236,240,255,.75)')
    let stars = [], snow = []
    return runSky(skyRef.current, {
      scatter(w, phone) {
        stars = Array.from({ length: phone ? 55 : 120 }, () => {
          const big = Math.random() < 0.08
          return { fx: Math.random(), fy: Math.pow(Math.random(), 1.4) * 0.55, s: big ? 5 + Math.random() * 3 : 1.6 + Math.random() * 2, ph: Math.random() * 6.28, sp: .4 + Math.random() * 1.3, base: big ? .7 : .22 + Math.random() * .4 }
        })
        snow = Array.from({ length: phone ? 45 : 110 }, () => {
          const near = Math.random()
          return { fx: Math.random(), fy: Math.random(), near, s: 2 + near * near * 6, fall: .018 + near * .04, sway: .006 + Math.random() * .014, ph: Math.random() * 6.28, sp: .25 + Math.random() * .5 }
        })
      },
      draw(ctx, now, { w, h }) {
        const t = now * 0.001
        ctx.globalCompositeOperation = 'lighter'
        for (const s of stars) {
          ctx.globalAlpha = s.base * (0.55 + 0.45 * Math.sin(t * s.sp + s.ph))
          ctx.drawImage(star, s.fx * w - s.s / 2, s.fy * h - s.s / 2, s.s, s.s)
        }
        for (const f of snow) {
          const y = ((f.fy + t * f.fall) % 1.05) * h - 8
          const x = ((f.fx + t * .006 * (.4 + f.near) + f.sway * Math.sin(t * f.sp + f.ph)) % 1 + 1) % 1 * w
          ctx.globalAlpha = .18 + f.near * .42
          ctx.drawImage(flake, x - f.s / 2, y, f.s, f.s)
        }
      },
    })
  }, [])

  return (
    <div className="jot-backdrop" aria-hidden="true">
      <div className="jot-sky" />

      {/* northern lights */}
      <div className="jot-aurora jot-aurora-a" />
      <div className="jot-aurora jot-aurora-b" />

      <div className="jot-moon"><div className="jot-moon-halo" /><div className="jot-moon-disc" /></div>
      <RuneRing />

      <Range className="jot-far" points={FAR} depth={46} fill="#1b1633" face="rgba(181,155,255,.07)" snow="rgba(205,214,240,.34)" />
      <Giant className="jot-giant-watch" />
      <Range className="jot-mid" points={MID} depth={52} fill="#14102a" face="rgba(181,155,255,.06)" snow="rgba(205,214,240,.26)" />
      <div className="jot-walk"><Giant className="jot-giant-walk" /></div>
      <Range className="jot-near" points={NEAR} depth={40} fill="#0e0b1c" face="rgba(181,155,255,.045)" snow="rgba(205,214,240,.17)" />

      {/* snow fields, with ice standing at both edges */}
      <svg className="jot-field" viewBox="0 0 1600 160" preserveAspectRatio="none">
        <path d="M0 60 C220 20 420 26 640 58 S1100 96 1600 34 V160 H0 Z" fill="#110d20" stroke="rgba(205,214,240,.16)" strokeWidth="1" />
        <path d="M0 104 C260 78 520 122 820 104 S1340 74 1600 108 V160 H0 Z" fill="#0b0815" stroke="rgba(181,155,255,.16)" strokeWidth="1" />
      </svg>
      <Shards className="jot-shards-left" />
      <Shards className="jot-shards-right" />

      <canvas ref={skyRef} className="jot-snow" />
      <div className="jot-vignette" />
    </div>
  )
}

// A ring of runes around a six-pointed frost flower; turns slowly.
function RuneRing() {
  return (
    <svg className="jot-ring" viewBox="0 0 200 200">
      <defs><path id="jot-ring-path" d="M100 100m-86 0a86 86 0 1 1 172 0a86 86 0 1 1-172 0" /></defs>
      <circle cx="100" cy="100" r="97" />
      <circle cx="100" cy="100" r="93" strokeDasharray="3 4" />
      <circle cx="100" cy="100" r="78" />
      <text><textPath href="#jot-ring-path" textLength="536">ᛃ ᚢ ᛏ ᚢ ᚾ ᚺ ᛖ ᛁ ᛗ · ᚦ ᚱ ᛁ ᛗ ᚱ · ᛊ ᚲ ᚨ ᛞ ᛁ · ᚢ ᛏ ᚷ ᚨ ᚱ ᛞ · ᛁ ᛊ ᚨ ·</textPath></text>
      {[0, 60, 120, 180, 240, 300].map(a => (
        <path key={a} d="M100 100 V44 M100 62 l-9 -9 M100 62 l9 -9 M100 78 l-7 -7 M100 78 l7 -7" transform={`rotate(${a} 100 100)`} />
      ))}
    </svg>
  )
}

// Drawn once: typing in a filter must not draw the landscape again
export default memo(Backdrop)
