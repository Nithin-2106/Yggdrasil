import { describe, it, expect } from 'vitest'
import { formatRuntime, pickStaff } from '../info/infoUtil'

describe('Info page helpers', () => {
  it('writes the running time', () => {
    expect(formatRuntime(24, 'Series')).toBe('24m/ep')
    expect(formatRuntime(110, 'Movie')).toBe('110m')
    expect(formatRuntime(0, 'Movie')).toBeNull()
  })
  it('picks staff by base role', () => {
    const staff = pickStaff({ staff: { edges: [{ role: 'Script (eps 1-3)' }, { role: 'Key Animation' }, { role: 'Director' }] } })
    expect(staff.map(e => e.role)).toEqual(['Script (eps 1-3)', 'Director'])
    expect(pickStaff({})).toEqual([])
  })
})
