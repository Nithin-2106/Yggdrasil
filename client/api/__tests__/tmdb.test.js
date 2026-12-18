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
