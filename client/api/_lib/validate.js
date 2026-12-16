import { ZodError } from 'zod'

/**
 * Parses `body` against `schema`. On success, returns the parsed
 * (and type-coerced/defaulted) data. On failure, throws a ValidationError
 * carrying a single human-readable message — callers should catch this
 * and respond with { message } at whatever status code they choose
 * (almost always 400).
 */
// Plain-English names for fields, so messages read "Episodes watched: …"
// rather than "episodes.current: …".
const FIELD_NAMES = {
  'episodes.current': 'Episodes watched', 'episodes.total': 'Total episodes',
  'chapters.current': 'Chapters read', 'chapters.total': 'Total chapters',
  rating: 'Rating', year: 'Year', title: 'Title', review: 'Review',
  dateStarted: 'Start date', dateCompleted: 'Finish date',
  coverImage: 'Cover image', platforms: 'Platforms', customTags: 'Tags',
  rewatchCount: 'Rewatches', rereadCount: 'Re-reads',
  username: 'Username', email: 'Email', password: 'Password', profileImage: 'Profile picture',
  status: 'Status', format: 'Format', type: 'Type',
}

function friendlyMessage(issue) {
  const path = issue.path.join('.')
  // Our own messages are already full sentences ("Password must be…").
  const custom = /^[A-Z]/.test(issue.message) && !/^(Invalid|Expected|Too (big|small)|Required)\b/.test(issue.message)
  if (custom || !path) return issue.message
  const name = FIELD_NAMES[path] || FIELD_NAMES[issue.path[0]] || 'This field'
  if (issue.code === 'invalid_value' || issue.code === 'invalid_enum_value') return `${name} isn’t one of the allowed choices`
  if (issue.code === 'invalid_type') return `${name} is missing or not the right kind of value`
  if (issue.code === 'too_big') return `${name} is too ${issue.origin === 'string' || issue.type === 'string' ? 'long' : 'large'}`
  if (issue.code === 'too_small') return `${name} is too ${issue.origin === 'string' || issue.type === 'string' ? 'short' : 'small'}`
  return `${name}: ${issue.message}`
}

export class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
  }
}

export function validateBody(schema, body) {
  try {
    return schema.parse(body)
  } catch (err) {
    if (err instanceof ZodError) {
      // Surface just the first issue as a single friendly message —
      // keeps the { message: string } response shape the frontend
      // already expects everywhere (e.g. err.response?.data?.message
      // in ProfilePage.jsx, InfoPage.jsx modals, etc.) with zero
      // frontend changes required.
      const first = err.issues[0]
      throw new ValidationError(friendlyMessage(first))
    }
    throw err
  }
}