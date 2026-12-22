// Account settings for the signed-in user: profile, password, email, public
// profile switch, backup (export / import) and deleting the account.
import { z } from 'zod'
import User from '../_lib/models/User.js'
import EmailCode from '../_lib/models/EmailCode.js'
import Top10 from '../_lib/models/Top10.js'
import AnimeTop10 from '../_lib/models/AnimeTop10.js'
import MangaTop10 from '../_lib/models/MangaTop10.js'
import HistoryEvent from '../_lib/models/HistoryEvent.js'
import { MEDIA_MODELS } from '../_lib/models/mediaModels.js'
import { MEDIA_SCHEMAS } from '../_lib/schemas/media.js'
import { requireAuth } from '../_lib/auth.js'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { rateLimitKey, countRecentAttempts, recordAttempt, removeAttempts } from '../_lib/rateLimit.js'
import { HttpError, issueCode, consumeCode, CODE_TTL_MIN } from '../_lib/codes.js'
import { EmailNotConfigured, EmailSendFailed } from '../_lib/email.js'
import { withSentry } from '../_lib/sentry.js'
import * as Sentry from '@sentry/node'
import jwt from 'jsonwebtoken'

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: '365d' })
const publicUser = (user) =>
  ({ id: user._id, username: user.username, email: user.email, profileImage: user.profileImage })

const usernameField = z.string().trim().min(1, 'Username is required').max(30, 'Username must be at most 30 characters')
  .regex(/^[\p{L}\p{N}](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}])?$/u, 'Username can use letters, numbers, spaces, dots, dashes and underscores')
const newPasswordField = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters')
const emailField = z.string().trim().min(1, 'Email is required').max(254).email('Must be a valid email address')

