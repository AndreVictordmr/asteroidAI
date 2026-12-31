import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { fireShip } from '../../src/script/core/physics.js'

const cfg = GameConfig
const FIRE = { turn: 0, thrust: false, fire: true, dash: false }

describe('Propriedade de calor acumulativo', () => {
  // Garante: com o gatilho apertado o calor só sobe ou se mantém. Ele só cai quando a arma estava travada
  // e o bloqueio acabou (aí volta a zero, 2.7). Vale para qualquer calor por tiro, limite, intervalo entre
  // tiros e passo de tempo, inclusive quadros longos.
  it('com fire apertado o calor nunca diminui entre disparos', () => {
    // Feature: asteroidV0.1, Property 55: com fire apertado o calor nunca diminui, exceto ao fim do superaquecimento (valida 2.6, 2.7)
    fc.assert(
      fc.property(
        fc.record({
          heatPerShot: fc.double({ min: 0.1, max: 3, noNaN: true }),
          heatCapacity: fc.double({ min: 1, max: 40, noNaN: true }),
          heatDecay: fc.double({ min: 0, max: 20, noNaN: true }),
          overheatTime: fc.double({ min: 0.05, max: 3, noNaN: true }),
          fireInterval: fc.double({ min: 0, max: 0.5, noNaN: true }),
        }),
        fc.array(fc.double({ min: 0.001, max: 0.2, noNaN: true }), { minLength: 1, maxLength: 200 }),
        (heatStats, dts) => {
          let ship = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, angle: 0, stats: { ...cfg.ship.stats, ...heatStats }, fireCooldown: 0 }
          for (const dt of dts) {
            const wasBlocked = (ship.overheatTimer ?? 0) > 0
            const before = ship.heat ?? 0
            ship = fireShip(ship, FIRE, cfg, dt).ship
            expect(ship.heat).toBeGreaterThanOrEqual(0)
            if (!wasBlocked) expect(ship.heat).toBeGreaterThanOrEqual(before)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
