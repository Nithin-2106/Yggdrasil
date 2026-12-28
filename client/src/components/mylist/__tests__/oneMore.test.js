import { describe, it, expect } from 'vitest'
import { canGoOn } from '../listModel'
import { askAniList, nearEnd, oneMore } from '../useOneMore'

const running = { counter: 'episodes', active: 'Watching', ongoing: true }
const entry = (current, total, more) => ({ _id: 'a', title: 'Signal', status: 'Watching', episodes: { current, total }, ...more })

describe('the + in My List', () => {
  it('shows on what you are watching or reading, but not on films or finished titles', () => {
    expect(canGoOn(entry(3, 12), 'Watching')).toBe(true)
    expect(canGoOn(entry(3, null), 'Watching')).toBe(true)
    expect(canGoOn(entry(12, 12, { status: 'Completed' }), 'Watching')).toBe(false)
    expect(canGoOn(entry(0, 12, { status: 'Plan to Watch' }), 'Watching')).toBe(false)
    expect(canGoOn(entry(0, 1, { format: 'Movie' }), 'Watching')).toBe(false)
  })
  it('asks the catalogue only when one more reaches the end', () => {
    expect(nearEnd(entry(3, 12), 'episodes')).toBe(false)
    expect(nearEnd(entry(11, 12), 'episodes')).toBe(true)
    expect(nearEnd(entry(12, 12), 'episodes')).toBe(true)
    expect(nearEnd(entry(400, null), 'episodes')).toBe(false)
  })
  it('adds one and says which', () => {
    const { patch, text } = oneMore(running, entry(3, 12), 'episode')
    expect(patch.episodes.current).toBe(4)
    expect(patch.status).not.toBe('Completed')
    expect(text).toBe('Signal: episode 4')
  })
  it('finishes a title only when it has ended', () => {
    const ended = { ...running, total: 12, ongoing: false }
    const last = oneMore(ended, entry(11, 12), 'episode')
    expect(last.patch).toMatchObject({ status: 'Completed', episodes: { current: 12 } })
    expect(last.text).toMatch(/You finished Signal/)
    expect(oneMore({ ...running, total: 12 }, entry(11, 12), 'episode').patch.status).not.toBe('Completed')
  })
  it('has nothing to add past the last one out, and says if it could not check', () => {
    const caughtUp = { ...running, total: 12 }
    expect(oneMore(caughtUp, entry(12, 12), 'episode')).toEqual({ text: 'Signal: that’s every episode so far' })
    const unsure = oneMore(running, entry(12, 12), 'episode', false)
    expect(unsure.patch).toBeUndefined()
    expect(unsure.text).toMatch(/Couldn’t check Signal/)
  })
  it('takes a title on a break for unfinished', async () => {
    expect(await askAniList(async () => ({ chapters: 40, status: 'HIATUS' }))({ anilistId: 5 })).toEqual({ total: 40, ongoing: true })
  })
  it('reads AniList’s answer', async () => {
    expect(await askAniList(async () => ({ episodes: 24, status: 'FINISHED' }))({ anilistId: '5' })).toEqual({ total: 24, ongoing: false })
    expect(await askAniList(async () => ({ chapters: null, status: 'RELEASING' }))({ anilistId: 5 })).toEqual({ total: null, ongoing: true })
    expect(await askAniList(() => { throw new Error('never asked') })({})).toEqual({ ongoing: false })
    await expect(askAniList(async () => null)({ anilistId: 5 })).rejects.toThrow()
  })
})
