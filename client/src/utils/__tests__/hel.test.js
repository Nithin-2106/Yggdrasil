import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }))

let hel, axios, doc
beforeAll(async () => {
  doc = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', new EventTarget())
  axios = (await import('axios')).default
  hel = await import('../hel.js')
  return () => vi.unstubAllGlobals()
})
beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); doc.hidden = false; hel.shutHel() })
afterEach(() => vi.useRealTimers())
const look = hidden => { doc.hidden = hidden; doc.dispatchEvent(new Event('visibilitychange')) }

describe('the key to the fifth door', () => {
  const speak = () => { axios.post.mockResolvedValue({ data: { key: 'k1' } }); return hel.speakWord('quiet-river') }

  it('is there after the right word, and goes with the account', async () => {
    await speak()
    expect(hel.helOpen()).toBe(true)
    window.dispatchEvent(new Event('ygg:account-changed'))
    expect(hel.helOpen()).toBe(false)
  })

  it('is dropped when the server refuses it, not when the server is out of reach', async () => {
    await speak()
    axios.get.mockRejectedValueOnce(new Error('offline'))
    await hel.checkKey()
    expect(hel.helOpen()).toBe(true)
    expect(axios.get.mock.calls[0][1].headers['X-Gate']).toBe('k1')
    axios.get.mockRejectedValueOnce({ response: { status: 403 } })
    await hel.checkKey()
    expect(hel.helOpen()).toBe(false)
  })
})

describe('an emailed code', () => {
  it('is remembered for ten minutes, until it is used or the account changes', async () => {
    axios.post.mockResolvedValue({ data: { key: 'k2' } })
    expect(hel.codeSent()).toBe(false)
    await hel.forgotWord()
    expect(hel.codeSent()).toBe(true)
    vi.advanceTimersByTime(10 * 60_000)
    expect(hel.codeSent()).toBe(false)
    await hel.forgotWord()
    await hel.resetWord('123456', 'quiet-river')
    expect(hel.codeSent()).toBe(false)
    await hel.forgotWord()
    window.dispatchEvent(new Event('ygg:account-changed'))
    expect(hel.codeSent()).toBe(false)
  })
})

describe('watchLeaving', () => {
  const watch = () => { const leave = vi.fn(); return { leave, stop: hel.watchLeaving(leave) } }

  it('leaves after a minute out of sight, not before', () => {
    const { leave, stop } = watch()
    look(true); vi.advanceTimersByTime(59_000); look(false)
    vi.advanceTimersByTime(120_000)
    expect(leave).not.toHaveBeenCalled()
    look(true); vi.advanceTimersByTime(60_000)
    expect(leave).toHaveBeenCalledTimes(1)
    stop()
  })

  it('leaves on coming back when the phone had stopped the clock', () => {
    const { leave, stop } = watch()
    look(true)
    vi.setSystemTime(Date.now() + 61_000)
    look(false)
    expect(leave).toHaveBeenCalledTimes(1)
    stop()
  })

  it('leaves when the page closes, until it is stopped', () => {
    const { leave, stop } = watch()
    window.dispatchEvent(new Event('pagehide'))
    stop()
    window.dispatchEvent(new Event('pagehide'))
    expect(leave).toHaveBeenCalledTimes(1)
  })
})
