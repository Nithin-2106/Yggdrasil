import { describe, expect, it } from 'vitest'
import axios from 'axios'
import { changedFields, fieldsToSave } from '../changedFields'

const stored = {
  _id: 'a1', title: 'Frieren', status: 'Watching', rating: null, episodes: { current: 10, total: 28 }, genres: ['Fantasy'],
  dateStarted: '2026-12-01T00:00:00.000Z', platforms: [{ _id: 'p1', name: 'Netflix' }], customTags: [],
}
const form = { ...stored, dateStarted: '2026-12-01', dateCompleted: '', review: '', platforms: [{ name: 'Netflix', url: '' }] }

describe('changedFields', () => {
  it('sends nothing the form left as it was', () => {
    expect(changedFields(form, stored)).toEqual({})
  })
  it('sends a new score alone, so progress made on another device stays', () => {
    expect(changedFields({ ...form, rating: 9 }, stored)).toEqual({ rating: 9 })
  })
  it('sends what was cleared, and progress as a whole', () => {
    expect(changedFields({ ...form, dateStarted: '', episodes: { current: 11, total: 28 } }, stored)).toEqual({ dateStarted: '', episodes: { current: 11, total: 28 } })
    expect(changedFields({ ...form, genres: [] }, stored)).toEqual({ genres: [] })
  })
})

describe('fieldsToSave', () => {
  const stored = { rating: 5, episodes: { current: 5, total: null } }, opened = { rating: 5, episodes: { current: 5, total: 12 } }
  const server = now => { axios.defaults.adapter = config => (now ? Promise.resolve({ data: now, status: 200, headers: {}, config }) : Promise.reject(new Error('offline'))) }
  it('saves a fresh total with the progress another device made', async () => {
    server({ episodes: { current: 8, total: null } })
    expect(await fieldsToSave('/x', { ...opened, rating: 9 }, stored, opened)).toEqual({ rating: 9, episodes: { current: 8, total: 12 } })
  })
  it('leaves progress alone when it can’t be read, and sends what was typed', async () => {
    server(null)
    expect(await fieldsToSave('/x', { ...opened, rating: 9 }, stored, opened)).toEqual({ rating: 9 })
    expect(await fieldsToSave('/x', { ...opened, episodes: { current: 6, total: 12 } }, stored, opened)).toEqual({ episodes: { current: 6, total: 12 } })
  })
})
