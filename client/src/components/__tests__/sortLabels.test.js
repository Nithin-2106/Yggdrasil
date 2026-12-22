import { describe, it, expect } from 'vitest'
import { sortButtonLabel } from '../sortLabels'

describe('sort button labels', () => {
  const dirLabel = (key, dir) => (key === 'title' ? (dir === 'asc' ? 'A → Z' : 'Z → A') : dir === 'asc' ? 'low → high' : 'high → low')
  const defaultDir = key => (key === 'title' ? 'asc' : 'desc')
  const label = (name, key, chain) => sortButtonLabel(name, key, chain, dirLabel, defaultDir)

  it('says the direction and what the next click does', () => {
    expect(label('Title', 'title', [])).toBe('Sort by Title')
    expect(label('Title', 'title', [{ key: 'title', dir: 'asc' }])).toBe('Title: A → Z. Activate to reverse.')
    expect(label('Title', 'title', [{ key: 'title', dir: 'desc' }])).toBe('Title: Z → A. Activate to stop sorting.')
  })

  it('says the place in a sort by several columns', () => {
    expect(label('My Score', 'rating', [{ key: 'title', dir: 'asc' }, { key: 'rating', dir: 'desc' }]))
      .toBe('My Score: high → low, sort level 2 of 2. Activate to reverse.')
  })
})
