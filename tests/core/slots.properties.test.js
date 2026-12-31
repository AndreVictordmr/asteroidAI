import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { rollCombatReward, rollStock, buyFromStock, isExclusiveBlocked, addOrEvolve } from '../../src/script/core/build.js'
import { applyEventOption } from '../../src/script/core/events.js'
import { modelArb, CATALOG } from '../helpers/buildArbs.js'
import {
  modelBuildArb,
  makeRun,
  seedArb,
  unlockedArb,
  eventOptionArb,
  installedMods,
  walkRun,
  choicesArb,
  slotViolations,
} from '../helpers/runArbs.js'

/*
 * Propriedade extra, não numerada no design (requisito 22.13 e 6.17): slots de Modificação.
 * Recompensa, loja e eventos nunca oferecem Modificação de slot ocupado nem item com `requires`
 * não atendido, e nenhuma corrida chega a uma build que viole os slots.
 */

const byId = (id) => CATALOG.find((u) => u.id === id)

/** A oferta é aplicável: sem requisito pendente e, se for Modificação, nova e com slot livre. */
function expectOfferable(build, id) {
  const u = byId(id)
  expect(u).toBeDefined()
  if (u.requires) expect(build.some((e) => e.id === u.requires)).toBe(true)
  if (u.group === 'modification') {
    expect(build.some((e) => e.id === id)).toBe(false)
    expect(isExclusiveBlocked(build, u, CATALOG)).toBe(false)
  }
}

describe('Propriedade extra: slots de Modificação (22.13)', () => {
  // Garante: o que a recompensa e a loja oferecem cabe nos slots; eventos e compras em sequência deixam a build
  // válida (uma Modificação por slot, requisitos instalados); e um passeio completo pelo mapa também.
  it('recompensa, loja e eventos respeitam slots e requisitos', () => {
    // Feature: asteroidV0.1, Property extra (slots): valida 22.13, 6.17, 21.6, 23.5
    fc.assert(
      fc.property(
        modelBuildArb,
        unlockedArb,
        seedArb,
        fc.constantFrom(1, 2, 3),
        eventOptionArb,
        fc.nat({ max: 30 }),
        (({ model, build }, unlocked, seed, difficulty, opt, idx) => {
          const run = makeRun(model, 1, build, 10000)
          expect(slotViolations(build)).toEqual([])

          // Recompensa de combate.
          const r = rollCombatReward(run, difficulty, unlocked, CATALOG, GameConfig.rewards, createRng(seed))
          if (r.kind === 'upgrade' && !r.evolved) expectOfferable(build, r.id)
          if (r.kind === 'upgrade') expect(slotViolations(addOrEvolve(build, r.id, CATALOG, model))).toEqual([])

          // Loja: oferta inicial e, depois, compra de todos os itens em sequência.
          let stock = rollStock(run, unlocked, CATALOG, GameConfig.shop, createRng(seed))
          for (const item of stock.items) expectOfferable(build, item.id)
          let cur = run
          while (stock.items.length > 0) {
            const next = buyFromStock(cur, stock, stock.items[0].id, CATALOG)
            expect('error' in next).toBe(false)
            cur = next.run
            stock = next.stock
            expect(slotViolations(cur.build)).toEqual([])
            for (const item of stock.items) expectOfferable(cur.build, item.id)
          }

          // Evento (com a escolha de uma Modificação instalada, quando existe).
          const mods = installedMods(build)
          const removeId = mods.length > 0 ? mods[idx % mods.length] : undefined
          const res = applyEventOption(run, opt, { removeId }, unlocked, CATALOG, createRng(seed))
          expect(slotViolations(res.build)).toEqual([])
        }),
      ),
      { numRuns: 100 },
    )
  })

  it('um passeio pelo mapa nunca gera build com slot repetido', () => {
    fc.assert(
      fc.property(modelArb, seedArb, choicesArb, unlockedArb, (model, seed, choices, unlocked) => {
        const run = walkRun(model, seed, choices, unlocked)
        expect(slotViolations(run.build)).toEqual([])
      }),
      { numRuns: 50 },
    )
  })
})
