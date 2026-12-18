import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The offline service worker fetches cover images itself (to cache them), and
// a worker's fetches are governed by connect-src, not img-src. If an image
// host is missing here, every poster from it fails to load once the service
// worker is installed.
const root = fileURLToPath(new URL('../..', import.meta.url))
const vercel = JSON.parse(readFileSync(root + 'vercel.json', 'utf8'))
const viteConfig = readFileSync(root + 'vite.config.js', 'utf8')

const csp = vercel.headers
  .flatMap(h => h.headers)
  .find(h => h.key === 'Content-Security-Policy').value
const directive = name => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(name + ' ')) || '').split(/\s+/).slice(1)

describe('Content-Security-Policy', () => {
  it('lets the service worker fetch every cover host it caches', () => {
    const connect = directive('connect-src')
    for (const host of ['s4.anilist.co', 'image.tmdb.org']) {
      expect(viteConfig).toContain(host.replace(/\./g, '\\.'))
      expect(connect).toContain(`https://${host}`)
    }
  })

  it('allows images from any https host', () => {
    expect(directive('img-src')).toContain('https:')
  })

  it('lets the Google sign-in button load and run', () => {
    expect(directive('script-src')).toContain('https://accounts.google.com/gsi/client')
    expect(directive('style-src')).toContain('https://accounts.google.com/gsi/style')
    expect(directive('frame-src')).toContain('https://accounts.google.com/gsi/')
    expect(directive('connect-src')).toContain('https://accounts.google.com/gsi/')
  })
})
