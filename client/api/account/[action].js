// Account settings for the signed-in user: profile, password, email, public
// profile switch, backup (export / import) and deleting the account.
import { z } from 'zod'
import User from '../_lib/models/User.js'
import EmailCode from '../_lib/models/EmailCode.js'
import Top10 from '../_lib/models/Top10.js'
import AnimeTop10 from '../_lib/models/AnimeTop10.js'
import MangaTop10 from '../_lib/models/MangaTop10.js'
import HistoryEvent from '../_lib/models/HistoryEvent.js'
import Legends from '../_lib/models/Legends.js'
import HelTitle from '../_lib/models/HelTitle.js'
import HelTop10 from '../_lib/models/HelTop10.js'
import { moveHistory } from '../_lib/history.js'
import { MEDIA_MODELS, MEDIA_TYPES, EXTERNAL_ID, hasTmdbKind } from '../_lib/models/mediaModels.js'
import { MEDIA_SCHEMAS } from '../_lib/schemas/media.js'
import { requireAuth } from '../_lib/auth.js'
import { connectDB } from '../_lib/mongodb.js'
import Backup from '../_lib/models/Backup.js'
import { buildBackup, dropOldCopies, openCopy, openUpload, restore, runMonthly, saveCopy } from '../_lib/backup.js'
import { smartListSchema, MAX_SMART_LISTS } from '../_lib/schemas/smartLists.js'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { rateLimitKey, countRecentAttempts, recordAttempt, removeAttempts, overLimit } from '../_lib/rateLimit.js'
import { HttpError, issueCode, consumeCode, CODE_TTL_MIN } from '../_lib/codes.js'
import { EmailNotConfigured, EmailSendFailed } from '../_lib/email.js'
import { changeLegends, dayOf, findPhoto, forgetLegends, getLegends, legendIds, legendsChange, photoUpload, savePhoto } from '../_lib/legends.js'
import { choose, chooseSchema, forgot, gateState, requireKey, resetGate, resetGateSchema, speak, speakSchema } from '../_lib/gate.js'
import { changeMdl, getManyImdb, getMdl, getRatings, manyQuery, mdlChange, ratingsQuery } from '../_lib/ratings.js'
import MdlRating from '../_lib/models/MdlRating.js'
import { tooManyBursts } from '../_lib/burstLimit.js'
import { withSentry } from '../_lib/sentry.js'
import * as Sentry from '@sentry/node'
import jwt from 'jsonwebtoken'

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: '365d' })
const publicUser = (user) =>
  ({ id: user._id, username: user.username, email: user.email })

const usernameField = z.string().trim().min(1, 'Username is required').max(30, 'Username must be at most 30 characters')
  .regex(/^[\p{L}\p{N}](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}])?$/u, 'Username can use letters, numbers, spaces, dots, dashes and underscores')
const newPasswordField = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters')
const emailField = z.string().trim().min(1, 'Email is required').max(254).email('Must be a valid email address')

const profileSchema = z.object({
  username: usernameField.optional(),
  isPublic: z.boolean().optional(),
})
const passwordSchema = z.object({
  currentPassword: z.string().max(72).optional().default(''),
  newPassword: newPasswordField,
})
const emailStartSchema = z.object({ newEmail: emailField, password: z.string().max(72).optional().default('') })
const emailConfirmSchema = z.object({ newEmail: emailField, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email') })
const deleteSchema = z.object({ password: z.string().max(72).optional().default(''), confirm: z.string() })
const smartListsSchema = z.object({ lists: z.array(smartListSchema).max(MAX_SMART_LISTS, `You can keep up to ${MAX_SMART_LISTS} smart lists`) })

// Keeps the export under Vercel's response size limit (about 150 bytes each).
const HISTORY_EXPORT_CAP = 8000

const historyQuery = z.object({
  realm: z.enum(MEDIA_TYPES).optional(),
  entryId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  before: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid date').optional(),
  limit: z.coerce.number().int().min(1).max(500).optional().default(100),
})

const importSchema = z.object({
  type: z.enum(MEDIA_TYPES),
  entries: z.array(z.record(z.string(), z.unknown())).max(1000, 'Import at most 1,000 entries at a time'),
})

// Wrong passwords are limited here like on the sign-in form, so settings
// can't be used to guess one faster.
const CHECK_WINDOW_MS = 15 * 60 * 1000
const CHECK_MAX = 5
async function checkPassword(user, password) {
  if (!user.password) return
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
}

const restoreSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  file: z.string().min(1).max(4_400_000, 'That file is too big').optional(),
  mode: z.enum(['missing', 'replace']),
}).refine(b => !!b.id !== !!b.file, 'Choose one backup')

