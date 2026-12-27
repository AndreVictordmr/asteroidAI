import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createMemoryStorage } from './memoryStorage.js'
import { seedArb, vec2Arb } from './arbitraries.js'

describe('createMemoryStorage', () => {
  it('devolve null para chave ausente e o texto gravado para chave existente', () => {
    const storage = createMemoryStorage()
    expect(storage.read('asteroid.progress')).toBeNull()
    storage.write('asteroid.progress', '{"a":1}')
    expect(storage.read('asteroid.progress')).toBe('{"a":1}')
  })

  it('aceita conteúdo inicial e permite conferir o que foi gravado', () => {
    const storage = createMemoryStorage({ k: 'v' })
    storage.write('outra', 'x')
    expect(storage.dump()).toEqual({ k: 'v', outra: 'x' })
  })
})

// Teste de fumaça: confirma que o fast-check roda dentro do Vitest.
// `fc.sample` só gera valores de exemplo; não é um teste de propriedade.
describe('arbitraries (fumaça do fast-check)', () => {
  it('gera sementes inteiras não negativas', () => {
    for (const seed of fc.sample(seedArb, 50)) {
      expect(Number.isInteger(seed)).toBe(true)
      expect(seed).toBeGreaterThanOrEqual(0)
    }
  })

  it('gera vetores finitos dentro do limite', () => {
    for (const v of fc.sample(vec2Arb(100), 50)) {
      expect(Number.isFinite(v.x) && Number.isFinite(v.y)).toBe(true)
      expect(Math.abs(v.x)).toBeLessThanOrEqual(100)
    }
  })
})
