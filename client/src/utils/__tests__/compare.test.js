import { describe, it, expect, beforeEach } from 'vitest'
import { parseCompareIds, compareHref, compareToken, compareRows } from '../compare'
import { plainText, previewTarget } from '../preview'

describe('compare selection', () => {
  it('parses anime ids, drops junk and duplicates, keeps three', () => {
    expect(parseCompareIds('anime', '1,abc,1,2,3,4')).toEqual([{ kind: 'tv', id: '1' }, { kind: 'tv', id: '2' }, { kind: 'tv', id: '3' }])
  })
  it('keeps series and films apart for dramas', () => {
    expect(parseCompareIds('drama', 'tv:1396,movie:1396,99,film:3')).toEqual([
      { kind: 'tv', id: '1396' }, { kind: 'movie', id: '1396' }, { kind: 'tv', id: '99' },
    ])
  })
  it('builds the page address', () => {
    expect(compareHref('drama', [{ id: '1', kind: 'movie' }, { id: '2', kind: 'tv' }])).toBe('/midgard?page=Compare&ids=movie:1,tv:2')
    expect(compareHref('manga', [])).toBe('/valhalla?page=Compare')
    expect(compareToken('anime', 5, 'movie')).toBe('5')
  })
  it('has realm-specific rows', () => {
    expect(compareRows('manga').map(r => r[0])).not.toContain('episodeLength')
    expect(compareRows('anime').map(r => r[0])).toContain('episodeLength')
    expect(compareRows('drama').map(r => r[0])).toContain('language')
  })
})

describe('hover preview helpers', () => {
  beforeEach(() => {
    globalThis.window = { location: { origin: 'http://x.test', search: '' } }
  })
  const link = (href, extra = {}) => ({ getAttribute: k => (k === 'href' ? href : extra[k] ?? null) })
  it('finds the title an Info link points at', () => {
    expect(previewTarget(link('/alfheim?page=Info&id=21'))).toEqual({ realm: 'anime', id: '21', kind: 'tv' })
    expect(previewTarget(link('/midgard?page=Info&id=603&kind=movie'))).toEqual({ realm: 'drama', id: '603', kind: 'movie' })
    expect(previewTarget(link('/valhalla?page=Archive'))).toBeNull()
    expect(previewTarget(link('https://other.example/alfheim?page=Info&id=1'))).toBeNull()
    expect(previewTarget(link(null, { 'data-preview': 'manga:30013' }))).toEqual({ realm: 'manga', id: '30013', kind: 'tv' })
  })
  it('strips markup from synopses', () => {
    expect(plainText('A <i>dark</i> tale.<br>(Source: Crunchyroll) &amp; more')).toBe('A dark tale. & more')
  })
})
