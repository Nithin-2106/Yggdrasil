import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon-32.png', 'favicon-64.png', 'apple-touch-icon.png', 'logo.png'],
      manifest: {
        name: 'Yggdrasil',
        short_name: 'Yggdrasil',
        description: 'Personal tracker for anime, manga, Asian dramas, and English series and movies across four Norse realms.',
        theme_color: '#080D1A',
        background_color: '#080D1A',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/logo_192.png', sizes: '192x192', type: 'image/png' },
          { src: '/logo.png', sizes: '512x512', type: 'image/png' },
          { src: '/logo_mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Bundled fonts too, so the installed app keeps its type offline.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          // Public TMDB proxy only. Personal /api data (lists, profile) is
          // never cached, so it can't be read by the next person on a shared
          // device after logout.
          {
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && url.pathname === '/api/tmdb',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'yggdrasil-tmdb-cache',
              networkTimeoutSeconds: 4,
              // A week, so Midgard's and Jotunheim's pages still open offline
              expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 7, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Landing art (tree, realms): kept once seen, so the installed app
          // doesn't open on an empty dark page when offline.
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/landing/'),
            // Served from cache at once, refreshed in the background, so
            // replaced artwork shows up on the next visit.
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'yggdrasil-landing-art',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Cover images — AniList, TMDB
          {
            urlPattern: ({ url }) =>
              /^(s4\.anilist\.co|image\.tmdb\.org)$/.test(url.hostname),
            // Cross-site <img> loads are opaque (status 0), so the worker can't
            // tell a good image from a CDN error. StaleWhileRevalidate shows
            // the saved copy but always refetches it, so a failed download
            // is replaced on the next view instead of sticking for 30 days.
            handler: 'StaleWhileRevalidate',
            options: {
              // v3: drops copies saved by the old cache-first rule, which
              // could hold an error response.
              cacheName: 'yggdrasil-cover-images-v3',
              // Cross-site images count as several MB each against the
              // browser's storage quota, so keep fewer and clear the cache
              // rather than fail when the quota is hit.
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  // `npm run dev` serves only the frontend. Run the API with `npx vercel dev`
  // (port 3000 by default) and /api is proxied to it; override the target
  // with API_PROXY_TARGET if it runs elsewhere.
  server: {
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  }
})