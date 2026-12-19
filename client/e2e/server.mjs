// End-to-end test server: the real app (Vite dev server) plus the real /api
// handlers against a throwaway in-memory MongoDB. Started by Playwright's
// webServer (see playwright.config.js); never used outside the tests.
//
// - /api/* is routed to the handler files the way Vercel routes them
//   (api/auth/[action].js, api/animetop10/[...params].js, ...), loaded with
//   Vite's SSR loader so their `./_lib/x.js` imports find the .ts sources.
// - Outgoing server-side fetch() is locked down: Brevo (sign-up codes) is
//   answered here and the code kept for the tests; anything else on the
//   internet throws, so a test can never reach a real service.
// - GET /__e2e/code?email= hands the tests the last emailed code. It exists
//   only on this server, not in the app.
// - Each test sends a cookie `e2e_ip`, used as the client IP, so the
//   per-network rate limits (5 sign-ups an hour...) don't leak across tests.

import { createServer as createViteServer } from 'vite'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { existsSync, statSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const apiDir = path.join(root, 'api')
const PORT = Number(process.env.E2E_PORT || 5199)

// ── Database ──────────────────────────────────────────────────────────────
const mongod = await MongoMemoryServer.create()

// Only what the handlers read. No VERCEL (so email.ts behaves like a real
// deployment with a key), no SENTRY_DSN, no TMDB_KEY, no GOOGLE_CLIENT_ID.
Object.assign(process.env, {
  MONGODB_URI: mongod.getUri('yggdrasil-e2e'),
  JWT_SECRET: 'e2e-jwt-secret-not-for-production',
  BREVO_API_KEY: 'e2e-fake',
  MAIL_FROM: 'e2e@yggdrasil.test',
  MAIL_FROM_NAME: 'Yggdrasil E2E',
  NODE_ENV: 'development',
})
for (const key of ['VERCEL', 'VERCEL_ENV', 'SENTRY_DSN', 'TMDB_KEY', 'GOOGLE_CLIENT_ID', 'ALLOWED_ORIGINS'])
  delete process.env[key]

// ── Outgoing fetch ────────────────────────────────────────────────────────
const codes = new Map() // email -> { code, purpose, at }
const realFetch = globalThis.fetch
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]'])

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url ?? String(input))
  if (url.hostname === 'api.brevo.com') {
    const body = JSON.parse(String(init.body || '{}'))
    const text = `${body.textContent || ''}\n${body.htmlContent || ''}`
    const code = text.match(/\b(\d{6})\b/)?.[1]
    for (const { email } of body.to || []) {
      codes.set(String(email).toLowerCase(), { code, subject: body.subject, at: Date.now() })
    }
    return new Response(JSON.stringify({ messageId: `<e2e-${Date.now()}@yggdrasil.test>` }), {
      status: 201, headers: { 'content-type': 'application/json' },
    })
  }
  if (LOCAL.has(url.hostname)) return realFetch(input, init)
  const message = `[e2e] blocked outgoing server fetch to ${url.origin}${url.pathname} — stub it in e2e/server.mjs`
  console.error(message)
  throw new Error(message)
}

// ── Vercel-style routing ──────────────────────────────────────────────────
const isFile = p => existsSync(p) && statSync(p).isFile()
const isDir = p => existsSync(p) && statSync(p).isDirectory()
const hidden = name => name.startsWith('_') || name.startsWith('.')

// Resolves /api/a/b/c to a handler file and the dynamic params it binds.
function resolveRoute(segments) {
  function walk(dir, i, params) {
    if (i === segments.length) {
      const index = path.join(dir, 'index.js')
      return isFile(index) ? { file: index, params } : null
    }
    const seg = segments[i]
    const last = i === segments.length - 1
    if (!hidden(seg)) {
      if (last && isFile(path.join(dir, `${seg}.js`))) return { file: path.join(dir, `${seg}.js`), params }
      if (isDir(path.join(dir, seg))) {
        const found = walk(path.join(dir, seg), i + 1, params)
        if (found) return found
      }
    }
    const entries = readdirSync(dir)
    for (const name of entries) {
      const m = name.match(/^\[([^.\]]+)\](\.js)?$/)
      if (!m) continue
      const next = { ...params, [m[1]]: decodeURIComponent(seg) }
      if (m[2] && last) return { file: path.join(dir, name), params: next }
      if (!m[2] && isDir(path.join(dir, name))) {
        const found = walk(path.join(dir, name), i + 1, next)
        if (found) return found
      }
    }
    for (const name of entries) {
      const m = name.match(/^\[\.\.\.([^\]]+)\]\.js$/)
      if (m) return { file: path.join(dir, name), params: { ...params, [m[1]]: segments.slice(i).map(decodeURIComponent) } }
    }
    return null
  }
  return walk(apiDir, 0, {})
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(s => s.trim().split('=')).filter(([k]) => k).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]))
}