const BACKUPS_PER_HOUR = 12
async function limitBackups(user, what) {
  if (await overLimit(`${what}:${user._id}`, 60 * 60 * 1000, BACKUPS_PER_HOUR))
    throw new HttpError(429, 'That’s a lot of backups. Please try again in an hour.')
}

async function handler(req, res) {
  try {
    // GET /api/account/backup-run — Vercel's daily call (vercel.json). Nobody is
    // signed in, but it only does work that is due and says nothing about it.
    if (req.query.action === 'backup-run' && req.method === 'GET') {
      const secret = process.env.CRON_SECRET
      if (secret && req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ message: 'Not allowed' })
      await connectDB()
      const { failed } = await runMonthly()
      if (failed) {
        Sentry.captureMessage(`Monthly backup: ${failed} failed`)
        await Sentry.flush(2000).catch(() => {})
      }
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ ok: true })
    }

    // GET /api/account/photo?id= — a picture uploaded in Legends, for <img>
    if (req.query.action === 'photo' && req.method === 'GET') {
      if (tooManyBursts(req, 'photo', 600)) return res.status(429).json({ message: 'Too many requests. Please slow down.' })
      await connectDB()
      const found = await findPhoto(req.query.id)
      if (!found) return res.status(404).json({ message: 'Not found' })
      res.setHeader('Content-Type', found.type)
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
      return res.status(200).end(Buffer.from(found.data.buffer ?? found.data))
    }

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
        hasPassword: !!user.password,
        googleConnected: !!user.googleId,
        isPublic: !!user.isPublic,
        legendsShown: !!(await Legends.findOne({ userId: user._id }, { shown: 1 }).lean())?.shown,
      })
    }

    // PUT /api/account/profile — username, public profile switch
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
      await checkPassword(user, currentPassword)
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
      await checkPassword(user, password)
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
      await checkPassword(user, password)
      await Promise.all([
        ...Object.values(MEDIA_MODELS).map(M => M.deleteMany({ userId: user._id })),
        Top10.deleteMany({ userId: user._id }),
        AnimeTop10.deleteMany({ userId: user._id }),
        MangaTop10.deleteMany({ userId: user._id }),
        HistoryEvent.deleteMany({ userId: user._id }),
        Backup.deleteMany({ userId: user._id }),
        forgetLegends(user._id),
        MdlRating.deleteMany({ userId: user._id }),
        HelTitle.deleteMany({ userId: user._id }),
        HelTop10.deleteMany({ userId: user._id }),
        EmailCode.deleteMany({ email: user.email }),
      ])
      await User.deleteOne({ _id: user._id })
      return res.json({ message: 'Account deleted' })
    }

    // GET /api/account/history?realm=&entryId=&before=&limit= — newest first.
    // `before` (an ISO date) pages back through older events. The first page
    // also says when the very first event was (`first`).
    if (action === 'history' && req.method === 'GET') {
      const q = validateBody(historyQuery, req.query)
      const filter = { userId: user._id }
      if (q.realm) filter.realm = q.realm
      if (q.entryId) filter.entryId = q.entryId
      if (q.before) filter.at = { $lt: new Date(q.before) }
      const [events, first] = await Promise.all([
        HistoryEvent.find(filter).sort({ at: -1, _id: -1 }).limit(q.limit).lean(),
        q.before || q.entryId ? null : HistoryEvent.findOne(filter, { at: 1 }).sort({ at: 1 }).lean(),
      ])
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ events, more: events.length === q.limit, ...(first && { first: first.at }) })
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

    // GET /api/account/legends[?ids=1], PUT { do, … } — the Top 10s of people
    // and all that belongs to them (see _lib/legends.js). A change answers with
    // everything as it is now.
    if (action === 'legends' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store')
      return res.json(await (req.query.ids ? legendIds(user._id) : getLegends(user._id)))
    }
    if (action === 'legends' && req.method === 'PUT') {
      const position = await changeLegends(user._id, validateBody(legendsChange, req.body), dayOf(req))
      return res.json({ ...await getLegends(user._id), position })
    }

    // POST /api/account/legend-photo { data } — keeps an uploaded picture.
    if (action === 'legend-photo' && req.method === 'POST') {
      const { data } = validateBody(photoUpload, req.body)
      if (await overLimit(`legend-photo:${user._id}`, 60 * 60 * 1000, 80))
        return res.status(429).json({ message: 'That’s a lot of pictures. Please try again in an hour.' })
      return res.status(201).json({ url: await savePhoto(user._id, data) })
    }

    // GET /api/account/ratings?kind=&id= — what IMDb and Rotten Tomatoes say.
    if (action === 'ratings' && req.method === 'GET') {
      if (tooManyBursts(req, 'ratings', 60)) return res.status(429).json({ message: 'Too many requests. Please slow down.' })
      res.setHeader('Cache-Control', 'no-store')
      return res.json(await getRatings(validateBody(ratingsQuery, req.query)))
    }

    // GET /api/account/imdb?titles=tv:1,movie:2 — IMDb's ratings of titles you
    // scored. Looks a few up each time and says how many are left.
    if (action === 'imdb' && req.method === 'GET') {
      if (tooManyBursts(req, 'imdb', 60)) return res.status(429).json({ message: 'Too many requests. Please slow down.' })
      res.setHeader('Cache-Control', 'no-store')
      return res.json(await getManyImdb(validateBody(manyQuery, req.query).titles))
    }

    // GET/PUT /api/account/mdl { title: 'tv:1', score, votes } — MyDramaList
    // ratings typed in by hand (score null: remove). Both answer with all of them.
    if (action === 'mdl' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store')
      return res.json(await getMdl(user._id))
    }
    if (action === 'mdl' && req.method === 'PUT') return res.json(await changeMdl(user._id, validateBody(mdlChange, req.body)))

    // The fifth door (see _lib/gate.js). GET/POST/PUT /api/account/gate: is there
    // a word, say it, choose the first; gate-forgot and gate-reset change it by
    // an emailed code; gate-inside answers only to its key.
    if (action.startsWith('gate')) {
      res.setHeader('Cache-Control', 'no-store')
      const id = user._id, what = `${req.method} ${action}`
      if (what === 'GET gate') return res.json(await gateState(id))
      if (what === 'POST gate') return res.json(await speak(id, validateBody(speakSchema, req.body).word))
      if (what === 'PUT gate') return res.json(await choose(id, validateBody(chooseSchema, req.body).word))
      if (what === 'POST gate-forgot') return res.json(await forgot(req, id))
      if (what === 'POST gate-reset') return res.json(await resetGate(req, id, validateBody(resetGateSchema, req.body)))
      if (what === 'GET gate-inside') { await requireKey(req, id); return res.json({ ok: true }) }
    }

    // GET /api/account/export — everything, as one JSON backup.
    if (action === 'export' && req.method === 'GET') {
      const file = await buildBackup(user, { historyCap: HISTORY_EXPORT_CAP, covers: false })
      res.setHeader('Cache-Control', 'no-store')
      return res.json(file)
    }

    // GET /api/account/backups — the copies kept, newest first.
    if (action === 'backups' && req.method === 'GET') {
      const copies = await Backup.find({ userId: user._id }, { data: 0 }).sort({ at: -1, _id: -1 }).lean()
      res.setHeader('Cache-Control', 'no-store')
      return res.json({ copies: copies.map(({ _id, at, kind, counts }) => ({ id: _id, at, kind, counts })), email: !!user.emailBackups })
    }

    // POST /api/account/backup-now — saves a copy.
    if (action === 'backup-now' && req.method === 'POST') {
      await limitBackups(user, 'backup-now')
      await saveCopy(user, 'manual')
      return res.status(201).json({ message: 'Saved' })
    }

    // PUT /api/account/backup-email { on } — whether each month's copy is emailed.
    if (action === 'backup-email' && req.method === 'PUT') {
      const { on } = validateBody(z.object({ on: z.boolean() }), req.body)
      await User.updateOne({ _id: user._id }, { $set: { emailBackups: on } })
      return res.json({ email: on })
    }

    // POST /api/account/restore { id | file, mode } — puts a kept copy (id) or a
    // backup file (its text, gzipped, as base64) back. Going back to one saves
    // how things are now first, so it can be undone.
    if (action === 'restore' && req.method === 'POST') {
      const { id, file, mode } = validateBody(restoreSchema, req.body)
      await limitBackups(user, 'restore')
      const copy = id ? await Backup.findOne({ _id: id, userId: user._id }) : null
      if (id && !copy) return res.status(404).json({ message: 'That copy is no longer kept.' })
      const data = copy ? openCopy(copy) : openUpload(file)
      const before = mode === 'replace' ? await saveCopy(user, 'before', { keepAll: true }) : null
      try {
        const result = await restore(user, data, mode, !!copy, dayOf(req))
        // Only now: a restore that failed must not cost an older copy
        if (before) await dropOldCopies(user, 'before')
        return res.json(result)
      } catch (err) {
        if (before && err instanceof HttpError) await before.deleteOne() // refused: nothing was changed
        throw err
      }
    }

    // POST /api/account/import — adds entries to one realm. Titles already in
    // the list (same AniList/TMDB id) are skipped; invalid rows are counted.
    if (action === 'import' && req.method === 'POST') {
      const { type, entries } = validateBody(importSchema, req.body)
      if (await overLimit(rateLimitKey(req, 'import'), 60 * 60 * 1000, 30))
        return res.status(429).json({ message: 'Too many imports. Please try again in an hour.' })

      const Model = MEDIA_MODELS[type]
      const idField = EXTERNAL_ID[type]
      const existing = await Model.find({ userId: user._id }).select({ [idField]: 1, tmdbKind: 1, title: 1 }).lean()
      // Dramas saved before films existed have no tmdbKind: they are series
      const seen = new Set(existing.map(e => e[idField] != null ? `${hasTmdbKind(type) ? (e.tmdbKind ?? 'tv') : ''}:${e[idField]}` : `t:${String(e.title).toLowerCase()}`))
      const toAdd = []
      let skipped = 0
      let invalid = 0
      entries.forEach(raw => {
        const parsed = MEDIA_SCHEMAS[type].safeParse(raw)
        if (!parsed.success) {
          invalid++
          return
        }
        const d = parsed.data
        const k = d[idField] != null ? `${hasTmdbKind(type) ? (d.tmdbKind ?? 'tv') : ''}:${d[idField]}` : `t:${d.title.toLowerCase()}`
        if (seen.has(k)) { skipped++; return }
        seen.add(k)
        toAdd.push({ ...d, userId: user._id })
      })
      let made = []
      if (toAdd.length) {
        try {
          made = await Model.insertMany(toAdd, { ordered: false })
        } catch (err) {
          // Duplicates that slipped past the check (another tab) are skipped.
          if (!err?.writeErrors && err?.code !== 11000) throw err
          made = err.insertedDocs ?? []
          skipped += toAdd.length - made.length
        }
        // Titles that were in the list before get their history back
        await moveHistory(type, made)
      }
      return res.json({ added: made.length, skipped, invalid })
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
