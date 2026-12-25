// Bifrost: a bridge of light over still water, leading to the hall at the
// centre of the worlds, with the four realms on the shores around it.
// Everything is drawn in code, so it is sharp at any size.
import { MARGIN, TAU, clamp, drawLayers, drawSprites, layout, lerp, rng } from './art'
import { PROGRAMS } from './shaders'

const MAX_PIXELS = 3e6
const GROW_SECONDS = 4
const DIVE_MS = 1900
const NOISE_UNIT = 7 // texture unit that keeps the noise tile
const ease = v => 1 - Math.pow(1 - clamp(v), 3)

// Start points of the sparks, snow, fireflies, lights on the bridge and smoke
function makeAir(L) {
  const r = rng(5), out = [], { val, jot, mid, w, h, water, s, tall } = L
  const add = (n, kind, place) => { for (let i = 0; i < n; i++) out.push(...place(), r(), r(), kind, r() * TAU, r(), 0) }
  add(26, 0, () => [val.x + (r() - .5) * 170 * s, val.y - 20 * s])
  add(tall ? 40 : 70, 1, () => [jot.x + (r() - .5) * 340 * s, jot.y])
  const v = val.k * s, m = mid.k * s
  add(9, 4, () => [val.x - 90 * v, val.y - 104 * v]); add(9, 4, () => [val.x + 90 * v, val.y - 104 * v])
  add(7, 4, () => [mid.x - 2 * m, mid.y - 42 * m]); add(7, 4, () => [mid.x + 44 * m, mid.y - 30 * m])
  add(tall ? 12 : 26, 2, () => { const left = r() < .5; return [left ? r() * w * .3 : w - r() * w * .3, h - r() * 200 * s] })
  add(tall ? 26 : 46, 3, () => { const y = water + Math.pow(r(), .7) * (h - water); return [w / 2 + (r() - .5) * 2 * (15 * s + (y - water) * (tall ? .62 : .86)), y] })
  return out
}

// One tile of random values. Matches hash() in the shaders.
function noiseTile(n) {
  const d = new Float32Array(n * n), fract = v => v - Math.floor(v)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = fract(x * .1031), b = fract(y * .1031), c = a
    const k = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
    a += k; b += k; c += k; d[y * n + x] = fract((a + b) * c)
  }
  return d
}

// Without a graphics chip the processor would have to draw every frame.
function hasNoChip(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
}

/**
 * Starts the scene on a canvas. Resolves to null where WebGL2 is missing.
 * still: one picture, no movement. settled: skip the opening.
 * active: false waits for setActive(true) before drawing anything.
 * cancelled: asked after the wait below, in case the page has gone by then.
 */
