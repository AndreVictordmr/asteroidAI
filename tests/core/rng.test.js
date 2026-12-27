import { describe, it, expect } from 'vitest'
import { createRng } from '../../src/script/core/rng.js'

/** @param {import('../../src/script/core/rng.js').Rng} rng @param {number} n */
function take(rng, n) {
  return Array.from({ length: n }, () => rng.next())
}

describe('createRng', () => {
  it('repete a sequência para a mesma semente', () => {
    expect(take(createRng(42), 20)).toEqual(take(createRng(42), 20))
  })

  it('gera sequências diferentes para sementes diferentes', () => {
    expect(take(createRng(1), 5)).not.toEqual(take(createRng(2), 5))
  })

  it('devolve valores em [0, 1)', () => {
    for (const v of take(createRng(7), 1000)) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('não é constante', () => {
    expect(new Set(take(createRng(3), 100)).size).toBeGreaterThan(90)
  })
})
