// Browser-level stubs for everything outside the app: AniList's GraphQL API,
// the TMDB and MangaUpdates proxies, and the cover image hosts. Anything
// else leaving the browser for the internet is aborted and recorded, so a
// test can't quietly depend on (or report to) a real service.
import zlib from 'node:zlib'
import { execute } from './graphql.js'
import { root as anilistRoot } from './anilistData.js'
import { tmdbResponse } from './tmdb.js'

// ── A real (tiny) PNG, so <img> elements load with naturalWidth > 0 ────────
function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(width, height, [r, g, b]) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => [r, g, b]).flat())])
  const raw = Buffer.concat(Array.from({ length: height }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}
export const POSTER_PNG = png(4, 6, [196, 140, 80])

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
}

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

/**
 * Installs the stubs on a browser context. `log` collects what went past
 * them: { blocked: [urls], missingFields: Set } for the test to check.
 */
export async function installStubs(context, log = { blocked: [], missingFields: new Set() }) {
  await context.route('https://graphql.anilist.co/**', async route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    let body
    try {
      const { query, variables } = req.postDataJSON()
      const data = execute(anilistRoot, query, variables || {}, { onMissing: f => log.missingFields.add(f) })
      body = { data }
    } catch (err) {
      body = { data: null, errors: [{ message: `e2e stub: ${err.message}`, status: 400 }] }
      log.blocked.push(`graphql error: ${err.message}`)
    }
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await context.route(url => LOCAL_HOSTS.has(url.hostname) && url.pathname === '/api/tmdb', async route => {
    const url = new URL(route.request().url())
    const { status, body } = tmdbResponse(Object.fromEntries(url.searchParams))
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  // No MangaUpdates match: Valhalla pages then show AniList data only.
  await context.route(url => LOCAL_HOSTS.has(url.hostname) && url.pathname === '/api/mangaupdates', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ match: null }) }))

  await context.route(url => url.hostname === 's4.anilist.co' || url.hostname === 'image.tmdb.org', route =>
    route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600' }, body: POSTER_PNG }))

  // Everything else off this machine (Sentry, YouTube, Google sign-in...).
  await context.route(
    url => !LOCAL_HOSTS.has(url.hostname) && !['graphql.anilist.co', 's4.anilist.co', 'image.tmdb.org'].includes(url.hostname) && /^https?:$/.test(url.protocol),
    route => {
      log.blocked.push(route.request().url())
      return route.abort('blockedbyclient')
    },
  )
  return log
}
