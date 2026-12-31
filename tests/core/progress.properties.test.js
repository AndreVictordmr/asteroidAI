import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { printProgress, parseProgress, initialProgress } from '../../src/script/core/progress.js'
import { progressArb, corruptionArb } from '../helpers/progressArbs.js'

const NUM_RUNS = 200

describe('Serialização do progresso (propriedades)', () => {
  // Feature: asteroidV0.1, Property 28: Round trip do progresso e validade do JSON
  // Garante que gravar e ler devolve os mesmos dados e que o texto gravado é JSON válido.
  // Requisitos: 12.4, 12.5, 12.6, 12.7
  it('Property 28: parseProgress(printProgress(x)) equivale a x e o texto é JSON válido', () => {
    fc.assert(
      fc.property(progressArb, (x) => {
        const text = printProgress(x)
        expect(() => JSON.parse(text)).not.toThrow()
        expect(parseProgress(text)).toEqual({ ok: true, data: x })
      }),
      { numRuns: NUM_RUNS },
    )
  })

  it('Property 28 (complemento): o progresso inicial também faz a ida e volta', () => {
    const p = initialProgress()
    expect(parseProgress(printProgress(p))).toEqual({ ok: true, data: p })
  })

  // Feature: asteroidV0.1, Property 29: Erro descritivo na análise
  // Garante que um campo ausente ou fora do intervalo gera erro apontando exatamente esse campo.
  // Requisitos: 12.8
  it('Property 29: campo ausente ou inválido gera erro com o `field` correto', () => {
    fc.assert(
      fc.property(corruptionArb, ({ bad, field }) => {
        const r = parseProgress(JSON.stringify(bad))
        expect(r.ok).toBe(false)
        expect(r.error.field).toBe(field)
        expect(r.error.message.length).toBeGreaterThan(0)
      }),
      { numRuns: NUM_RUNS },
    )
  })

  it('Property 29 (complemento): texto que não é objeto JSON dá field "$"', () => {
    for (const t of ['', '{', 'null', '[]', '42', '"x"']) {
      const r = parseProgress(t)
      expect(r.ok).toBe(false)
      expect(r.error.field).toBe('$')
    }
  })
})