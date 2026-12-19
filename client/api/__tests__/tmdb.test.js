import { describe, it, expect, beforeAll } from 'vitest'
import { mockReqRes } from '../_lib/__tests__/testHelpers.js'

let handler

beforeAll(async () => {
  ;({ default: handler } = await import('../tmdb.js'))
})

describe('GET /api/tmdb path allowlist', () => {
  for (const path of ['account', 'movie/550/account_states', 'tv/1/account_states', '../3/authentication', 'tv/abc']) {
    it(`rejects "${path}"`, async () => {
      const { req, res } = mockReqRes({ method: 'GET', query: { path }, headers: {} })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    })
  }
})

describe('GET /api/tmdb append_to_response', () => {
  for (const [path, append] of [
    ['tv/1', 'account_states'],
    ['tv/1', 'credits,season/1'],
    ['search/tv', 'credits'],
    ['tv/1/credits', 'images'],
  ]) {
    it(`rejects "${append}" on "${path}"`, async () => {
      const { req, res } = mockReqRes({ method: 'GET', query: { path, append_to_response: append }, headers: {} })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    })
  }
})

describe('GET /api/tmdb new feature paths', () => {
  for (const [path, append] of [
    ['tv/1396/watch/providers'],
    ['movie/496243/watch/providers'],
    ['collection/10'],
    ['genre/tv/list'],
    ['movie/496243', 'credits,watch/providers'],
    ['search/person'],
    ['person/287', 'combined_credits,images'],
    ['tv/1396/season/1'],
    ['tv/1396', 'content_ratings,recommendations'],
  ]) {
    it(`passes the allowlist for "${path}"${append ? ` + ${append}` : ''}`, async () => {
      const saved = process.env.TMDB_KEY
      delete process.env.TMDB_KEY // stop before any network call
      try {
        const { req, res } = mockReqRes({ method: 'GET', query: append ? { path, append_to_response: append } : { path }, headers: {} })
        await handler(req, res)
        expect(res.statusCode).toBe(500) // reached the key check, past the allowlist
      } finally {
        if (saved !== undefined) process.env.TMDB_KEY = saved
      }
    })
  }
  for (const path of ['collection/abc', 'tv/1/watch', 'person/1/watch/providers', 'genre/anime/list', 'person/abc', 'search/company']) {
    it(`still rejects "${path}"`, async () => {
      const { req, res } = mockReqRes({ method: 'GET', query: { path }, headers: {} })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    })
  }
})

describe('GET /api/tmdb person appends', () => {
  it('refuses a series-only append on a person', async () => {
    const { req, res } = mockReqRes({ method: 'GET', query: { path: 'person/287', append_to_response: 'credits' }, headers: {} })
    await handler(req, res)
    expect(res.statusCode).toBe(400)
  })
  it('refuses a person append on a series', async () => {
    const { req, res } = mockReqRes({ method: 'GET', query: { path: 'tv/1396', append_to_response: 'combined_credits' }, headers: {} })
    await handler(req, res)
    expect(res.statusCode).toBe(400)
  })
})
