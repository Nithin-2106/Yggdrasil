import { describe, it, expect } from 'vitest'
import { readScore, readVotes, votesText } from '../ratings'

describe('a MyDramaList rating as typed', () => {
  it('reads the score', () => {
    expect(['8.6', '8,6', ' 9 ', '10'].map(readScore)).toEqual([8.6, 8.6, 9, 10])
    expect(['', '86', '0', '10.1', '8.65', 'abc', '-8'].map(readScore)).toEqual(Array(7).fill(null))
  })
  it('reads the votes', () => {
    expect(['', '45210', '45,210', '45 210', '1,234,567', '45k', '1.2m', '1'].map(readVotes)).toEqual([0, 45210, 45210, 45210, 1234567, 45000, 1200000, 1])
    expect(['lots', '45x', '-3', '8.6', '999999999'].map(readVotes)).toEqual(Array(5).fill(null))
  })
  it('writes the votes short', () => {
    expect([1, 950, 8400, 45210, 2300000].map(votesText)).toEqual(['1 vote', '950 votes', '8.4K votes', '45K votes', '2.3M votes'])
  })
})
