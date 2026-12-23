import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import ProfileIcon from '../../components/ProfileIcon'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import './Yggdrasil.css'

// Landing page. Page 1 is the living World Tree; "Enter the Tree" dives into
// the gate at its foot and reveals page 2, the realm choice: four arched
// gates on laptops, realms hanging down the trunk on phones. Choosing a realm
// grows its painting to fill the screen, then routes into it.

const REALMS = [
  {
    id: 'alfheim', name: 'Alfheim', subtitle: 'Realm of Anime', path: '/alfheim', accent: '#4ADE80',
    image: '/landing/alfheim.webp', runes: 'ᚨ ᛚ ᚠ ᚺ ᛖ ᛁ ᛗ', nature: 'Elves · Sky · Wonder',
    description: 'Where spirits dance between worlds, boundless and eternal',
  },
  {
    id: 'valhalla', name: 'Valhalla', subtitle: 'Realm of Manga', path: '/valhalla', accent: '#C084FC',
    image: '/landing/valhalla.webp', runes: 'ᚹ ᚨ ᛚ ᚺ ᚨ ᛚ ᛚ ᚨ', nature: 'Warriors · Glory · Eternity',
    description: 'Hall of the chosen, where legends are written in ink and fate',
  },
  {
    id: 'midgard', name: 'Midgard', subtitle: 'Realm of Drama', path: '/midgard', accent: '#38BDF8',
    image: '/landing/midgard.webp', runes: 'ᛗ ᛁ ᛞ ᚷ ᚨ ᚱ ᛞ', nature: 'Mortals · Fire · Truth',
    description: 'The world of mortals, where stories burn brightest of all',
  },
  {
    // Midgard's painting until Jotunheim has its own: add it as
    // /landing/jotunheim.webp and jotunheim_thumb.webp (see ProfilePage)
    id: 'jotunheim', name: 'Jotunheim', subtitle: 'Realm of Cinema', path: '/jotunheim', accent: '#CDD6F0',
    image: '/landing/midgard.webp', runes: 'ᛃ ᚢ ᛏ ᚢ ᚾ ᚺ ᛖ ᛁ ᛗ', nature: 'Giants · Ice · Legend',
    description: 'Land of the giants, where the tallest tales are told',
  },
]

// Where the halo, the glowing trunk vein and the gate sit inside each
// painting, as fractions of the image (wide = laptop art, tall = phone art).
const FEATURES = {
  wide: { halo: [.5, .508, .339], vein: [.5, .16, .55, .012], door: [.5, .675, .055, .13] },
  tall: { halo: [.5, .294, .398], vein: [.5, .26, .56, .016], door: [.5, .567, .085, .075] },
}

const PHONE_QUERY = '(max-width: 760px)'
const ENTER_TEXT = 'ENTER THE TREE'
const SCRAMBLE_RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞ'
const NAME_RUNES = 'ᛃᚷᚷᛞᚱᚨᛊᛁᛚ' // "Yggdrasil"
const ARCH = 'M0 150V46C0 16 30 4 50 0c20 4 50 16 50 46v104z'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Fit the painting like object-fit: cover, cropping more from the bottom than
// the crown, so overlays can be pinned to features of the art.
function computeFit(img) {
  const iw = img.naturalWidth, ih = img.naturalHeight
  const W = window.innerWidth, H = window.innerHeight
  const s = Math.max(W / iw, H / ih)
  const w = iw * s, h = ih * s
  return { x: (W - w) / 2, y: Math.min(0, (H - h) * .3), w, h, kind: iw < ih ? 'tall' : 'wide' }
}

