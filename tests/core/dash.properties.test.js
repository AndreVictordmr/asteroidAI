import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { stepShip } from '../../src/script/core/physics.js'
import { dashShipArb, dtArb, hugeArena } from '../helpers/arbitraries.js'

const NUM_RUNS = 200
const cfg = { arena: hugeArena }
const idle = { turn: 0, thrust: false, fire: false, dash: false }
const dash = { ...idle, dash: true }

describe('propriedade do Impulso', () => {
  // Garante tres coisas: (a) com recarga zerada, o surto desloca a nave exatamente
  // dashDistance na direcao apontada no inicio (mesmo se ela girar depois) e termina
  // com velocidade <= maxSpeed; (b) com recarga ativa o comando e ignorado;
  // (c) com surto em andamento o comando tambem e ignorado.
  it('Property 33: impulso', () => {
    // Feature: asteroidV0.1, Property 33: Para qualquer nave parada ou em movimento, angulo e dt, um comando de impulso com recarga zerada desloca a nave, ao longo do surto e sem contar o wrap, por dashDistance na direcao apontada no inicio. Com dashCooldown > 0 ou surto em andamento, o comando e ignorado. Ao fim do surto, |v| <= maxSpeed. Valida: Requisitos 17.1, 17.2, 17.3
    fc.assert(
      fc.property(
        dashShipArb,
        dtArb,
        fc.array(fc.constantFrom(-1, 0, 1), { minLength: 0, maxLength: 50 }),
        fc.double({ min: 0.001, max: 5, noNaN: true }),
        fc.boolean(),
        (ship, dt, turns, cooldown, thrust) => {
          const { dashDistance, dashDuration, maxSpeed } = ship.stats
          const tol = 1e-6 * Math.max(1, dashDistance)

          // (a) Surto com recarga zerada. O angulo de partida e o de apos o giro do
          // primeiro passo; aqui o primeiro passo nao gira.
          const dir = { x: Math.cos(ship.angle), y: Math.sin(ship.angle) }
          let s = stepShip(ship, { ...dash, thrust }, cfg, dt)
          let guard = 0
          // Antes do fim do surto, o comando de impulso deve ser ignorado (c).
          while (s.dashTimer > 0 && guard < 100000) {
            const turn = turns[guard % Math.max(1, turns.length)] ?? 0
            const withDash = stepShip(s, { ...idle, turn, dash: true }, cfg, dt)
            const withoutDash = stepShip(s, { ...idle, turn, dash: false }, cfg, dt)
            expect(withDash).toEqual(withoutDash)
            s = withoutDash
            guard++
          }
          expect(guard).toBeLessThan(100000)
          const dx = s.pos.x - ship.pos.x
          const dy = s.pos.y - ship.pos.y
          expect(Math.abs(dx - dir.x * dashDistance)).toBeLessThanOrEqual(tol)
          expect(Math.abs(dy - dir.y * dashDistance)).toBeLessThanOrEqual(tol)
          expect(Math.hypot(s.vel.x, s.vel.y)).toBeLessThanOrEqual(maxSpeed * (1 + 1e-9))
          expect(dashDuration).toBeGreaterThan(0)

          // (b) Com recarga ativa e sem surto, o comando e ignorado.
          const cooling = { ...ship, dashTimer: 0, dashCooldown: cooldown }
          const a = stepShip(cooling, { ...idle, thrust, dash: true }, cfg, dt)
          const b = stepShip(cooling, { ...idle, thrust, dash: false }, cfg, dt)
          expect(a).toEqual(b)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })
})
