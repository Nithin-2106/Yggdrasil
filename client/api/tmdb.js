import axios from "axios";
import { withSentry } from "./_lib/sentry.js";
import { tooManyBursts } from "./_lib/burstLimit.js";

// Comma-separated list of allowed origins, e.g.:
// "https://yggdrasil-realms.vercel.app,http://localhost:5173"
// Falls back to allowing nothing (same-origin only, since this proxy
// is normally called from the same Vercel deployment it lives on) if
// the env var isn't set — fails closed rather than open.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

// Only the TMDB endpoints the app actually uses — keeps this public proxy
// from being used as a general-purpose relay for the server's API key.
// The tv/{id}/... sub-paths are no longer requested by the app (it uses
// append_to_response now) but stay allowed for clients still running the
// previous version from the offline cache.
const ALLOWED_PATHS = [
  /^search\/(tv|movie|person)$/,
  /^discover\/(tv|movie)$/,
  /^trending\/(tv|movie)\/(day|week)$/,
  /^tv\/\d+(\/(credits|images|videos|keywords|recommendations|watch\/providers))?$/,
  /^tv\/\d+\/season\/\d+$/,
  /^movie\/\d+(\/(credits|images|videos|keywords|recommendations|watch\/providers))?$/,
  // Film series (Midgard's franchise view) and the genre names for filters
  /^collection\/\d+$/,
  /^genre\/(tv|movie)\/list$/,
  // Actor pages (Midgard) and episode details
  /^person\/\d+$/,
  /^tv\/\d+\/season\/\d+\/episode\/\d+$/,
];

// What tv/{id} may bundle into its response.
const ALLOWED_APPENDS = new Set(["credits", "images", "videos", "keywords", "recommendations", "watch/providers", "release_dates", "content_ratings"]);
// What person/{id} may bundle (an actor's films and series, photos).
const PERSON_APPENDS = new Set(["combined_credits", "images", "external_ids"]);

async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (tooManyBursts(req, "tmdb", 400)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ message: "Too many requests. Please slow down." });
  }

  const { path, ...query } = req.query;

  if (!path) {
    return res.status(400).json({ message: "No path provided" });
  }
  if (typeof path !== "string" || !ALLOWED_PATHS.some(re => re.test(path))) {
    return res.status(400).json({ message: "Path not allowed" });
  }
  const append = query.append_to_response;
  const appendSet = /^(tv|movie)\/\d+$/.test(path) ? ALLOWED_APPENDS : /^person\/\d+$/.test(path) ? PERSON_APPENDS : null;
  if (append !== undefined && (
    typeof append !== "string" ||
    !appendSet ||
    !append.split(",").every(part => appendSet.has(part))
  )) {
    return res.status(400).json({ message: "append_to_response not allowed" });
  }

  const tmdbKey = process.env.TMDB_KEY;

  if (!tmdbKey) {
    return res.status(500).json({ message: "TMDB_KEY not configured" });
  }

  try {
    const response = await axios.get(
      `https://api.themoviedb.org/3/${path}`,
      {
        params: {
          ...query,
          api_key: tmdbKey,
        },
        timeout: 10000,
      }
    );

    // Let Vercel's CDN answer repeat requests: a title's details barely
    // change, lists drift over hours, searches over minutes.
    const maxAge = /^(tv|movie|person)\/\d+/.test(path) ? 21600 : path.startsWith("search/") ? 600 : 3600;
    res.setHeader("Cache-Control", `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
    return res.status(200).json(response.data);
  } catch (err) {
    const status = err.response?.status;
    return res.status(status === 404 ? 404 : 502).json({
      message: status === 404 ? "Not found on TMDB" : "TMDB is unavailable",
    });
  }
}
export default withSentry(handler);