export async function createBifrost(cv, { still: calm = false, settled = false, active = true, cancelled, onLost, onRestored } = {}) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
  if (!gl || gl.isContextLost()) return null
  let still = calm || hasNoChip(gl)

  let L, layers, ranges, scene, glow, haze, air, sprites
  let grown = still || settled ? 1 : 0, zoom = 1, flash = 0, hot = 0, hotTo = 0
  let mx = 0, my = 0, tx = 0, ty = 0, now = 24, quality = 1, slowFrames = 0, crawl = 0
  let stale = true, dead = false, raf = 0, last = 0, dive = 0, cur

  // ── small WebGL helpers ──
  const programs = {}
  const compile = (type, source) => { const o = gl.createShader(type); gl.shaderSource(o, source); gl.compileShader(o); return o }
  for (const [name, [vert, frag]] of Object.entries(PROGRAMS)) {
    const p = gl.createProgram(), shaders = [compile(gl.VERTEX_SHADER, vert), compile(gl.FRAGMENT_SHADER, frag)]
    shaders.forEach(o => gl.attachShader(p, o)); gl.linkProgram(p); programs[name] = { p, u: {}, shaders }
  }
  // The browser prepares them in the background where it can, so the page
  // doesn't freeze on a first visit.
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const preparing = () => Object.values(programs).some(({ p }) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))
  while (parallel && !gl.isContextLost() && preparing()) await new Promise(done => setTimeout(done, 16))
  if (cancelled?.()) { freePrograms(); return null }
  for (const { p, u, shaders } of Object.values(programs)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { freePrograms(); return null }
    shaders.forEach(o => gl.deleteShader(o))
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name) }
  }
  function freePrograms() { Object.values(programs).forEach(({ p }) => gl.deleteProgram(p)) }

  const smooth = mip => {
    if (mip) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }
  const texture = (canvas, mip) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); smooth(mip); return t
  }
  const target = (w, h) => {
    w = Math.max(1, w); h = Math.max(1, h)
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); smooth(false)
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    return { t, f, w, h }
  }
  const instances = data => {
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1) }
    gl.bindVertexArray(null); return { v, b, n: data.length / 8 }
  }
  const pick = name => {
    cur = programs[name]; gl.useProgram(cur.p); const { u } = cur
    gl.uniform1i(u.NZ, NOISE_UNIT); gl.uniform2f(u.V, L.w, L.h); gl.uniform1f(u.T, now); gl.uniform1f(u.G, grown); gl.uniform1f(u.Z, zoom)
    gl.uniform1f(u.W, L.water); gl.uniform1f(u.S, L.s); gl.uniform2f(u.M, mx, my); gl.uniform2f(u.C, L.door.x, L.door.y); return u
  }
  const bind = (t, unit, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(cur.u[name], unit) }
  const drawTo = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : cv.width, t ? t.h : cv.height) }
  const full = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  // a picture at x, y: turn, depth (how much it moves with the pointer), alpha, haze
  const quad = (t, x, y, w, h, { turn = 0, depth = 1, alpha = 1, haze: hz = [0, 0, 0, 0] } = {}) => {
    const u = pick('tex'); bind(t, 0, 'X'); gl.uniform4f(u.R, x, y, w, h); gl.uniform1f(u.A, turn); gl.uniform1f(u.D, depth)
    gl.uniform4f(u.K2, 1, 1, 1, alpha); gl.uniform4f(u.HZ, ...hz); full()
  }
  // a drawn layer, margin and all; the mountains fill just the screen, so they stretch a touch to cover the same
  const sheet = (t, depth, { haze: hz } = {}) => quad(t, L.w / 2, L.h / 2, L.w + 2 * MARGIN, L.h + 2 * MARGIN, { depth, haze: hz })
  const mountains = (t, depth) => quad(t, L.w / 2, L.h / 2, L.w + 24, -L.h, { depth })

  // ── everything that depends on the size of the screen ──
  function free() {
    layers?.forEach(t => gl.deleteTexture(t))
    for (const t of [...(ranges || []), scene, ...(glow || []), ...(haze || [])]) if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f) }
    if (air) { gl.deleteBuffer(air.b); gl.deleteVertexArray(air.v) }
  }
  function build() {
    stale = false; free()
    L = layout(cv.clientWidth || window.innerWidth, cv.clientHeight || window.innerHeight)
    const k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (L.w * L.h))) * quality
    const w = cv.width = Math.round(L.w * k), h = cv.height = Math.round(L.h * k)
    ranges = [0, 1, 2].map(() => target(w, h)); scene = target(w, h)
    glow = [target(w >> 2, h >> 2), target(w >> 2, h >> 2)]; haze = [target(w >> 4, h >> 4), target(w >> 4, h >> 4)]
    air = instances(makeAir(L)); layers = drawLayers(L, k).map(c => texture(c))
    // the mountains never change, so they are drawn once, seen straight on
    gl.disable(gl.BLEND); const view = [zoom, mx, my]; zoom = 1; mx = my = 0
    ranges.forEach((t, i) => { drawTo(t); const u = pick('range'); gl.uniform1f(u.K, i); gl.uniform1f(u.TA, L.tall ? 1 : 0); full() });
    [zoom, mx, my] = view
  }

  function render() {
    const { w, s, water, tall, moon, alf } = L, on = ease((grown - .35) / .6), sin = Math.sin
    const mist = e => { const u = pick('mist'); gl.uniform1f(u.E, e); full() }
    drawTo(scene); gl.disable(gl.BLEND)
    let u = pick('sky'); gl.uniform3f(u.N, moon.x, moon.y + (1 - ease(grown)) * 60 * s, moon.r); full()
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    // rune ring and ravens around the moon
    const ring = moon.r * 2.62 * (.94 + .06 * on)
    quad(sprites.ring, w / 2, moon.y, ring, ring, { turn: now * .016, depth: .16, alpha: .42 * on })
    const flight = (now * .011 + .32) % 1
    for (let i = 0; i < 7; i++) {
      const a = i - 3, size = (15 + (i * 7 % 5)) * s
      quad(sprites.bird, lerp(-.25, 1.25, flight) * w - (Math.abs(a) * 21 + i * 3) * s, moon.y - moon.r * .55 + (a * 13 + sin(now * .5 + i) * 5 - sin(flight * Math.PI) * 40) * s, size, size * .5 * (.35 + .65 * Math.abs(sin(now * 3.6 + i * 1.3))), { depth: .2, alpha: .9 })
    }

    // mountains, mist and the shores, back to front
    mountains(ranges[0].t, .22); mist(2.2); mountains(ranges[1].t, .4); mist(1.2)
    sheet(layers[0], .52, { haze: [.17, .36, .40, .5] })
    const k = alf.k * s, top = alf.y + 14 * k; u = pick('fall'); gl.uniform4f(u.R, alf.x + 152 * k, (top + water) / 2, 58 * k, water - top); gl.uniform1f(u.A, 0); gl.uniform1f(u.D, .52); full()
    mountains(ranges[2].t, .6); mist(.5); sheet(layers[1], .78)

    // the castle: a beam from its star, two drifting islands, then the halls
    quad(sprites.dot, w / 2, water - 402 * L.castle - 40 * s, 24 * s, (tall ? 420 : 250) * s, { alpha: on * (.26 + .06 * sin(now * .9)) })
    for (const [name, x, up, size, phase] of tall ? [['isleA', -150, 300, .8, 0], ['isleB', 158, 250, .62, 2]] : [['isleA', -226, 236, 1, 0], ['isleB', 236, 186, .78, 2]])
      quad(sprites[name], w / 2 + x * s, water - (up + sin(now * .55 + phase) * 5) * s, 125 * size * s, 187 * size * s, { turn: sin(now * .4 + phase) * .015, depth: .86, alpha: ease((grown - .3) / .5) })
    sheet(layers[2], 1)

    // glow around everything bright
    gl.disable(gl.BLEND)
    const blur = (from, to, dx, dy, threshold) => { drawTo(to); const v = pick('blur'); bind(from.t, 0, 'X'); gl.uniform2f(v.DI, dx / to.w, dy / to.h); gl.uniform1f(v.TH, threshold); full() }
    blur(scene, glow[1], 1, 0, .80); blur(glow[1], glow[0], 0, 1, 0); blur(glow[0], haze[1], 1, 0, 0); blur(haze[1], haze[0], 0, 1, 0)

    // to the screen: the scene, its reflection in the water, and the bridge
    drawTo(null); u = pick('end'); bind(scene.t, 0, 'X'); bind(glow[0].t, 1, 'Y1'); bind(haze[0].t, 2, 'Y2'); gl.uniform1f(u.FL, flash); gl.uniform1f(u.HO, hot); full()
    if (flash >= .98) return
    gl.enable(gl.BLEND); const alpha = 1 - flash
    const sw = (tall ? 88 : 112) * s, sh = sw * 280 / 440, sx = w / 2 + ((tall ? 172 : Math.min(L.half * .33, 255)) + sin(now * .05) * 14) * s, sy = water + (tall ? 46 : 40) * s, tilt = sin(now * .8) * .02
    quad(sprites.ship, sx, sy + sw * .22, sw, -sh * .8, { turn: -tilt, depth: 1.05, alpha: alpha * .3 })
    quad(sprites.ship, sx, sy - sw * .23 + sin(now * .9) * 1.2 * s, sw, sh, { turn: tilt, depth: 1.05, alpha, haze: [.12, .22, .30, .25] })
    pick('air'); bind(sprites.dot, 0, 'X'); gl.bindVertexArray(air.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, air.n); gl.bindVertexArray(null)
    sheet(layers[3], 1.5)
  }

  function frame(ms) {
    raf = requestAnimationFrame(frame)
    const wait = (ms - last) / 1000 || .016, dt = Math.min(.05, wait); last = ms
    crawl = wait > .15 ? crawl + 1 : 0
    if (crawl > 3 && !dive) { settle(); return }
    now += dt; grown = Math.min(1, grown + dt / GROW_SECONDS)
    hot += (hotTo - hot) * Math.min(1, dt * 5); mx += (tx - mx) * Math.min(1, dt * 2.5); my += (ty - my) * Math.min(1, dt * 2.5)
    if (dive) { const k = clamp((ms - dive) / DIVE_MS); zoom = 1 + Math.pow(k, 2.6) * 17; flash = Math.pow(clamp((k - .55) / .42), 1.7) }
    render()
    // A device that can't keep up gets a softer picture, and at worst a still one.
    if (grown < 1 || dive) return
    slowFrames = dt > .04 ? slowFrames + 1 : Math.max(0, slowFrames - .5)
    if (slowFrames <= 70) return
    slowFrames = 0
    if (quality > .55) { quality *= .8; build(); render() } else if (dt >= .05) settle()
  }
  // Too slow for movement: finish the picture and leave it at that.
  function settle() { cancelAnimationFrame(raf); still = true; grown = 1; hot = 0; render() }

  // Draws once when still, or keeps drawing while the scene is on screen.
  function run() {
    cancelAnimationFrame(raf)
    if (dead || !active || document.hidden) return
    if (stale) build()
    if (still) { render(); return }
    last = performance.now(); raf = requestAnimationFrame(frame)
  }

  let resizeTimer
  const sized = () => !!L && L.w === (cv.clientWidth || window.innerWidth) && L.h === (cv.clientHeight || window.innerHeight)
  const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (dead || sized()) return; stale = true; run() }, 160) }
  const onPointer = e => { if (e.pointerType === 'mouse') { tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1 } }
  const lost = e => { e.preventDefault(); cancelAnimationFrame(raf); dead = true; onLost?.() }
  const restored = () => onRestored?.()

  gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT); const noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noise)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 256, 0, gl.RED, gl.FLOAT, noiseTile(256))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0)
  sprites = Object.fromEntries(Object.entries(drawSprites()).map(([name, c]) => [name, texture(c, true)]))
  run()

  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', run)
  if (!still) window.addEventListener('pointermove', onPointer, { passive: true })
  cv.addEventListener('webglcontextlost', lost); cv.addEventListener('webglcontextrestored', restored)

  return {
    // Brightens the bridge while the button is pointed at.
    setHot(v) { hotTo = v ? 1 : 0 },
    // Flies over the bridge and through the door. Returns how long that takes.
    dive() { if (still || dead) return 0; hotTo = 1; dive = performance.now(); return DIVE_MS },
    // Back at the near shore, with the scene already grown.
    reset() { dive = 0; zoom = 1; flash = 0; grown = 1; hotTo = 0 },
    setActive(v) { if (active !== v) { active = v; run() } },
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', run); window.removeEventListener('pointermove', onPointer)
      cv.removeEventListener('webglcontextlost', lost); cv.removeEventListener('webglcontextrestored', restored)
      free(); Object.values(sprites).forEach(t => gl.deleteTexture(t)); gl.deleteTexture(noise); freePrograms()
    },
  }
}
