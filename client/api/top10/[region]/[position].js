import Top10 from "../../_lib/models/Top10.js";
import { requireAuth } from "../../_lib/auth.js";
import { validateBody, ValidationError } from "../../_lib/validate.js";
import { dayOf, noteRanking } from "../../_lib/legends.js";
import { tmdbSlotSchema, positionSchema, isTop10Region, LEGEND_LISTS, setSlot } from "../../_lib/schemas/top10.js";
import { withSentry } from "../../_lib/sentry.js";

async function handler(req, res) {
  const auth = await requireAuth(req);
  if (auth.error)
    return res.status(auth.status).json({ message: auth.error });

  const { region, position } = req.query;

  if (!isTop10Region(region))
    return res.status(400).json({ message: "Invalid region" });

  let pos;
  try {
    pos = validateBody(positionSchema, Number(position));
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ message: err.message });
    throw err;
  }

  if (req.method !== "PUT" && req.method !== "DELETE")
    return res.status(405).json({ message: "Method not allowed" });

  // Clearing a slot empties it
  let data = {};
  if (req.method === "PUT") {
    try {
      data = validateBody(tmdbSlotSchema, req.body);
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ message: err.message });
      throw err;
    }
  }

  const { status, body } = await setSlot(Top10, { region, userId: auth.user._id }, "tmdbId", pos, req.query.was, {
    tmdbId:     data.tmdbId     ?? null,
    ...(data.tmdbKind ? { tmdbKind: data.tmdbKind } : {}),
    title:      data.title      ?? "",
    coverImage: data.coverImage ?? "",
    year:       data.year       ?? null,
    type:       data.type       ?? "",
  });
  if (status === 200 && LEGEND_LISTS.includes(region)) await noteRanking(auth.user._id, region, dayOf(req));
  return res.status(status).json(body);
}
export default withSentry(handler);
