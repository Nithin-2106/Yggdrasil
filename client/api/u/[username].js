// GET /api/u/<username> — a read-only public profile: Top 10s and list
// stats, only for accounts that turned "public profile" on. No sign-in.
import { connectDB } from '../_lib/mongodb.js'
import User from '../_lib/models/User.js'
import Top10 from '../_lib/models/Top10.js'
import AnimeTop10 from '../_lib/models/AnimeTop10.js'
import MangaTop10 from '../_lib/models/MangaTop10.js'
import { MEDIA_MODELS } from '../_lib/models/mediaModels.js'
import { byRealmAndRegion } from '../_lib/schemas/top10.js'
import { withSentry } from '../_lib/sentry.js'

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function realmStats(Model, userId, progressField) {
  const [byStatus, overall] = await Promise.all([
    Model.aggregate([{ $match: { userId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Model.aggregate([{ $match: { userId } }, {
      $group: {
        _id: null,
        total: { $sum: 1 },
        rated: { $sum: { $cond: [{ $ne: ['$rating', null] }, 1, 0] } },
        ratingSum: { $sum: { $ifNull: ['$rating', 0] } },
        // A film isn't an episode
        progress: { $sum: { $cond: [{ $or: [{ $eq: ['$tmdbKind', 'movie'] }, { $eq: ['$format', 'Movie'] }] }, 0, { $ifNull: [`$${progressField}.current`, 0] }] } },
      },
    }]),
  ])
  const o = overall[0] || { total: 0, rated: 0, ratingSum: 0, progress: 0 }
  return {
    total: o.total,
    rated: o.rated,
    meanRating: o.rated ? Math.round((o.ratingSum / o.rated) * 10) / 10 : null,
    progress: o.progress,
    byStatus: Object.fromEntries(byStatus.map(s => [s._id, s.n])),
  }
}

const filled = entries => (entries || [])
  .filter(e => e.title)
  .map(e => ({
    position: e.position, title: e.title, coverImage: e.coverImage, year: e.year,
    anilistId: e.anilistId ?? undefined, tmdbId: e.tmdbId ?? undefined,
    tmdbKind: e.tmdbKind ?? undefined,
  }))

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' })
  const name = String(req.query.username || '').trim()
  if (!name || name.length > 30) return res.status(404).json({ message: 'Profile not found' })
  await connectDB()
  const user = await User.findOne({
    username: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
    isPublic: true,
  }).select('username createdAt').lean()
  if (!user) return res.status(404).json({ message: 'Profile not found' })

  const [anime, manga, drama, screen, animeTop10, mangaTop10, tmdbTop10] = await Promise.all([
    realmStats(MEDIA_MODELS.anime, user._id, 'episodes'),
    realmStats(MEDIA_MODELS.manga, user._id, 'chapters'),
    realmStats(MEDIA_MODELS.drama, user._id, 'episodes'),
    realmStats(MEDIA_MODELS.screen, user._id, 'episodes'),
    AnimeTop10.findOne({ userId: user._id }).lean(),
    MangaTop10.findOne({ userId: user._id }).lean(),
    Top10.find({ userId: user._id }).lean(),
  ])
  // Short CDN life, so turning the profile private takes effect within a minute
  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=30')
  return res.json({
    username: user.username,
    joined: user.createdAt,
    stats: { anime, manga, drama, screen },
    top10: {
      anime: filled(animeTop10?.entries),
      manga: filled(mangaTop10?.entries),
      ...byRealmAndRegion(tmdbTop10, d => filled(d.entries)),
    },
  })
}

export default withSentry(handler)