// Realm emblems, drawn as one stroke family. Deliberately not the valknut or
// othala, which hate groups have adopted.
function Emblem({ id }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {id === 'alfheim' && <>
        <path d="M24 3l4.2 13.2L41 10l-6.2 12.8L48 24l-13.2 1.2L41 38l-12.8-6.2L24 45l-4.2-13.2L7 38l6.2-12.8L0 24l13.2-1.2L7 10l12.8 6.2z" transform="translate(4.3 4.3) scale(.82)" />
        <circle cx="24" cy="24" r="5.5" />
      </>}
      {id === 'valhalla' && <>
        <path d="M8 40 40 8M8 8l32 32M40 8l-1-6 6 1zM8 8 9 2 3 3z" />
        <circle cx="24" cy="24" r="12.5" />
        <circle cx="24" cy="24" r="3.6" />
        <path d="M24 11.5v9M24 27.5v9M11.5 24h9M27.5 24h9" />
      </>}
      {id === 'midgard' && <>
        <path d="M37 13.5A16 16 0 1 0 39.5 28" />
        <path d="M39.5 28c2.6-.6 4.6-2.6 4.6-5.2s-2.4-4.2-5-3.6c-1.6.4-2.4 1.8-2.2 3.4M37 13.5l-2.6-3.8M37 13.5l1.6-4.2" />
        <circle cx="24" cy="24" r="7" />
        <path d="M17.5 24h13M24 17v14" />
      </>}
      {id === 'jotunheim' && <>
        <path d="M3 40 17 15l7 11 6-9 15 23zM12.5 23l4.5 4 3.5-5M26.5 22l3.5 3.5 4-2.5" />
        <circle cx="33" cy="8" r="3.6" />
        <path d="M9 45h30" />
      </>}
    </svg>
  )
}

function Chars({ text, base, step }) {
  return [...text].map((ch, i) => (
    <span key={i} className="ygg-ch" style={{ '--i': i, animationDelay: `${base + i * step}ms` }}>
      {ch === ' ' ? ' ' : ch}
    </span>
  ))
}

const PHASE_KEY = 'ygg:landing-phase'

function Gate({ realm, index, onChoose, art }) {
  return (
    <button
      type="button" className="ygg-gate" data-pos={index}
      style={{ '--i': index, '--accent': realm.accent }}
      aria-label={`${realm.name}, ${realm.subtitle}`}
      onClick={e => onChoose(realm, e.currentTarget)}
    >
      <span className="ygg-gate-art">{art && <img src={realm.image} alt="" decoding="async" fetchPriority="low" />}</span>
      <svg className="ygg-gate-frame" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
        <path className="f1" d={ARCH} />
        <path className="f2" d="M5 150V48C5 21 32 10 50 6c18 4 45 15 45 42v102" />
      </svg>
      <span className="ygg-threshold" aria-hidden="true" />
      <span className="ygg-keystone"><Emblem id={realm.id} /></span>
      <span className="ygg-gate-body">
        <span className="ygg-runes" aria-hidden="true">{realm.runes}</span>
        <span className="ygg-rule" aria-hidden="true" />
        <span className="ygg-name">{realm.name}</span>
        <span className="ygg-sub">{realm.subtitle}</span>
        <span className="ygg-more">
          <span>
            <span className="ygg-nature">{realm.nature}</span>
            <span className="ygg-desc">{realm.description}</span>
          </span>
        </span>
      </span>
    </button>
  )
}

function Branch({ realm, index, onChoose, art }) {
  return (
    <button
      type="button" className="ygg-node"
      style={{ '--i': index, '--accent': realm.accent }}
      aria-label={`${realm.name}, ${realm.subtitle}`}
      onClick={e => onChoose(realm, e.currentTarget)}
    >
      <span className="ygg-medal">
        <svg className="ygg-medal-ring" viewBox="0 0 100 100" aria-hidden="true">
          <defs><path id={`ygg-mr-${realm.id}`} d="M50 50m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0" /></defs>
          <circle cx="50" cy="50" r="49.5" />
          <text><textPath href={`#ygg-mr-${realm.id}`} textLength="280">{`${realm.runes} · `.repeat(3)}</textPath></text>
        </svg>
        <span className="ygg-medal-img">{art && <img src={realm.image} alt="" decoding="async" fetchPriority="low" />}</span>
        <span className="ygg-emblem"><Emblem id={realm.id} /></span>
      </span>
      <span className="ygg-name">{realm.name}</span>
      <span className="ygg-sub">{realm.subtitle}</span>
      <span className="ygg-card">
        <span className="ygg-nature">{realm.nature}</span>
        <span className="ygg-desc">{realm.description}</span>
      </span>
    </button>
  )
}

