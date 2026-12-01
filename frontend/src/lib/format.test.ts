import { describe, expect, it } from 'vitest'

function maxRestrictions(n: number) {
  return Math.floor(n / 4)
}

describe('exclusion quota helper', () => {
  it('rounds down', () => {
    expect(maxRestrictions(12)).toBe(3)
    expect(maxRestrictions(14)).toBe(3)
    expect(maxRestrictions(16)).toBe(4)
  })
})
