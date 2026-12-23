import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { createElement } from 'react'
import axios from 'axios'
import { useSmartLists } from '../smartLists'

describe('saving smart lists', () => {
  it('never builds on the device copy: it would wipe lists made elsewhere', async () => {
    const put = vi.spyOn(axios, 'put').mockResolvedValue({ data: { lists: [] } })
    vi.spyOn(axios, 'get').mockResolvedValue({ data: { lists: [{ id: 'old', realm: 'screen' }] }, fromOfflineCopy: true })
    let api
    renderToString(createElement(() => { api = useSmartLists('screen'); return null }))
    await expect(api.upsert({ id: 'new', realm: 'screen' })).rejects.toThrow('nothing was changed')
    expect(put).not.toHaveBeenCalled()

    vi.spyOn(axios, 'get').mockResolvedValue({ data: { lists: [{ id: 'elsewhere', realm: 'anime' }] } })
    await api.upsert({ id: 'new', realm: 'screen' })
    expect(put.mock.calls[0][1].lists.map(l => l.id)).toEqual(['elsewhere', 'new'])
  })
})
