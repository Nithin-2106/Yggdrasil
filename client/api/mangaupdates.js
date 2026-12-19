import { withSentry } from "./_lib/sentry.js";
import { tooManyBursts } from "./_lib/burstLimit.js";

// GET /api/mangaupdates?title=&alt=&native=&year=&country=
//
// Looks a Valhalla title up on MangaUpdates (strong on manhwa/manhua and
// scanlation releases) and returns a trimmed summary, or { match: null }
// when no confident match exists. Runs on the server because MangaUpdates
// asks every client to send a User-Agent naming its app, which a browser
// can't set. Responses are cached by Vercel's CDN for 6 hours, so each
// title costs MangaUpdates at most a few requests a day.

const MU = "https://api.mangaupdates.com/v1";
const USER_AGENT = process.env.MU_USER_AGENT || "Yggdrasil-Tracker/1.0";
const TIMEOUT_MS = 8000;

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

// AniList countryOfOrigin -> the MangaUpdates type we expect.
const EXPECTED_TYPE = { KR: "Manhwa", CN: "Manhua", TW: "Manhua", HK: "Manhua", JP: "Manga" };
// Prose editions share titles with the comics; never match them.
const NEVER_TYPES = new Set(["Novel"]);

// Lower-case, strip accents and anything that isn't a letter or digit, so
// "Solo Leveling: Ragnarok" and "solo leveling ragnarok" compare equal.
export function normalizeTitle(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * Scores one MangaUpdates search hit against what AniList knows. Only an
 * exact title match (100) or a close title with matching year and type
 * reaches the 90 needed to be accepted, so spin-offs and novels lose.
 */
export function scoreHit(hit, { titles, year, type }) {
  const record = hit?.record || {};
  if (NEVER_TYPES.has(record.type)) return -Infinity;

  const hitTitles = [hit.hit_title, record.title].map(normalizeTitle).filter(Boolean);
  let score = 0;
  if (hitTitles.some(t => titles.includes(t))) score += 100;
  // A prefix only counts when both titles are real words and the shorter
  // covers most of the longer ("Berserk" vs "Berserk of Gluttony" does not).
  else if (hitTitles.some(t => titles.some(w => {
    const [s, l] = t.length <= w.length ? [t, w] : [w, t];
    return s.length >= 4 && l.startsWith(s) && s.length >= l.length * 0.6;
  }))) score += 40;

  const hitYear = Number(record.year);
  if (year && hitYear) {
    const gap = Math.abs(hitYear - year);
    // A same-named series from another era is a different work; an exact
    // title alone used to be enough to accept it.
    if (gap > 2) return -Infinity;
    score += gap === 0 ? 20 : gap === 1 ? 10 : 0;
  }
  if (type && record.type) score += record.type === type ? 30 : -20;
  return score;
}

async function mu(path, { method = "GET", body } = {}) {
  const res = await fetch(MU + path, {
    method,
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`MangaUpdates ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// "200 Chapters (Complete)  \n15 Volumes (Complete)\n\n" -> ["200 Chapters (Complete)", "15 Volumes (Complete)"]
function statusLines(text) {
  return String(text || "")
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .slice(0, 6);
}

// Several groups often release the same chapter on the same day; show it once.
function latestReleases(results) {
  const rows = [];
  const byKey = new Map();
  for (const { record } of results || []) {
    if (!record) continue;
    const key = `${record.volume || ""}|${record.chapter || ""}|${record.release_date || ""}`;
    const groups = (record.groups || []).map(g => g.name).filter(Boolean);
    if (byKey.has(key)) {
      const row = byKey.get(key);
      for (const g of groups) if (!row.groups.includes(g)) row.groups.push(g);
      continue;
    }
    const row = { chapter: record.chapter || null, volume: record.volume || null, date: record.release_date || null, groups };
    byKey.set(key, row);
    rows.push(row);
  }
  return rows.slice(0, 5);
}

function summarize(series, releases) {
  const isMu = url => typeof url === "string" && url.startsWith("https://www.mangaupdates.com/");
  return {
    id: series.series_id,
    url: isMu(series.url) ? series.url : null,
    title: series.title,
    type: series.type || null,
    year: series.year ? Number(series.year) || null : null,
    status: statusLines(series.status),
    latestChapter: series.latest_chapter || null,
    completed: Boolean(series.completed),
    licensed: Boolean(series.licensed),
    anime: series.anime && (series.anime.start || series.anime.end)
      ? { start: series.anime.start || null, end: series.anime.end || null }
      : null,
    rating: series.bayesian_rating ?? null,
    votes: series.rating_votes ?? 0,
    rank: series.rank?.position?.year ?? null,
    lists: {
      reading: series.rank?.lists?.reading ?? 0,
      wish: series.rank?.lists?.wish ?? 0,
      complete: series.rank?.lists?.complete ?? 0,
    },
    publishers: (series.publishers || [])
      .filter(p => p.publisher_name && (p.type === "Original" || p.type === "English"))
      .map(p => ({ name: p.publisher_name, type: p.type, notes: p.notes || null }))
      .slice(0, 8),
    lastUpdated: series.last_updated?.as_rfc3339 || null,
    releases: latestReleases(releases?.results),
  };
}

function cleanParam(value, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ message: "Method not allowed" });
  if (tooManyBursts(req, "mangaupdates", 40)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ message: "Too many requests. Please slow down." });
  }

  const searches = [...new Set([cleanParam(req.query.title), cleanParam(req.query.alt)].filter(Boolean))];
  const native = cleanParam(req.query.native);
  if (!searches.length) return res.status(400).json({ message: "title is required" });

  const yearRaw = cleanParam(req.query.year, 4);
  const year = /^\d{4}$/.test(yearRaw) ? Number(yearRaw) : null;
  const country = cleanParam(req.query.country, 2).toUpperCase();
  const want = {
    titles: [...searches, native].map(normalizeTitle).filter(Boolean),
    year,
    type: EXPECTED_TYPE[country] || null,
  };

  try {
    let best = null;
    for (const search of searches) {
      const found = await mu("/series/search", { method: "POST", body: { search, perpage: 10 } });
      for (const hit of found.results || []) {
        const score = scoreHit(hit, want);
        if (score >= 90 && (!best || score > best.score)) best = { score, id: hit.record.series_id };
      }
      if (best && best.score >= 100) break;
    }

    if (!best) {
      res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
      return res.status(200).json({ match: null });
    }

    const [series, releases] = await Promise.all([
      mu(`/series/${encodeURIComponent(best.id)}`),
      mu("/releases/search", {
        method: "POST",
        body: { search: String(best.id), search_type: "series", perpage: 15 },
      }).catch(() => null), // releases are optional
    ]);

    // Latest-chapter data goes stale fast; refresh hourly.
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=21600");
    return res.status(200).json({ match: summarize(series, releases) });
  } catch (err) {
    // Upstream down or slow: say so without caching, and without leaking
    // the upstream error to the browser.
    const status = err?.status === 429 ? 503 : 502;
    return res.status(status).json({ message: "MangaUpdates is unavailable" });
  }
}

export default withSentry(handler);
