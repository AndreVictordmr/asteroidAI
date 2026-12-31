import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { length } from '../../src/script/core/vec2.js'
import { fireShip, stepProjectile } from '../../src/script/core/physics.js'
import { arenaArb, dtArb, fireCfgArb, firingShipArb, projectileArb } from '../helpers/arbitraries.js'

const NUM_RUNS = 200
const TWO_PI = Math.PI * 2

// O fast-check imprime a semente (seed) e o contraexemplo reduzido quando uma
// propriedade falha; use { seed, path } em fc.assert para repetir a falha.

// Diferenca circular entre dois angulos, em [0, pi].
function angleDiff(a, b) {
  const d = Math.abs((((a - b) % TWO_PI) + TWO_PI) % TWO_PI)
  return Math.min(d, TWO_PI - d)
}

describe('propriedades de disparo e projeteis', () => {
  // Garante: a nave so cria projeteis quando ha comando de disparo E a recarga
  // terminou (fireCooldown <= 0). Ao disparar, nascem projectileCount projeteis
  // apontando para o angulo da nave (dentro do leque); com recarga, nenhum.
  it('Property 5: disparo e recarga', () => {
    // Feature: asteroidV0.1, Property 5: Para qualquer nave com angulo qualquer, um comando de disparo cria projeteis na direcao apontada se e somente se fireCooldown <= 0. Se fireCooldown > 0, nenhum projetil e criado. Valida: Requisitos 2.1 e 2.2
    const cooldownArb = fc.oneof(
      fc.constant(0),
      fc.double({ min: -1, max: 0, noNaN: true }),
      fc.double({ min: 1e-6, max: 3, noNaN: true }),
    )
    const caseArb = arenaArb.chain((arena) =>
      fc.record({
        ship: firingShipArb(arena, cooldownArb),
        cfg: fireCfgArb,
        fire: fc.boolean(),
        dt: dtArb,
      }),
    )
    fc.assert(
      fc.property(caseArb, ({ ship, cfg, fire, dt }) => {
        const input = { turn: 0, thrust: false, fire }
        const out = fireShip(ship, input, cfg, dt)
        const shouldFire = fire && ship.fireCooldown <= 0

        if (!shouldFire) {
          expect(out.projectiles).toEqual([])
          // A recarga so diminui e nunca fica negativa.
          expect(out.ship.fireCooldown).toBeGreaterThanOrEqual(0)
          expect(out.ship.fireCooldown).toBeLessThanOrEqual(Math.max(0, ship.fireCooldown))
          return
        }

        const { projectileCount, projectileSpeed, fireInterval } = ship.stats
        expect(out.projectiles).toHaveLength(projectileCount)
        expect(out.ship.fireCooldown).toBe(fireInterval)
        for (const p of out.projectiles) {
          // Direcao: dentro de metade do leque em torno do angulo da nave.
          const dir = Math.atan2(p.vel.y, p.vel.x)
          expect(angleDiff(dir, ship.angle)).toBeLessThanOrEqual(cfg.ship.multiShotSpread / 2 + 1e-9)
          expect(length(p.vel)).toBeCloseTo(projectileSpeed, 6)
          expect(p.owner).toBe('ship')
          expect(p.traveled).toBe(0)
        }
        // Com um unico projetil, a direcao e exatamente a apontada.
        if (projectileCount === 1) {
          const v = out.projectiles[0].vel
          expect(angleDiff(Math.atan2(v.y, v.x), ship.angle)).toBeLessThan(1e-9)
        }
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Garante: um projetil some no passo em que a distancia percorrida chega ao
  // alcance, e nunca existe com traveled >= range (nem acima do alcance).
  it('Property 7: alcance maximo do projetil', () => {
    // Feature: asteroidV0.1, Property 7: Para qualquer projetil e sequencia de passos sem colisao, o projetil e removido quando a distancia percorrida chega ao alcance maximo e nao existe com distancia percorrida maior que o alcance. Valida: Requisito 2.4
    const caseArb = arenaArb.chain((arena) =>
      fc.record({
        arena: fc.constant(arena),
        p: projectileArb(arena),
        dt: fc.double({ min: 0.01, max: 0.25, noNaN: true }),
      }),
    )
    fc.assert(
      fc.property(caseArb, ({ arena, p, dt }) => {
        const speed = length(p.vel)
        let cur = p
        let steps = 0
        // Termina: speed >= 50, range <= 1500, dt >= 0.01 => no maximo ~3000 passos.
        while (cur !== null && steps < 10000) {
          const prev = cur
          const next = stepProjectile(prev, { arena }, dt)
          const expectedTraveled = prev.traveled + speed * dt
          if (expectedTraveled >= prev.range) {
            expect(next).toBeNull()
          } else {
            expect(next).not.toBeNull()
            expect(next.traveled).toBeCloseTo(expectedTraveled, 6)
            expect(next.traveled).toBeLessThan(next.range)
          }
          cur = next
          steps++
        }
        // O projetil sempre acaba removido.
        expect(cur).toBeNull()
      }),
      { numRuns: NUM_RUNS },
    )
  })
})
