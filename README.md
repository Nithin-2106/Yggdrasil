# Yggdrasil

**A personal media tracker for anime, manga, Asian dramas, and English series and movies — four Norse-themed realms, one consistent design system, and a hardened serverless backend.**

[![CI](https://github.com/Nithin-2106/Yggdrasil/actions/workflows/ci.yml/badge.svg)](https://github.com/Nithin-2106/Yggdrasil/actions/workflows/ci.yml)

🔗 **Live:** [yggdrasil-realms.vercel.app](https://yggdrasil-realms.vercel.app/)

---

## Highlights

*30-second version, for anyone skimming:*

- **Full-stack TypeScript/JavaScript** app — React 19 frontend, Vercel serverless backend, MongoDB Atlas, four realms
- **JWT authentication** with rate-limited login/register and ownership-scoped data access on every route
- **Zod-validated, rate-limited, Sentry-monitored API** with a Vitest + GitHub Actions CI pipeline (lint → test → build)
- **Installable PWA** with a Workbox service worker and a partial TypeScript migration across the backend
- Built solo, from architecture to design system to deployment

---

## Why I built this

I originally built Yggdrasil because existing trackers split anime, manga, and Asian dramas across different platforms, each with its own UI and none of them talking to each other. I wanted a single application with a consistent design system, richer personal statistics than any of them offered, and offline support.

---

## Screenshots

*(Add images to a `docs/` folder and drop the paths in below — suggested shots:)*

| Screenshot | What it should show |
|---|---|
| `docs/landing.png` | The Yggdrasil hub — realm selection screen |
| `docs/dashboard.png` | A realm Dashboard — Trending row, Top 10 shelf, stat cards |
| `docs/info-page.png` | An Info page — hero art, ratings, Add to List modal open |
| `docs/mylist.png` | My List — sortable table with status tabs and score column |
| `docs/analytics.png` | The Analytics dashboard — genre breakdown + activity heatmap |
| `docs/mobile.png` | A realm on a phone-width viewport, showing the collapsed nav |

```md
![Yggdrasil landing page](./docs/landing.png)
![Realm dashboard](./docs/dashboard.png)
```

---

## What it does

Yggdrasil tracks status, progress, ratings, reviews, rewatch counts, custom tags, and curated Top 10 lists — split across four realms:

| Realm | Content | API |
|---|---|---|
| **Alfheim** | Anime | AniList GraphQL |
| **Valhalla** | Manga · Manhwa · Manhua | AniList GraphQL |
| **Midgard** | K/C/J-Dramas | TMDB |
| **Jotunheim** | English series and movies | TMDB |

Every realm ships the same page set: a Dashboard (trending, currently watching, Top 10, explore-and-shuffle), an Archive (airing, trending, most popular, top rated, recent and upcoming, by type, genre and year), live Search, a detail-rich Info page, and a sortable/filterable My List table.

Pages above the realms include Legends: ranked Top 10s of favourite actresses and actors, with their journey, your own photos and past rankings.

**Authentication** is JWT-based (one-year tokens, renewed automatically while you keep using the app, with a "sign out on all devices" option), gates all write actions (adding to a list, editing Top 10, reviews), and every API route checks the requester actually owns the record before returning or mutating it — never just that a valid token was presented.

---

## Features

- 📱 **Installable PWA** — a manifest + Workbox service worker cache the app shell, fonts, cover art (AniList/TMDB) and public TMDB responses, so the app installs to your home screen and opens without a connection. Your own lists are copied to the device too: offline you can read and edit them, and the edits are sent when you're back online. Signing out wipes the copy, so the next person on a shared device can't read it.
- 📊 **Analytics dashboard** — per-realm and cross-realm stats: total entries, estimated hours tracked, completion counts, genre breakdown, and a GitHub-style activity heatmap of when entries were added.
- 📴 **Mobile-first responsiveness** — a shared `useMediaQuery` breakpoint system drives collapsing nav, touch-sized tap targets, and layout changes across every page in every realm.
- 🔐 **Hardened API** — rate limiting on login and registration, Zod validation on every mutating route, and ownership checks on every read and write.
- 🧪 **Tested & automated** — Vitest coverage on auth, CRUD ownership, and Top 10 routes; GitHub Actions runs lint → test → build on every push (see badge above).
- 🩺 **Error monitoring** — Sentry wraps every serverless handler and every React error boundary, so failures surface with stack traces instead of silent 500s.

---

## Architecture

```
client/
├── api/                     Vercel serverless functions
│   ├── _lib/                 shared DB/auth/validation/rate-limit utilities
│   │   ├── crudFactory.ts       generic list+item handlers, reused across all 4 media types
│   │   └── models/               Mongoose schemas (partial TypeScript)
│   ├── media/[type]/           dynamic CRUD routes (anime | manga | drama | screen)
│   ├── auth/[action].js        sign-up, sign-in (email or Google), email codes, password reset
│   ├── account/[action].js     settings, history, smart lists, backups, import, deletion
│   ├── u/[username].js         public profiles
│   ├── {animetop10,mangatop10,top10}/   Top 10 lists
│   ├── mangaupdates.js         MangaUpdates proxy (latest chapters, releases)
│   └── tmdb.js                 server-side TMDB proxy (bypasses geo-block)
└── src/
    ├── pages/{Alfheim,Valhalla,Midgard,Jotunheim,TmdbRealm}/   Dashboard · Archive · Search · Info · MyList
    └── components/                          shared UI (Counter, ErrorBoundary, ProfileIcon)
```

**Stack:** React 19 + Vite · Vercel Serverless (Node) · MongoDB Atlas + Mongoose · JWT auth · Zod validation · Vitest · GitHub Actions CI · Sentry · PWA (Workbox) · partial TypeScript migration

---

## Engineering challenges worth mentioning

- **Vercel's 12-function Hobby-plan cap** — six near-identical CRUD route files (anime/manga/drama × list/item) were consolidated into a single `crudFactory` with dynamic model resolution from `req.query.type`, cutting the function count while keeping per-type validation and ownership checks intact.
- **A Mongoose 7 breaking change silently broke registration** — `pre('save')` hooks lost callback-style `next()` support, so the password-hashing hook was throwing "next is not a function" on every new user. Root-caused via targeted tests, fixed by returning a promise instead of calling a callback.
- **TMDB is geo-restricted in some regions** — solved with a server-side proxy (`/api/tmdb`) so the browser never talks to TMDB directly, and Vercel's US edge functions never hit the restriction.
- **Partial TypeScript migration without a rewrite** — `_lib/` and all Mongoose models were converted to `.ts` with `allowJs: true` / `strict: false`, so typed backend code and untouched JSX coexist in one build.

---

## Core design decisions

- **One layout, four palettes.** The realms look and work the same; only colours, artwork and titles differ. Midgard and Jotunheim run on the same code (`pages/TmdbRealm`), each adding only its settings, palette and backdrop.
- **No standalone "add" form** — entries are only created from a real title (an Info page, a quick add, or an import), keeping metadata (cover, id, year) always sourced from the real API record rather than typed by hand.
- **Top 10 lists are fixed at exactly 10 slots**, never dynamic, matching how the person actually thinks about a "top 10."
- **Realm navigation lives in the URL** (`useSearchParams`), not just component state, so the browser back button behaves correctly.

---

## Getting started

```bash
cd client
npm install
npx vercel dev      # serves the app and the /api functions (http://localhost:3000)
```

`npm run dev` starts only the Vite frontend; its `/api` requests are proxied to
`http://localhost:3000` (override with `API_PROXY_TARGET`), so run `vercel dev`
alongside it if you want Vite's dev server.

Requires a `.env` in `client/` with the following:

```env
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
TMDB_KEY=your_tmdb_api_key
BREVO_API_KEY=needed_for_email        # sends the sign-up, reset and email-change codes, and monthly backups
MAIL_FROM=needed_for_email            # the sender address verified in Brevo
MAIL_FROM_NAME=optional              # the sender name
GOOGLE_CLIENT_ID=optional            # turns on Google sign-in
SENTRY_DSN=optional                  # backend error reporting
VITE_SENTRY_DSN=optional             # frontend error reporting
ALLOWED_ORIGINS=optional             # extra origins allowed to call /api/tmdb (comma-separated)
MU_USER_AGENT=optional               # User-Agent sent to MangaUpdates (default: Yggdrasil-Tracker/1.0)
```

```bash
npm run lint     # eslint
npm test         # vitest (API route tests, incl. auth + CRUD ownership checks)
npm run build    # production build
```

### End-to-end tests

Playwright drives the real app in Chromium (desktop 1280×800 and a 375×812
phone) against the real `/api` handlers and a throwaway in-memory MongoDB. No
`.env`, accounts or network needed: AniList, TMDB, MangaUpdates and the cover
image hosts are stubbed with fixed fixture data, and the sign-up email is
caught by the test server.

```bash
npx playwright install chromium   # once
npm run test:e2e                  # whole suite, headless
npm run test:e2e:ui               # Playwright's UI mode, to watch or debug
npx playwright show-report        # last HTML report (traces on retried tests)
```

How it fits together (all in `client/e2e/`):

- `server.mjs` starts MongoDB in memory and Vite on port 5199 (set `E2E_PORT` to change it), and serves
  `/api/*` by loading the real handler files the way Vercel routes them.
  Server-side `fetch` to Brevo is answered locally (the code is kept for the
  tests at `GET /__e2e/code?email=`, which exists only on this server); any
  other outgoing request throws.
- `fixtures/` holds the browser-side stubs (a small GraphQL executor over a
  fake AniList catalogue, a fake TMDB, a tiny PNG for every poster) and the
  shared `test`, which gives each test a fresh account and its own client IP
  and fails it on any page error, `console.error`, 5xx or request to the
  internet that no stub answered.
- The specs cover the landing page, sign-up/sign-in, each realm's
  dashboard, Archive, Search → Info → My List (add, edit, delete, undo), Top 10,
  My List's sort chain, and phone layouts.

The production Content-Security-Policy isn't served by Vite, so it's checked
by the unit test `api/__tests__/csp.test.js` instead.

CI runs lint → test → build, then the end-to-end suite, on every push via
GitHub Actions; a failed run uploads the Playwright report and traces.

---

## License

Personal project — built for my own use and shared with friends. Not currently licensed for reuse.