export default function Yggdrasil() {
  const navigate = useNavigate()
  const isPhone = useMediaQuery(PHONE_QUERY)
  const layout = isPhone ? 'branches' : 'gates'
  // Within one visit, coming Back from a realm returns to the realm choice
  // rather than replaying the tree.
  usePageTitle(null)
  const [phase, setPhaseState] = useState(() => (sessionStorage.getItem(PHASE_KEY) === 'realms' ? 'realms' : 'tree'))
  const setPhase = useCallback(p => { sessionStorage.setItem(PHASE_KEY, p); setPhaseState(p) }, [])
  // The realm paintings (~2 MB) load only once you head for the realms.
  const [artReady, setArtReady] = useState(phase === 'realms')
  const warmArt = useCallback(() => setArtReady(true), [])
  const [diving, setDiving] = useState(false)
  const [intro, setIntro] = useState(false)
  const [fit, setFit] = useState(null)

  const stageRef = useRef(null)
  const treeRef = useRef(null)
  const parRef = useRef(null)
  const mistRef = useRef(null)
  const motesRef = useRef(null)
  const flashRef = useRef(null)
  const titleRef = useRef(null)
  const runeRowRef = useRef(null)
  const liveRef = useRef(null)
  const enterRef = useRef(null)
  const realmTitleRef = useRef(null)
  const travelRef = useRef(null)
  const travelNameRef = useRef(null)
  const busy = useRef(false)
  const timers = useRef([])
  const scrambleTimer = useRef(null)

  const later = useCallback((fn, ms) => { timers.current.push(setTimeout(fn, ms)) }, [])
  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    clearTimeout(scrambleTimer.current)
  }, [])

  // Fit the painting; refit on resize and when <picture> swaps art.
  useEffect(() => {
    const img = treeRef.current
    const update = () => { if (img.naturalWidth) setFit(computeFit(img)) }
    const onLoad = () => { update(); setIntro(true) }
    if (img.complete && img.naturalWidth) onLoad()
    img.addEventListener('load', onLoad)
    let t
    const onResize = () => { clearTimeout(t); t = setTimeout(update, 120) }
    window.addEventListener('resize', onResize)
    return () => { img.removeEventListener('load', onLoad); window.removeEventListener('resize', onResize); clearTimeout(t) }
  }, [])

  // "ENTER THE TREE" resolves out of runes.
  const scramble = useCallback((duration, delay) => {
    const live = liveRef.current
    if (!live || prefersReducedMotion()) return
    clearTimeout(scrambleTimer.current)
    const start = performance.now() + delay
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / duration)
      if (p < 0) { scrambleTimer.current = setTimeout(tick, 40); return }
      const shown = Math.floor(p * ENTER_TEXT.length)
      live.textContent = [...ENTER_TEXT]
        .map((c, i) => (c === ' ' || i < shown ? c : SCRAMBLE_RUNES[(Math.random() * SCRAMBLE_RUNES.length) | 0]))
        .join('')
      if (p < 1) scrambleTimer.current = setTimeout(tick, 45)
    }
    tick()
  }, [])
  useEffect(() => { scramble(1300, 2300) }, [scramble])

  // An occasional glint along the title and rune line (not a constant repaint).
  useEffect(() => {
    if (prefersReducedMotion()) return
    const shine = () => {
      if (document.hidden) return
      for (const el of [titleRef.current, runeRowRef.current]) {
        if (!el) continue
        el.classList.remove('is-shine'); void el.offsetWidth; el.classList.add('is-shine')
      }
    }
    const first = setTimeout(shine, 3200)
    const every = setInterval(shine, 9000)
    return () => { clearTimeout(first); clearInterval(every) }
  }, [])

  // Pointer parallax + drifting motes, in one animation loop that pauses when
  // the tab is hidden. Transforms are written directly to the two layers that
  // move, and only while the pointer is still settling.
  useEffect(() => {
    const reduce = prefersReducedMotion()
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const cv = motesRef.current, ctx = cv.getContext('2d')
    let tx = 0, ty = 0, mx = 0, my = 0, motes = [], raf = 0, last = performance.now()

    const sprite = color => {
      const c = document.createElement('canvas'); c.width = c.height = 64
      const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.18, color); grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64)
      return c
    }
    const teal = sprite('rgba(150,255,220,.7)'), gold = sprite('rgba(255,210,120,.7)')
    const spawn = anywhere => ({
      x: Math.random() * window.innerWidth, y: anywhere ? Math.random() * window.innerHeight : window.innerHeight + 20,
      r: 1 + Math.random() * 2.6, vy: .12 + Math.random() * .4, ph: Math.random() * 6.28, sw: .4 + Math.random(),
      d: .3 + Math.random() * .7, s: Math.random() < .75 ? teal : gold,
    })
    const size = () => {
      cv.width = window.innerWidth; cv.height = window.innerHeight
      const phone = window.matchMedia(PHONE_QUERY).matches
      const n = reduce ? 0 : Math.min(phone ? 28 : 64, Math.round(window.innerWidth * window.innerHeight / 18000))
      motes = Array.from({ length: n }, () => spawn(true))
    }
    const frame = now => {
      const dt = Math.min(48, now - last) / 16.7; last = now
      if (Math.abs(tx - mx) + Math.abs(ty - my) > .0008) {
        mx += (tx - mx) * .06 * dt; my += (ty - my) * .06 * dt
        if (parRef.current) parRef.current.style.transform = `translate3d(${(mx * -14).toFixed(2)}px, ${(my * -10).toFixed(2)}px, 0)`
        if (mistRef.current) mistRef.current.style.transform = `translate3d(${(mx * 22).toFixed(2)}px, 0, 0)`
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.globalCompositeOperation = 'lighter'
      const fast = stageRef.current?.dataset.phase === 'realms' ? 1.8 : 1
      for (const p of motes) {
        p.y -= p.vy * dt * fast
        p.x += Math.sin(now * .0006 * p.sw + p.ph) * .3 * dt
        if (p.y < -20) Object.assign(p, spawn(false))
        const s = p.r * 7 * p.d
        ctx.globalAlpha = (.25 + .75 * Math.abs(Math.sin(now * .0012 * p.sw + p.ph))) * p.d
        ctx.drawImage(p.s, p.x - mx * 26 * p.d - s / 2, p.y - my * 16 * p.d - s / 2, s, s)
      }
      raf = requestAnimationFrame(frame)
    }
    const run = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame) }
    const onMove = e => { tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1 }
    const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : run())
    let rt
    const onResize = () => { clearTimeout(rt); rt = setTimeout(size, 150) }

    size(); run()
    if (fine && !reduce) window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf); clearTimeout(rt)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const enterTree = () => {
    if (busy.current || phase !== 'tree') return
    busy.current = true
    warmArt()
    const reduce = prefersReducedMotion()
    setDiving(true)
    if (!reduce) flashRef.current?.animate([{ opacity: 0 }, { opacity: .9, offset: .4 }, { opacity: 0 }], { duration: 1400, easing: 'ease-in-out' })
    later(() => {
      setPhase('realms')
      setDiving(false)
      later(() => { busy.current = false; realmTitleRef.current?.focus({ preventScroll: true }) }, 700)
    }, reduce ? 0 : 520)
  }

  const backToTree = useCallback(() => {
    if (busy.current) return
    busy.current = true
    setPhase('tree')
    scramble(700, 300)
    later(() => { busy.current = false; enterRef.current?.focus({ preventScroll: true }) }, 700)
  }, [later, scramble, setPhase])

  useEffect(() => {
    if (phase !== 'realms') return
    const onKey = e => { if (e.key === 'Escape') backToTree() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, backToTree])

  // The chosen realm's painting grows from its gate/medallion to fill the
  // screen, its name rises, then we route into the realm.
  const chooseRealm = (realm, el) => {
    if (busy.current) return
    busy.current = true
    const reduce = prefersReducedMotion()
    const t = travelRef.current
    const art = (el.querySelector('.ygg-gate-art, .ygg-medal-img') || el).getBoundingClientRect()
    const W = window.innerWidth, H = window.innerHeight
    const isGate = el.classList.contains('ygg-gate')
    const rx = art.width / 2, ry = isGate ? art.height * .31 : art.height / 2, br = isGate ? 0 : art.height / 2
    t.style.setProperty('--accent', realm.accent)
    t.style.backgroundImage = `url(${realm.image})`
    travelNameRef.current.textContent = realm.name
    t.style.opacity = 1
    t.classList.add('is-go')
    t.animate([
      { clipPath: `inset(${art.top}px ${W - art.right}px ${H - art.bottom}px ${art.left}px round ${rx}px ${rx}px ${br}px ${br}px / ${ry}px ${ry}px ${br}px ${br}px)` },
      { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0px 0px / 0px 0px 0px 0px)' },
    ], { duration: reduce ? 1 : 1100, easing: 'cubic-bezier(.75,0,.2,1)', fill: 'forwards' })
    later(() => navigate(realm.path), reduce ? 0 : 1500)
  }

  // Overlay positions follow the fitted painting.
  const f = fit && FEATURES[fit.kind]
  const sceneStyle = fit ? {
    left: fit.x, top: fit.y, width: fit.w, height: fit.h,
    '--ox': `${f.door[0] * fit.w}px`, '--oy': `${f.door[1] * fit.h}px`,
  } : undefined
  const haloSize = fit ? 2 * f.halo[2] * fit.w * (100 / 97) : 0
  const haloStyle = fit ? { left: f.halo[0] * fit.w - haloSize / 2, top: f.halo[1] * fit.h - haloSize / 2, width: haloSize, height: haloSize } : { display: 'none' }
  const veinStyle = fit ? { left: (f.vein[0] - f.vein[3]) * fit.w, top: f.vein[1] * fit.h, width: f.vein[3] * 2 * fit.w, height: (f.vein[2] - f.vein[1]) * fit.h } : { display: 'none' }
  const doorStyle = fit ? { left: (f.door[0] - f.door[2]) * fit.w, top: (f.door[1] - f.door[3]) * fit.h, width: f.door[2] * 2 * fit.w, height: f.door[3] * 2 * fit.h } : { display: 'none' }
  const stageStyle = fit ? { '--fx': `${fit.x + f.door[0] * fit.w}px`, '--fy': `${fit.y + f.door[1] * fit.h}px` } : undefined

  const classes = ['ygg', intro && 'is-intro', diving && 'is-diving'].filter(Boolean).join(' ')

  return (
    <div ref={stageRef} className={classes} data-phase={phase} data-layout={layout} style={stageStyle}>
      <div ref={parRef} className="ygg-par">
        <div className="ygg-scene" style={sceneStyle}>
          <picture>
            <source media="(max-aspect-ratio: 4/5)" srcSet="/landing/yggdrasil_mobile.webp" />
            <img ref={treeRef} className="ygg-tree" src="/landing/yggdrasil.webp" alt="" fetchPriority="high" />
          </picture>
          <img className="ygg-tree-blur" src="/landing/yggdrasil_blur.webp" alt="" aria-hidden="true" />
          <div className="ygg-halo" style={haloStyle} aria-hidden="true">
            <svg className="ygg-ring ygg-ring-outer" viewBox="0 0 200 200">
              <defs><path id="ygg-ring-a" d="M100 100m-90 0a90 90 0 1 1 180 0a90 90 0 1 1-180 0" /></defs>
              <circle cx="100" cy="100" r="97" /><circle cx="100" cy="100" r="84" />
              <text><textPath href="#ygg-ring-a" textLength="565">ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ · ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ · ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ · ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ · ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ</textPath></text>
            </svg>
            <svg className="ygg-ring ygg-ring-inner" viewBox="0 0 200 200">
              <defs><path id="ygg-ring-b" d="M100 100m-74 0a74 74 0 1 0 148 0a74 74 0 1 0-148 0" /></defs>
              <circle cx="100" cy="100" r="70" strokeDasharray="1 5" />
              <text><textPath href="#ygg-ring-b" textLength="460">ᛃ ᚷ ᚷ ᛞ ᚱ ᚨ ᛊ ᛁ ᛚ · ᛃ ᚷ ᚷ ᛞ ᚱ ᚨ ᛊ ᛁ ᛚ · ᛃ ᚷ ᚷ ᛞ ᚱ ᚨ ᛊ ᛁ ᛚ</textPath></text>
            </svg>
          </div>
          <div className="ygg-vein" style={veinStyle} aria-hidden="true"><i /></div>
          <div className="ygg-door" style={doorStyle} aria-hidden="true" />
        </div>
      </div>

      <div className="ygg-rays" aria-hidden="true" />
      <div ref={mistRef} className="ygg-mist ygg-mist-a" aria-hidden="true" />
      <div className="ygg-mist ygg-mist-b" aria-hidden="true" />
      <canvas ref={motesRef} className="ygg-motes" aria-hidden="true" />
      <div className="ygg-shade" aria-hidden="true" />
      <div className="ygg-dim" aria-hidden="true" />
      <div ref={flashRef} className="ygg-flash" aria-hidden="true" />

      <div className="ygg-profile">
        <ProfileIcon borderColor="rgba(201,168,76,0.45)" size={isPhone ? 34 : 38} />
      </div>

      {/* Page 1: the tree */}
      <section className="ygg-tree-ui" aria-label="Yggdrasil" inert={phase !== 'tree'}>
        <div className="ygg-crest">
          <h1 ref={titleRef} className="ygg-title"><span className="ygg-sr">Yggdrasil</span><span aria-hidden="true"><Chars text="YGGDRASIL" base={200} step={80} /></span></h1>
          <p className="ygg-subtitle"><span className="ygg-sr">Keeper of Worlds</span><span aria-hidden="true"><Chars text="Keeper of Worlds" base={1150} step={40} /></span></p>
        </div>
        <div className="ygg-enter-wrap">
          <button ref={enterRef} type="button" className="ygg-rune-btn" aria-label="Enter the tree" onClick={enterTree} onMouseEnter={() => { scramble(450, 0); warmArt() }} onFocus={warmArt} onPointerDown={warmArt}>
            <span className="ygg-orn" aria-hidden="true" />
            <span className="ygg-scramble">
              <span className="ygg-ghost" aria-hidden="true">{ENTER_TEXT}</span>
              <span ref={liveRef} aria-hidden="true">{ENTER_TEXT}</span>
            </span>
            <span className="ygg-orn" aria-hidden="true" />
          </button>
          <p ref={runeRowRef} className="ygg-rune-row" aria-hidden="true">
            {[...NAME_RUNES].map((c, i) => <span key={i} style={{ '--i': i }}>{c}</span>)}
          </p>
        </div>
      </section>

      {/* Page 2: choose a realm */}
      <section className="ygg-realm-ui" aria-label="Choose a realm" inert={phase !== 'realms'}>
        <header className="ygg-realm-head">
          <p className="ygg-await">The Nine Realms Await</p>
          <h2 ref={realmTitleRef} className="ygg-realm-title" tabIndex={-1}>Yggdrasil</h2>
          <div className="ygg-braid" aria-hidden="true" />
        </header>
        <div className={`ygg-realms ${layout === 'gates' ? 'ygg-gates' : 'ygg-branches'}`}>
          {REALMS.map((realm, i) => (layout === 'gates'
            ? <Gate key={realm.id} realm={realm} index={i} onChoose={chooseRealm} art={artReady} />
            : <Branch key={realm.id} realm={realm} index={i} onChoose={chooseRealm} art={artReady} />))}
        </div>
        <button type="button" className="ygg-back" onClick={backToTree}>
          <svg className="ygg-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Return to the Tree
        </button>
      </section>

      <div ref={travelRef} className="ygg-travel" aria-hidden="true"><p ref={travelNameRef} className="ygg-travel-name" /></div>
    </div>
  )
}
