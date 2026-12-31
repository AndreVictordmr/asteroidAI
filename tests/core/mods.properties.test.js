import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { addOrEvolve, computeStats } from '../../src/script/core/build.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { createRng } from '../../src/script/core/rng.js'
import { CATALOG, modelArb } from '../helpers/buildArbs.js'
import { asteroidOnShipArb, combatShip, combatState, hazardOnShipArb } from '../helpers/combatArbs.js'
import { buildFromIds, seedArb } from '../helpers/runArbs.js'
import { dashSequenceArb, shieldSequenceArb } from '../helpers/modsArbs.js'

/*
 * Propriedades das opções de escudo (22.16) e do Impulso (22.17). Complementam
 * mods.build.test.js e mods.combat.test.js, que verificam exemplos fixos.
 * Em falha, o fast-check imprime a semente e o contraexemplo (modelo, sequência, semente do rng).
 */

const cfg = GameConfig
const SHIELD_MODES = ['shieldBlast', 'shieldReflect', 'shieldPhase']
const count = (build, ids) => build.filter((e) => ids.includes(e.id)).length
const resolve = (state, seed) => resolveCollisions(state, detectCollisions(state, cfg), createRng(seed), cfg)

describe('Propriedades de escudo e Impulso (22.16, 22.17)', () => {
  // Garante: por qualquer caminho de compras e recompensas (qualquer sequência de addOrEvolve, em qualquer
  // modelo), a build nunca tem duas opções de escudo ao mesmo tempo, nem em um estado intermediário.
  it('opções de escudo nunca coexistem', () => {
    // Feature: asteroidV0.1, Property 44: as opções shieldBlast, shieldReflect e shieldPhase nunca coexistem na build (valida 22.16)
    fc.assert(
      fc.property(modelArb, shieldSequenceArb, (model, ids) => {
        let build = []
        for (const id of ids) {
          build = addOrEvolve(build, id, CATALOG, model)
          expect(count(build, SHIELD_MODES)).toBeLessThanOrEqual(1)
        }
      }),
      { numRuns: 200 },
    )
  })

  // Garante: com o escudo de dimensão pronto, qualquer perigo (asteroide ou projétil inimigo) é absorvido
  // sem tirar vida, a nave fica sem dano por shieldPhaseTime e a recarga é a do escudo mais o bônus da dimensão.
  it('escudo de dimensão: absorve, pisca por shieldPhaseTime e recarrega com bônus', () => {
    // Feature: asteroidV0.1, Property 45: com shieldPhase, impacto com escudo pronto não tira vida, define invulnerableFor = shieldPhaseTime e a recarga vira shieldRechargeTime + shield.phaseRechargeBonus (valida 22.7, 22.16)
    fc.assert(
      fc.property(
        modelArb,
        fc.integer({ min: 0, max: 4 }),
        fc.integer({ min: 0, max: 4 }),
        hazardOnShipArb,
        seedArb,
        (model, rechargeLevels, phaseLevels, hazard, seed) => {
          const ids = ['shield', 'shieldPhase', ...Array(rechargeLevels).fill('shieldRecharge'), ...Array(phaseLevels).fill('shieldPhaseTime')]
          const stats = computeStats(model, buildFromIds(model, ids), CATALOG)
          expect(stats.shieldRechargeTime).toBeGreaterThan(0)
          expect(stats.shieldPhaseTime).toBeGreaterThan(0)
          const state = combatState({ ship: combatShip({ stats, shieldCooldown: 0, invulnerableFor: 0 }), ...hazard })
          const { state: out, events } = resolve(state, seed)
          expect(out.ship.hp).toBe(state.ship.hp)
          expect(out.ship.invulnerableFor).toBe(stats.shieldPhaseTime)
          expect(out.ship.shieldCooldown).toBe(stats.shieldRechargeTime + cfg.shield.phaseRechargeBonus)
          expect(events.some((e) => e.type === 'shieldAbsorbed')).toBe(true)
        },
      ),
      { numRuns: 100 },
    )
  })

  // Garante: por qualquer caminho de compras, as duas modificações de Impulso (dano e desaparecer) nunca
  // ficam juntas, nem em um estado intermediário. O slot de Impulso tem uma vaga só.
  it('dashDamage e dashGhost nunca coexistem', () => {
    // Feature: asteroidV0.1, Property 46: dashDamage e dashGhost nunca coexistem na build (valida 22.13, 22.17)
    fc.assert(
      fc.property(modelArb, dashSequenceArb, (model, ids) => {
        let build = []
        for (const id of ids) {
          build = addOrEvolve(build, id, CATALOG, model)
          expect(count(build, ['dashDamage', 'dashGhost'])).toBeLessThanOrEqual(1)
        }
      }),
      { numRuns: 200 },
    )
  })

  // Garante: com o Impulso que desaparece, nenhum perigo tira vida durante o surto, com escudo pronto ou
  // não, e o escudo não é gasto.
  it('com dashGhost nenhum impacto tira vida durante o surto', () => {
    // Feature: asteroidV0.1, Property 47: com dashGhost nenhum impacto tira vida durante o surto (valida 22.17)
    fc.assert(
      fc.property(
        modelArb,
        fc.boolean(),
        fc.double({ min: 0.001, max: 0.3, noNaN: true }),
        hazardOnShipArb,
        seedArb,
        (model, withShield, dashTimer, hazard, seed) => {
          const stats = computeStats(model, buildFromIds(model, ['dashGhost', ...(withShield ? ['shield'] : [])]), CATALOG)
          expect(stats.dashGhost).toBe(1)
          const state = combatState({ ship: combatShip({ stats, dashTimer, invulnerableFor: 0, shieldCooldown: 0 }), ...hazard })
          const { state: out, events } = resolve(state, seed)
          expect(out.ship.hp).toBe(state.ship.hp)
          expect(out.ship.shieldCooldown).toBe(0)
          expect(events.some((e) => e.type === 'shipDamaged')).toBe(false)
        },
      ),
      { numRuns: 100 },
    )
  })

  // Garante: com o Impulso de dano, em um mesmo surto cada alvo perde exatamente `dashContactDamage`, por mais
  // passos que a nave fique tocando nele. Os asteroides têm vida de sobra para nenhum ser destruído.
  it('com dashDamage cada alvo toma dano no máximo uma vez por surto', () => {
    // Feature: asteroidV0.1, Property 48: com dashDamage cada alvo toma dano no máximo uma vez por surto (valida 22.17)
    fc.assert(
      fc.property(
        modelArb,
        fc.integer({ min: 0, max: 3 }),
        fc.array(asteroidOnShipArb(1), { minLength: 1, maxLength: 3 }),
        fc.integer({ min: 2, max: 8 }),
        seedArb,
        (model, powerLevels, shapes, steps, seed) => {
          const stats = computeStats(model, buildFromIds(model, ['dashDamage', ...Array(powerLevels).fill('dashDamagePower')]), CATALOG)
          const dmg = stats.dashContactDamage
          expect(dmg).toBeGreaterThanOrEqual(1)
          const asteroids = shapes.map((a, i) => ({ ...a, id: i + 1, hp: 1000 }))
          let state = combatState({ ship: combatShip({ stats, dashTimer: 0.2, hp: 1_000_000, maxHp: 1_000_000 }), asteroids })
          for (let i = 0; i < steps; i++) state = resolve(state, seed + i).state
          for (const a of asteroids) {
            const now = state.asteroids.find((x) => x.id === a.id)
            expect(a.hp - now.hp).toBe(dmg)
          }
          expect([...state.ship.dashHitIds].sort()).toEqual(asteroids.map((a) => a.id).sort())
        },
      ),
      { numRuns: 100 },
    )
  })
})