const profileSchema = z.object({
  username: usernameField.optional(),
  profileImage: z.string().trim().max(2048)
    .refine(v => v === '' || /^https:\/\/\S+$/i.test(v), 'Profile image must be an https:// URL').optional(),
  isPublic: z.boolean().optional(),
})
const passwordSchema = z.object({
  currentPassword: z.string().max(72).optional().default(''),
  newPassword: newPasswordField,
})
const emailStartSchema = z.object({ newEmail: emailField, password: z.string().max(72).optional().default('') })
const emailConfirmSchema = z.object({ newEmail: emailField, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email') })
const deleteSchema = z.object({ password: z.string().max(72).optional().default(''), confirm: z.string() })
// Saved filters ("smart lists") for My List. Validated here so the stored
// shape is always what the realms expect.
const num = (min, max) => z.number().min(min).max(max).nullable().optional()
const smartListSchema = z.object({
  id: z.string().trim().min(1).max(40),
  realm: z.enum(['anime', 'manga', 'drama']),
  name: z.string().trim().min(1, 'Give the list a name').max(40, 'Names can be at most 40 characters'),
  rules: z.object({
    statuses: z.array(z.string().trim().min(1).max(30)).max(5).optional().default([]),
    tags: z.array(z.string().trim().min(1).max(50)).max(15).optional().default([]),
    tagMode: z.enum(['any', 'all']).optional().default('any'),
    genres: z.array(z.string().trim().min(1).max(50)).max(15).optional().default([]),
    formats: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
    minRating: num(0, 10),
    maxRating: num(0, 10),
    unrated: z.boolean().optional().default(false),
    yearFrom: num(1000, 3000),
    yearTo: num(1000, 3000),
    minLength: num(0, 100000),
    maxLength: num(0, 100000),
    unfinished: z.boolean().optional().default(false),
    addedWithinDays: num(1, 3650),
  }).strip().superRefine((r, ctx) => {
    const backwards = (lo, hi) => lo != null && hi != null && lo > hi
    if (backwards(r.minRating, r.maxRating)) ctx.addIssue({ code: 'custom', message: 'The lowest rating is above the highest' })
    if (backwards(r.yearFrom, r.yearTo)) ctx.addIssue({ code: 'custom', message: 'The start year is after the end year' })
    if (backwards(r.minLength, r.maxLength)) ctx.addIssue({ code: 'custom', message: 'The shortest length is above the longest' })
  }),
  sort: z.string().max(80).optional().default(''),
}).strip()
const smartListsSchema = z.object({ lists: z.array(smartListSchema).max(30, 'You can keep up to 30 smart lists') })

// Keeps the export under Vercel's response size limit (about 150 bytes each).
const HISTORY_EXPORT_CAP = 8000

const historyQuery = z.object({
  realm: z.enum(['anime', 'manga', 'drama']).optional(),
  entryId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  before: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid date').optional(),
  limit: z.coerce.number().int().min(1).max(500).optional().default(100),
})

const importSchema = z.object({
  type: z.enum(['anime', 'manga', 'drama']),
  entries: z.array(z.record(z.string(), z.unknown())).max(1000, 'Import at most 1,000 entries at a time'),
})

// Password checks here share the login's per-account limit, so settings
// can't be used to guess a password faster than the sign-in form.
const CHECK_WINDOW_MS = 15 * 60 * 1000
const CHECK_MAX = 5
async function checkPassword(req, user, password) {
  if (!user.password) return true
  const key = `account-password:${user._id}`
  // Recorded before checking, like the sign-in form, so requests fired at the
  // same moment can't all slip under the limit; a right password (or a
  // blocked try) is taken back off
  const id = await recordAttempt(key, CHECK_WINDOW_MS)
  if (await countRecentAttempts(key, CHECK_WINDOW_MS) > CHECK_MAX) {
    await removeAttempts([id])
    throw new HttpError(429, 'Too many wrong passwords. Please try again in 15 minutes.')
  }
  if (!await user.comparePassword(password || '')) throw new HttpError(400, 'Your current password isn’t right.')
  await removeAttempts([id])
  return true
}

const EXTERNAL_ID = { anime: 'anilistId', manga: 'anilistId', drama: 'tmdbId' }
const strip = ({ _id, __v, userId, ...rest }) => rest // eslint-disable-line no-unused-vars

async function handler(req, res) {
  try {
    const auth = await requireAuth(req)
    if (auth.error) return res.status(auth.status).json({ message: auth.error })
    // requireAuth selects without the password; settings need it.
    const user = await User.findById(auth.user._id)
    if (!user) return res.status(401).json({ message: 'User not found' })
    const { action } = req.query

    // GET /api/account/summary
    if (action === 'summary' && req.method === 'GET') {
      return res.json({
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        hasPassword: !!user.password,
        googleConnected: !!user.googleId,
        isPublic: !!user.isPublic,
        createdAt: user.createdAt,
      })
    }

    // PUT /api/account/profile — username, picture, public profile switch
    if (action === 'profile' && req.method === 'PUT') {
      const data = validateBody(profileSchema, req.body)
      if (data.username !== undefined && data.username !== user.username) {
        const taken = await User.exists({
          _id: { $ne: user._id },
          username: { $regex: `^${escapeRegex(data.username)}$`, $options: 'i' },
        })
        if (taken) return res.status(400).json({ message: 'That username is taken — try another' })
        user.username = data.username
      }
      if (data.profileImage !== undefined) user.profileImage = data.profileImage
      if (data.isPublic !== undefined) user.isPublic = data.isPublic
      try {
        await user.save()
      } catch (err) {
        if (err?.code === 11000) return res.status(400).json({ message: 'That username is taken — try another' })
        throw err
      }
      return res.json({ user: publicUser(user), isPublic: user.isPublic })
    }

    // POST /api/account/password — change (or, for Google-only accounts, set)
    // the password. Other devices are signed out; this one gets a new token.
    if (action === 'password' && req.method === 'POST') {
      const { currentPassword, newPassword } = validateBody(passwordSchema, req.body)
      await checkPassword(req, user, currentPassword)
      user.password = newPassword
      user.tokenVersion = (user.tokenVersion ?? 0) + 1
      await user.save()
      return res.json({ token: signToken(user), user: publicUser(user) })
    }

    // POST /api/account/email-start — emails a code to the new address.
    if (action === 'email-start' && req.method === 'POST') {
      const { newEmail: raw, password } = validateBody(emailStartSchema, req.body)
      const newEmail = raw.toLowerCase()
      if (newEmail === user.email) return res.status(400).json({ message: 'That’s already your email.' })
      await checkPassword(req, user, password)
      if (await User.exists({ email: newEmail }))
        return res.status(400).json({ message: 'Another account already uses that email.' })
      await issueCode(req, newEmail, 'email-change', { userId: String(user._id) })
      return res.json({ status: 'code_sent', expiresInMinutes: CODE_TTL_MIN })
    }

    // POST /api/account/email-confirm — the code moves the account to the new address.
    if (action === 'email-confirm' && req.method === 'POST') {
      const { newEmail: raw, code } = validateBody(emailConfirmSchema, req.body)
      const newEmail = raw.toLowerCase()
      const doc = await consumeCode(req, newEmail, 'email-change', code)
      if (doc.payload?.userId !== String(user._id))
        return res.status(400).json({ message: 'That code has expired. Ask for a new one.', expired: true })
      user.email = newEmail
      user.emailVerified = true
      try {
        await user.save()
      } catch (err) {
        if (err?.code === 11000) return res.status(400).json({ message: 'Another account already uses that email.' })
        throw err
      }
      return res.json({ user: publicUser(user) })
    }

    // POST /api/account/delete — removes the account and everything in it.
    if (action === 'delete' && req.method === 'POST') {
      const { password, confirm } = validateBody(deleteSchema, req.body)
      if (confirm !== 'DELETE') return res.status(400).json({ message: 'Type DELETE to confirm.' })
      await checkPassword(req, user, password)
      await Promise.all([
        ...Object.values(MEDIA_MODELS).map(M => M.deleteMany({ userId: user._id })),
        Top10.deleteMany({ userId: user._id }),
        AnimeTop10.deleteMany({ userId: user._id }),
        MangaTop10.deleteMany({ userId: user._id }),
        HistoryEvent.deleteMany({ userId: user._id }),
        EmailCode.deleteMany({ email: user.email }),
      ])
      await User.deleteOne({ _id: user._id })
      return res.json({ message: 'Account deleted' })
    }

    // GET /api/account/history?realm=&entryId=&before=&limit= — newest first.
    // `before` (an ISO date) pages back through older events.
    if (action === 'history' && req.method === 'GET') {
      const q = validateBody(historyQuery, req.query)
      const filter = { userId: user._id }
      if (q.realm) filter.realm = q.realm
      if (q.entryId) filter.entryId = q.entryId
      if (q.before) filter.at = { $lt: new Date(q.before) }
      const events = await HistoryEvent.find(filter).sort({ at: -1, _id: -1 }).limit(q.limit).lean()
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ events, more: events.length === q.limit })
    }

    // POST /api/account/history-delete { id } — removes one mistaken line.
    if (action === 'history-delete' && req.method === 'POST') {
      const id = String(req.body?.id || '')
      if (!/^[a-f\d]{24}$/i.test(id)) return res.status(400).json({ message: 'Invalid id' })
      const r = await HistoryEvent.deleteOne({ _id: id, userId: user._id })
      if (!r.deletedCount) return res.status(404).json({ message: 'Not found' })
      return res.json({ message: 'Removed' })
    }

    // GET/PUT /api/account/smart-lists — the whole set is saved at once.
    if (action === 'smart-lists' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ lists: user.smartLists || [] })
    }
    if (action === 'smart-lists' && req.method === 'PUT') {
      const { lists } = validateBody(smartListsSchema, req.body)
      const ids = new Set(lists.map(l => l.id))
      if (ids.size !== lists.length) return res.status(400).json({ message: 'Two smart lists share an id' })
      await User.updateOne({ _id: user._id }, { $set: { smartLists: lists } })
      return res.json({ lists })
    }

    // GET /api/account/export — everything, as one JSON backup.
    if (action === 'export' && req.method === 'GET') {
      const [anime, manga, drama, animeTop10, mangaTop10, dramaTop10, history] = await Promise.all([
        MEDIA_MODELS.anime.find({ userId: user._id }).sort({ title: 1 }).lean(),
        MEDIA_MODELS.manga.find({ userId: user._id }).sort({ title: 1 }).lean(),
        MEDIA_MODELS.drama.find({ userId: user._id }).sort({ title: 1 }).lean(),
        AnimeTop10.findOne({ userId: user._id }).lean(),
        MangaTop10.findOne({ userId: user._id }).lean(),
        Top10.find({ userId: user._id }).lean(),
        HistoryEvent.find({ userId: user._id }, { _id: 0, realm: 1, externalId: 1, tmdbKind: 1, title: 1, kind: 1, from: 1, to: 1, at: 1 })
          .sort({ at: -1 }).limit(HISTORY_EXPORT_CAP + 1).lean(),
      ])
      res.setHeader('Cache-Control', 'no-store')
      return res.json({
        app: 'Yggdrasil',
        version: 1,
        exportedAt: new Date().toISOString(),
        username: user.username,
        anime: anime.map(strip),
        manga: manga.map(strip),
        drama: drama.map(strip),
        top10: {
          anime: animeTop10?.entries ?? [],
          manga: mangaTop10?.entries ?? [],
          drama: Object.fromEntries(dramaTop10.map(d => [d.region, d.entries])),
        },
        smartLists: user.smartLists || [],
        history: history.slice(0, HISTORY_EXPORT_CAP),
        ...(history.length > HISTORY_EXPORT_CAP ? { historyTruncated: true } : {}),
      })
    }

    // POST /api/account/import — adds entries to one realm. Titles already in
    // the list (same AniList/TMDB id) are skipped; invalid rows are counted.
    if (action === 'import' && req.method === 'POST') {
      const { type, entries } = validateBody(importSchema, req.body)
      const key = rateLimitKey(req, 'import')
      if (await countRecentAttempts(key, 60 * 60 * 1000) >= 30)
        return res.status(429).json({ message: 'Too many imports. Please try again in an hour.' })
      await recordAttempt(key, 60 * 60 * 1000)

      const Model = MEDIA_MODELS[type]
      const idField = EXTERNAL_ID[type]
      const existing = await Model.find({ userId: user._id }).select({ [idField]: 1, tmdbKind: 1, title: 1 }).lean()
      // Dramas saved before films existed have no tmdbKind: they are series
      const seen = new Set(existing.map(e => e[idField] != null ? `${type === 'drama' ? (e.tmdbKind ?? 'tv') : ''}:${e[idField]}` : `t:${String(e.title).toLowerCase()}`))
      const toAdd = []
      let skipped = 0
      let invalid = 0
      const problems = []
      entries.forEach((raw, i) => {
        const parsed = MEDIA_SCHEMAS[type].safeParse(raw)
        if (!parsed.success) {
          invalid++
          if (problems.length < 5) problems.push(`Row ${i + 1}: ${parsed.error.issues[0]?.message || 'invalid'}`)
          return
        }
        const d = parsed.data
        const k = d[idField] != null ? `${type === 'drama' ? (d.tmdbKind ?? 'tv') : ''}:${d[idField]}` : `t:${d.title.toLowerCase()}`
        if (seen.has(k)) { skipped++; return }
        seen.add(k)
        toAdd.push({ ...d, userId: user._id })
      })
      let added = 0
      if (toAdd.length) {
        try {
          const r = await Model.insertMany(toAdd, { ordered: false })
          added = r.length
        } catch (err) {
          // Duplicates that slipped past the check (another tab) are skipped.
          added = err?.insertedDocs?.length ?? err?.result?.insertedCount ?? 0
          skipped += toAdd.length - added
          if (!err?.writeErrors && err?.code !== 11000) throw err
        }
      }
      return res.json({ added, skipped, invalid, problems })
    }

    return res.status(405).json({ message: 'Method not allowed' })
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...err.extra })
    if (err instanceof EmailNotConfigured)
      return res.status(503).json({ message: 'Email codes aren’t set up yet. Please try again later.' })
    if (err instanceof EmailSendFailed) {
      console.error('Email send failed:', err.message)
      Sentry.captureException(err)
      await Sentry.flush(2000).catch(() => {})
      return res.status(503).json({ message: 'We couldn’t send the email just now. Please try again in a few minutes.' })
    }
    console.error('Account handler error:', err)
    Sentry.captureException(err)
    await Sentry.flush(2000).catch(() => {})
    return res.status(500).json({ message: 'Internal server error' })
  }
}

export default withSentry(handler)