function addVercelHelpers(res) {
  res.status = code => { res.statusCode = code; return res }
  res.json = payload => {
    if (!res.getHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
    return res
  }
  res.send = payload => {
    if (payload !== null && typeof payload === 'object' && !Buffer.isBuffer(payload)) return res.json(payload)
    res.end(payload)
    return res
  }
  return res
}

function apiPlugin() {
  return {
    name: 'e2e-vercel-api',
    // The dev config proxies /api to `vercel dev`; here the handlers run in
    // this process instead.
    config(config) {
      if (config.server) delete config.server.proxy
    },
    // `import x from './_lib/mongodb.js'` from a .js handler: the source is .ts.
    resolveId(source, importer) {
      if (!importer || !source.startsWith('.') || !source.endsWith('.js')) return null
      const abs = path.resolve(path.dirname(importer.split('?')[0]), source)
      if (!abs.startsWith(apiDir)) return null
      if (!existsSync(abs) && existsSync(abs.slice(0, -3) + '.ts')) return abs.slice(0, -3) + '.ts'
      return null
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

        if (url.pathname === '/__e2e/code') {
          const email = String(url.searchParams.get('email') || '').toLowerCase()
          const hit = codes.get(email)
          res.setHeader('content-type', 'application/json')
          res.statusCode = hit ? 200 : 404
          return res.end(JSON.stringify(hit || { message: 'no code sent to that address' }))
        }

        if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return next()
        addVercelHelpers(res)
        const segments = url.pathname.split('/').filter(Boolean).slice(1)
        const route = resolveRoute(segments)
        if (!route) return res.status(404).json({ message: `[e2e] no handler for ${url.pathname}` })

        const query = {}
        for (const [k, v] of url.searchParams) {
          query[k] = k in query ? [].concat(query[k], v) : v
        }
        Object.assign(query, route.params)
        req.query = query

        const cookies = parseCookies(req.headers.cookie)
        if (!req.headers['x-forwarded-for']) req.headers['x-forwarded-for'] = cookies.e2e_ip || '127.0.0.1'

        const raw = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? '' : await readBody(req)
        const type = String(req.headers['content-type'] || '')
        if (!raw) req.body = undefined
        else if (type.includes('application/json')) {
          try { req.body = JSON.parse(raw) } catch { return res.status(400).json({ message: 'Invalid JSON' }) }
        } else if (type.includes('application/x-www-form-urlencoded')) req.body = Object.fromEntries(new URLSearchParams(raw))
        else req.body = raw

        try {
          const mod = await server.ssrLoadModule(route.file)
          await mod.default(req, res)
          if (!res.writableEnded) res.end()
        } catch (err) {
          console.error(`[e2e] ${req.method} ${url.pathname} threw:`, err)
          if (!res.headersSent) res.status(500).json({ message: 'e2e handler crashed' })
          else res.end()
        }
      })
    },
  }
}

const server = await createViteServer({
  root,
  configFile: path.join(root, 'vite.config.js'),
  // Read no .env file: a developer's .env may hold a Sentry DSN or keys,
  // and the tests must not report to or call real services.
  envDir: here,
  plugins: [apiPlugin()],
  logLevel: 'warn',
  clearScreen: false,
  server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null },
})
await server.listen()
console.log(`[e2e] server ready on http://127.0.0.1:${PORT} (mongo ${process.env.MONGODB_URI})`)

let closing = false
async function shutdown() {
  if (closing) return
  closing = true
  await server.close().catch(() => {})
  await mongod.stop().catch(() => {})
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
