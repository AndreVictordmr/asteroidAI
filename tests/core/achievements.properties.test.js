import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { applyRunToProgress, emptyRunStats } from '../../src/script/core/achievements.js'
import { purchase } from '../../src/script/core/shop.js'
import { MODEL_IDS, UPGRADE_IDS, progressArb } from '../helpers/progressArbs.js'
import { runStatsArb, summaryArb } from '../helpers/modsArbs.js'

/*
 * Propriedades de conquistas e da loja permanente. Complementam achievements.test.js (exemplos).
 */

const cfg = GameConfig
const noDuplicates = (list) => new Set(list).size === list.length

describe('Propriedades de conquistas e loja permanente', () => {
  // Garante: terminar uma corrida nunca faz o progresso andar para trás. Estatísticas só sobem (e runsPlayed
  // sobe exatamente 1), conquistas e itens à venda só são acrescentados, nunca repetidos, e a entrada não muda.
  it('applyRunToProgress é monotônica e sem duplicatas', () => {
    // Feature: asteroidV0.1, Property 49: applyRunToProgress é monotônica: estatísticas nunca diminuem, conquistas e shopUnlocked só crescem, sem duplicatas
    fc.assert(
      fc.property(progressArb, runStatsArb, summaryArb, (p, run, summary) => {
        const before = structuredClone(p)
        const { progress, unlocked } = applyRunToProgress(p, run, summary, cfg)
        expect(p).toEqual(before)
        for (const k of Object.keys(p.stats)) expect(progress.stats[k]).toBeGreaterThanOrEqual(p.stats[k])
        expect(progress.stats.runsPlayed).toBe(p.stats.runsPlayed + 1)
        expect(progress.achievements).toEqual(expect.arrayContaining(p.achievements))
        expect(progress.shopUnlocked).toEqual(expect.arrayContaining(p.shopUnlocked))
        expect(noDuplicates(progress.achievements)).toBe(true)
        expect(noDuplicates(progress.shopUnlocked)).toBe(true)
        // O que foi conquistado agora é novo e seus itens estão à venda.
        for (const a of unlocked) {
          expect(p.achievements).not.toContain(a.id)
          for (const id of a.unlocks) expect(progress.shopUnlocked).toContain(id)
        }
        // Saldo, recorde e listas liberadas são do finishRun e do purchase: não mudam aqui.
        expect(progress.balance).toBe(p.balance)
        expect(progress.highScore).toBe(p.highScore)
        expect(progress.unlockedUpgrades).toEqual(p.unlockedUpgrades)
        expect(progress.unlockedModels).toEqual(p.unlockedModels)
      }),
      { numRuns: 100 },
    )
  })

  // Garante: repetir uma corrida vazia não traz nada novo. A segunda aplicação só conta mais uma partida
  // (runsPlayed + 1); conquistas e itens à venda ficam iguais aos da primeira, e a primeira já os estabilizou.
  it('applyRunToProgress é idempotente para corrida vazia', () => {
    // Feature: asteroidV0.1, Property 50: applyRunToProgress com corrida vazia é idempotente (conquistas e shopUnlocked não mudam na repetição)
    fc.assert(
      fc.property(progressArb, (p) => {
        // Corrida vazia: derrota sem nada destruído. (Uma vitória soma runsWon e pode cruzar um limite.)
        const empty = { nodesCompleted: 0, score: 0, victory: false }
        const once = applyRunToProgress(p, emptyRunStats(), empty, cfg)
        const twice = applyRunToProgress(once.progress, emptyRunStats(), empty, cfg)
        expect(twice.unlocked).toEqual([])
        expect(twice.progress.achievements).toEqual(once.progress.achievements)
        expect(twice.progress.shopUnlocked).toEqual(once.progress.shopUnlocked)
        expect(twice.progress.stats).toEqual({
          ...once.progress.stats,
          runsPlayed: once.progress.stats.runsPlayed + 1,
        })
      }),
      { numRuns: 100 },
    )
  })

  const refArb = fc.oneof(
    fc.constantFrom(...UPGRADE_IDS).map((id) => ({ kind: 'upgrade', id })),
    fc.constantFrom(...MODEL_IDS).map((id) => ({ kind: 'model', id })),
    fc.constant({ kind: 'upgrade', id: 'naoExiste' }),
  )

  // Garante: nenhum item sai da loja sem uma conquista tê-lo posto à venda. Compra aceita implica item em
  // shopUnlocked, ainda não liberado e com saldo suficiente, e só ele entra nas listas, pelo preço cobrado.
  it('purchase nunca libera item fora de shopUnlocked', () => {
    // Feature: asteroidV0.1, Property 51: purchase nunca libera item fora de shopUnlocked (valida 11.2, 11.4, conquistas)
    fc.assert(
      fc.property(progressArb, refArb, (p, item) => {
        const r = purchase(p, item, cfg.upgrades.catalog, cfg.models)
        const owned = (item.kind === 'model' ? p.unlockedModels : p.unlockedUpgrades).includes(item.id)
        if (!p.shopUnlocked.includes(item.id) && !owned) expect(r.ok).toBe(false)
        if (!r.ok) return
        expect(p.shopUnlocked).toContain(item.id)
        expect(owned).toBe(false)
        expect(r.progress.balance).toBeGreaterThanOrEqual(0)
        expect(r.progress.balance).toBeLessThan(p.balance + 1)
        expect(r.progress.shopUnlocked).toEqual(p.shopUnlocked)
        const added = [
          ...r.progress.unlockedUpgrades.filter((id) => !p.unlockedUpgrades.includes(id)),
          ...r.progress.unlockedModels.filter((id) => !p.unlockedModels.includes(id)),
        ]
        expect(added).toEqual([item.id])
        expect(noDuplicates(r.progress.unlockedUpgrades)).toBe(true)
        expect(noDuplicates(r.progress.unlockedModels)).toBe(true)
      }),
      { numRuns: 200 },
    )
  })
})
