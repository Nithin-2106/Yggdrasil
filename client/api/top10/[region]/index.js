import Top10 from "../../_lib/models/Top10.js";
import { requireAuth } from "../../_lib/auth.js";
import { withSentry } from "../../_lib/sentry.js";
import { dayOf, noteRanking } from "../../_lib/legends.js";
import { isTop10Region, LEGEND_LISTS, reorderSchema, reorderTop10 } from "../../_lib/schemas/top10.js";
import { validateBody, ValidationError } from "../../_lib/validate.js";

const emptySlots = () =>
  Array.from({ length: 10 }, (_, i) => ({
    position: i + 1,
    tmdbId: null,
    title: "",
    coverImage: "",
    year: null,
    type: "",
  }));

async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "PUT")
    return res.status(405).json({ message: "Method not allowed" });

  const auth = await requireAuth(req);
  if (auth.error)
    return res.status(auth.status).json({ message: auth.error });

  const { region } = req.query;
  if (!isTop10Region(region))
    return res.status(400).json({ message: "Invalid region" });

  // PUT /api/top10/{region} — body { order: [positions in their new order] }
  if (req.method === "PUT") {
    let move;
    try {
      move = validateBody(reorderSchema, req.body);
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ message: err.message });
      throw err;
    }
    const { status, body } = await reorderTop10(Top10, { region, userId: auth.user._id }, "tmdbId", move);
    if (status === 200 && LEGEND_LISTS.includes(region)) await noteRanking(auth.user._id, region, dayOf(req));
    return res.status(status).json(body);
  }

  // Atomic get-or-create (unique on userId + region)
  const doc = await Top10.findOneAndUpdate(
    { region, userId: auth.user._id },
    { $setOnInsert: { region, userId: auth.user._id, entries: emptySlots() } },
    { upsert: true, returnDocument: "after" }
  );

  res.json(doc);
}
export default withSentry(handler);