import { connectDB } from "../../_lib/mongodb.js";
import Top10 from "../../_lib/models/Top10.js";
import { requireAuth } from "../../_lib/auth.js";
import { withSentry } from "../../_lib/sentry.js";
import { isTop10Region } from "../../_lib/schemas/top10.js";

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
  if (req.method !== "GET")
    return res.status(405).json({ message: "Method not allowed" });

  await connectDB();

  const auth = await requireAuth(req);
  if (auth.error)
    return res.status(auth.status).json({ message: auth.error });

  const { region } = req.query;
  if (!isTop10Region(region))
    return res.status(400).json({ message: "Invalid region" });

  // Atomic get-or-create (unique on userId + region)
  const doc = await Top10.findOneAndUpdate(
    { region, userId: auth.user._id },
    { $setOnInsert: { region, userId: auth.user._id, entries: emptySlots() } },
    { upsert: true, returnDocument: "after" }
  );

  res.json(doc);
}
export default withSentry(handler);