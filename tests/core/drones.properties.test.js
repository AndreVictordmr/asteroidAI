import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { syncDrones, stepDrones } from '../../src/script/core/drones.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { createRng } from '../../src/script/core/rng.js'
import { wrap } from '../../src/script/core/vec2.js'
import { seedArb } from '../helpers/arbitraries.js'
import { combatShip, combatState } from '../helpers/combatArbs.js'

const cfg = GameConfig
const idle = { turn: 0, thrust: false, fire: false }

const posArb = fc.record({
  x: fc.double({ min: 0, max: cfg.arena.width - 1, noNaN: true }),
  y: fc.double({ min: 0, max: cfg.arena.height - 1, noNaN: true }),
})
const droneArb = fc.record({ pos: posArb, fireCooldown: fc.double({ min: 0, max: 2, noNaN: true }) })

describe('Propriedades: drones', () => {
  it('Property 40: drones', () => {
    // Feature: asteroidV0.1, Property 40: Para qualquer nave com droneCount = n, a simulacao mantem
    // exatamente n drones. Cada drone so dispara se a recarga terminou e ha alvo no alcance.
    // Valida: Requisito 22.5
    // Garante: o numero de drones acompanha a estatistica da nave e um drone nunca atira em recarga
    // nem sem alvo ao alcance. Falhas mostram a semente do rng e o cenario (fast-check imprime `seed`).
    fc.assert(
      fc.property(
        seedArb,
        fc.integer({ min: 0, max: 4 }),
        fc.array(droneArb, { maxLength: 6 }),
        posArb,
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.double({ min: 20, max: 200, noNaN: true }),
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.double({ min: 400, max: 470, noNaN: true }),
        (seed, n, initial, shipPos, angle, nearDist, nearAng, farDist) => {
          // 1) Quantidade: depois de varios passos, exatamente n drones (qualquer lista inicial).
          let state = combatState({
            ship: combatShip({ pos: shipPos, angle, stats: { ...cfg.ship.stats, droneCount: n } }),
            drones: initial,
          })
          const rng = createRng(seed)
          for (let i = 0; i < 4; i++) {
            state = stepCombat(state, idle, 1 / 120, rng, cfg).state
            expect(state.drones).toHaveLength(n)
          }
          expect(syncDrones(initial, n, { pos: shipPos })).toHaveLength(n)

          const ship = { pos: shipPos, angle }
          const dt = 1 / 120
          const ready = syncDrones([], n, ship) // recarga zero
          const nearTarget = { pos: wrap({ x: shipPos.x + Math.cos(nearAng) * nearDist, y: shipPos.y + Math.sin(nearAng) * nearDist }, cfg.arena) }
          // Alvo alem do alcance mesmo contando a orbita do drone (320 + 36 < 400), no eixo x (wrap mais curto <= 480).
          const farTarget = { pos: wrap({ x: shipPos.x + farDist, y: shipPos.y }, cfg.arena) }

          // 2) Pronto e com alvo ao alcance: cada drone dispara uma vez, com owner 'drone'.
          const hit = stepDrones(ready, ship, [nearTarget], cfg, dt)
          expect(hit.shots).toHaveLength(n)
          expect(hit.shots.every((s) => s.owner === 'drone')).toBe(true)
          expect(hit.drones.every((d) => d.fireCooldown === cfg.drones.fireInterval)).toBe(true)

          // 3) Sem alvo, ou so com alvo fora do alcance: ninguem dispara.
          expect(stepDrones(ready, ship, [], cfg, dt).shots).toEqual([])
          expect(stepDrones(ready, ship, [farTarget], cfg, dt).shots).toEqual([])

          // 4) Em recarga: nao dispara mesmo com alvo ao alcance, e a recarga diminui sem ficar negativa.
          const cooling = ready.map((d) => ({ ...d, fireCooldown: 0.5 }))
          const wait = stepDrones(cooling, ship, [nearTarget], cfg, dt)
          expect(wait.shots).toEqual([])
          for (const d of wait.drones) {
            expect(d.fireCooldown).toBeGreaterThanOrEqual(0)
            expect(d.fireCooldown).toBeLessThan(0.5)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
