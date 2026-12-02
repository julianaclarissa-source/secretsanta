import { describe, expect, it } from 'vitest'

function firstRevealLabel(mode: string, firstDone: boolean) {
  if (firstDone) return 'Segure para ver quem tirei'
  return mode === 'face' ? 'Revelar foto (Face Reveal)' : 'Raspe aqui para revelar'
}

describe('reveal modes', () => {
  it('labels first scratch vs face vs hold', () => {
    expect(firstRevealLabel('scratch', false)).toBe('Raspe aqui para revelar')
    expect(firstRevealLabel('face', false)).toBe('Revelar foto (Face Reveal)')
    expect(firstRevealLabel('scratch', true)).toBe('Segure para ver quem tirei')
  })
})
