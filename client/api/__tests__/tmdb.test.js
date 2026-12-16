import { describe, it, expect, beforeAll } from 'vitest'
import { mockReqRes } from '../_lib/__tests__/testHelpers.js'

let handler

beforeAll(async () => {
  ;({ default: handler } = await import('../tmdb.js'))
})

describe('GET /api/tmdb path allowlist', () => {
  for (const path of ['account', 'movie/550', 'tv/1/account_states', '../3/authentication', 'tv/abc']) {
    it(`rejects "${path}"`, async () => {
      const { req, res } = mockReqRes({ method: 'GET', query: { path }, headers: {} })
      await handler(req, res)
      expect(res.statusCode).toBe(400)
    })
  }
})
