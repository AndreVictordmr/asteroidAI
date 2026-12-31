import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createSaveSystem, PROGRESS_KEY, BACKUP_PREFIX } from '../../src/script/app/save.js'
import { initialProgress, parseProgress, printProgress } from '../../src/script/core/progress.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'
import { garbageTextArb, progressArb } from '../helpers/progressArbs.js'

const NUM_RUNS = 150

describe('SaveSystem (propriedades)', () => {
  // Feature: asteroidV0.1, Property 30: Recuperação de dado corrompido
  // Garante que texto inválido vira progresso inicial, com o original guardado em cópia e aviso ao jogador.
  // Requisitos: 12.3
  it('Property 30: texto inválido preserva a cópia, volta ao inicial e avisa', () => {
    fc.assert(
      fc.property(garbageTextArb, fc.nat({ max: 2 ** 31 }), (text, now) => {
        fc.pre(!parseProgress(text).ok)
        const storage = createMemoryStorage({ [PROGRESS_KEY]: text })
        const { data, notice } = createSaveSystem(storage, () => now).load()
        expect(data).toEqual(initialProgress())
        expect(typeof notice).toBe('string')
        expect(notice.length).toBeGreaterThan(0)
        expect(storage.dump()[`${BACKUP_PREFIX}${now}`]).toBe(text)
      }),
      { numRuns: NUM_RUNS },
    )
  })

  it('Property 30 (complemento): dados válidos carregam sem aviso e save/load faz a ida e volta', () => {
    fc.assert(
      fc.property(progressArb, (x) => {
        const storage = createMemoryStorage()
        const save = createSaveSystem(storage, () => 1)
        save.save(x)
        expect(storage.dump()[PROGRESS_KEY]).toBe(printProgress(x))
        expect(save.load()).toEqual({ data: x })
        expect(Object.keys(storage.dump()).filter((k) => k.startsWith(BACKUP_PREFIX))).toEqual([])
      }),
      { numRuns: NUM_RUNS },
    )
  })
})