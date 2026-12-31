import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { rollEvent, applyEventOption } from '../../src/script/core/events.js'
import { CATALOG } from '../helpers/buildArbs.js'
import {
  runArb,
  seedArb,
  unlockedArb,
  eventCatalogArb,
  eventOptionArb,
  installedMods,
  dependentsClosure,
  slotViolations,
  ALL_IDS,
} from '../helpers/runArbs.js'

/*
 * Propriedade 38 (eventos). Em falha, o fast-check imprime o `seed` e o contraexemplo
 * (corrida, opção, escolha e semente do rng).
 */

const byId = (id) => CATALOG.find((u) => u.id === id)

describe('Property 38: Eventos', () => {
  // Garante: cada evento tem 2 ou 3 opções; só `remove` e `swapMod` tiram Modificações, e só a escolhida
  // (com o que dependia dela); eventos que não são de moeda não mexem na moeda; catálogo vazio dá null.
  it('opções, moeda, modificações e catálogo vazio', () => {
    // Feature: asteroidV0.1, Property 38: Eventos (valida 20.1, 20.2, 20.4, 20.5, 6.5)
    fc.assert(
      fc.property(
        eventCatalogArb,
        runArb,
        eventOptionArb,
        unlockedArb,
        fc.boolean(),
        fc.nat({ max: 30 }),
        fc.constantFrom(...ALL_IDS),
        seedArb,
        (events, run, opt, unlocked, useInstalled, idx, anyId, seed) => {
          // Sorteio do evento.
          const rolled = rollEvent(events, createRng(seed))
          if (events.length === 0) expect(rolled).toBeNull()
          else {
            expect(events).toContain(rolled)
            expect(rolled.options.length).toBeGreaterThanOrEqual(2)
            expect(rolled.options.length).toBeLessThanOrEqual(3)
            expect(rollEvent(events, createRng(seed))).toEqual(rolled)
          }

          // Aplicação da opção.
          const mods = installedMods(run.build)
          const removeId = useInstalled && mods.length > 0 ? mods[idx % mods.length] : anyId
          const before = JSON.stringify(run)
          const res = applyEventOption(run, opt, { removeId }, unlocked, CATALOG, createRng(seed))
          expect(JSON.stringify(run)).toBe(before) // pura: não muda a entrada

          const fx = opt.effect
          const origIds = run.build.map((e) => e.id)
          const resIds = res.build.map((e) => e.id)
          expect(slotViolations(res.build)).toEqual([])
          expect(res.ship.hp).toBeGreaterThanOrEqual(1)
          expect(res.ship.hp).toBeLessThanOrEqual(res.ship.maxHp)

          // Moeda: só o efeito de moeda a altera (e sem custo para o jogador nos demais).
          if (fx.kind === 'coins') expect(res.coins).toBe(Math.max(0, run.coins + fx.amount))
          else expect(res.coins).toBe(run.coins)

          if (fx.kind === 'heal') {
            expect(res.ship.hp).toBe(Math.min(run.ship.maxHp, run.ship.hp + fx.amount))
            expect(res.build).toEqual(run.build)
          }
          if (fx.kind === 'coins') expect(res.build).toEqual(run.build)

          if (fx.kind === 'grant' || fx.kind === 'grantId') {
            // Nenhuma Modificação instalada some ou muda; no máximo um item novo ou um nível a mais.
            for (const id of origIds) expect(resIds).toContain(id)
            for (const e of run.build) expect(res.build.find((x) => x.id === e.id).level).toBeGreaterThanOrEqual(e.level)
            expect(resIds.length - origIds.length).toBeLessThanOrEqual(1)
            for (const id of installedMods(run.build)) expect(res.build.find((x) => x.id === id).level).toBe(1)
            if (fx.kind === 'grant' && res.build !== run.build) {
              const changed = res.build.filter((e) => !run.build.some((o) => o.id === e.id && o.level === e.level))
              for (const e of changed) {
                const u = byId(e.id)
                expect(unlocked).toContain(e.id)
                expect(u.category === fx.category || u.sub === fx.category).toBe(true)
              }
            }
          }

          if (fx.kind === 'remove' || fx.kind === 'swapMod') {
            const isInstalledMod = mods.includes(removeId)
            if (!isInstalledMod) {
              expect(res).toBe(run) // escolha inválida não muda nada
            } else if (fx.kind === 'swapMod' && res === run) {
              // Sem candidato de troca (nada liberado do mesmo slot), a build fica como estava.
              expect(res.build).toEqual(run.build)
            } else {
              const gone = dependentsClosure(removeId)
              const kept = run.build.filter((e) => !gone.has(e.id))
              // Tudo que não dependia da Modificação escolhida continua igual.
              expect(res.build.filter((e) => kept.some((k) => k.id === e.id))).toEqual(kept)
              const added = res.build.filter((e) => !kept.some((k) => k.id === e.id))
              if (fx.kind === 'remove') {
                expect(added).toEqual([])
                expect(res.build).toEqual(kept)
              } else {
                // Troca: no máximo uma Modificação nova, liberada, do mesmo slot, e não a removida.
                expect(added.length).toBeLessThanOrEqual(1)
                const old = byId(removeId)
                for (const e of added) {
                  const u = byId(e.id)
                  expect(u.group).toBe('modification')
                  expect(e.id).not.toBe(removeId)
                  expect(unlocked).toContain(e.id)
                  expect(old.exclusive ? u.exclusive === old.exclusive : u.category === old.category).toBe(true)
                }
              }
            }
          }
        },
      ),
      { numRuns: 100 },
    )
  })

  it('o catálogo de eventos da configuração tem 2 ou 3 opções por evento (20.1)', () => {
    for (const ev of GameConfig.events) {
      expect(ev.options.length).toBeGreaterThanOrEqual(2)
      expect(ev.options.length).toBeLessThanOrEqual(3)
    }
    expect(rollEvent([], createRng(1))).toBeNull()
  })
})
