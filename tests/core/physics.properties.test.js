import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { wrap, length } from '../../src/script/core/vec2.js'
import { stepShip } from '../../src/script/core/physics.js'
import { arenaArb, shipArb, dtArb } from '../helpers/arbitraries.js'

const NUM_RUNS = 200
const TWO_PI = Math.PI * 2
const idle = { turn: 0, thrust: false, fire: false }

// Arena + nave gerada dentro dela. O fast-check imprime a semente (seed) e o
// contraexemplo reduzido quando uma propriedade falha; use { seed, path } para repetir.
const arenaShipArb = arenaArb.chain((arena) => shipArb(arena).map((ship) => ({ arena, ship })))

describe('propriedades da fisica da nave', () => {
  // Garante: o giro soma exatamente turn * angularSpeed * dt ao angulo, na direcao
  // pedida, e o resultado fica em [0, 2pi).
  it('Property 1: rotacao da nave', () => {
    // Feature: asteroidV0.1, Property 1: Para qualquer nave, direcao de giro em {-1, +1} e dt positivo, o angulo apos stepShip e o anterior mais turn * angularSpeed * dt (modulo 2pi). Valida: Requisito 1.1
    fc.assert(
      fc.property(arenaShipArb, fc.constantFrom(-1, 1), fc.boolean(), dtArb, ({ arena, ship }, turn, thrust, dt) => {
        const out = stepShip(ship, { turn, thrust, fire: false }, { arena }, dt)
        const expected = (((ship.angle + turn * ship.stats.angularSpeed * dt) % TWO_PI) + TWO_PI) % TWO_PI
        // Diferenca circular entre o angulo obtido e o esperado.
        const diff = Math.abs(out.angle - expected)
        const circular = Math.min(diff, TWO_PI - diff)
        expect(circular).toBeLessThan(1e-9)
        expect(out.angle).toBeGreaterThanOrEqual(0)
        expect(out.angle).toBeLessThan(TWO_PI)
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Garante: com propulsao, a velocidade jamais passa de maxSpeed (ao longo de varios
  // passos) e, longe do limite, a componente na direcao apontada cresce.
  it('Property 2: propulsao e limite de velocidade', () => {
    // Feature: asteroidV0.1, Property 2: Com propulsao ativa, o modulo da velocidade nunca excede maxSpeed e, abaixo do limite, a componente da velocidade na direcao apontada aumenta. Valida: Requisitos 1.2 e 1.4
    fc.assert(
      fc.property(
        arenaShipArb,
        fc.array(fc.tuple(fc.constantFrom(-1, 0, 1), dtArb), { minLength: 1, maxLength: 30 }),
        ({ arena, ship }, steps) => {
          let cur = ship
          for (const [turn, dt] of steps) {
            const next = stepShip(cur, { turn, thrust: true, fire: false }, { arena }, dt)
            const max = cur.stats.maxSpeed
            expect(length(next.vel)).toBeLessThanOrEqual(max * (1 + 1e-12))

            // Componente na direcao apontada (angulo ja atualizado pelo passo).
            const dir = { x: Math.cos(next.angle), y: Math.sin(next.angle) }
            const along = (v) => v.x * dir.x + v.y * dir.y
            // Se a soma nao precisou ser cortada pelo limite, a componente cresce accel * dt.
            const unclamped = {
              x: cur.vel.x + dir.x * cur.stats.accel * dt,
              y: cur.vel.y + dir.y * cur.stats.accel * dt,
            }
            if (length(unclamped) <= max) {
              expect(along(next.vel)).toBeGreaterThan(along(cur.vel) - 1e-9)
              expect(along(next.vel) - along(cur.vel)).toBeCloseTo(cur.stats.accel * dt, 6)
            }
            cur = next
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Garante: sem propulsao o atrito so freia: o modulo nao cresce e o vetor continua
  // apontando para o mesmo lado.
  it('Property 3: atrito sem propulsao', () => {
    // Feature: asteroidV0.1, Property 3: Sem propulsao, o modulo da velocidade nao aumenta e a direcao do vetor velocidade e mantida. Valida: Requisito 1.3
    fc.assert(
      fc.property(arenaShipArb, fc.constantFrom(-1, 0, 1), dtArb, ({ arena, ship }, turn, dt) => {
        const out = stepShip(ship, { ...idle, turn }, { arena }, dt)
        const before = length(ship.vel)
        const after = length(out.vel)
        expect(after).toBeLessThanOrEqual(before * (1 + 1e-12))
        if (before > 1e-6 && after > 1e-6) {
          // Mesma direcao: produto vetorial ~ 0 e produto escalar positivo (sem inverter).
          const cross = ship.vel.x * out.vel.y - ship.vel.y * out.vel.x
          const dot = ship.vel.x * out.vel.x + ship.vel.y * out.vel.y
          expect(Math.abs(cross)).toBeLessThan(1e-9 * before * after + 1e-9)
          expect(dot).toBeGreaterThan(0)
        }
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Garante: wrap sempre devolve um ponto em [0, largura) x [0, altura), equivalente
  // ao original a menos de voltas inteiras da arena, e nao mexe na velocidade da entidade.
  it('Property 4: wrap da arena', () => {
    // Feature: asteroidV0.1, Property 4: Para qualquer posicao de qualquer entidade e qualquer arena, wrap devolve posicao dentro da arena e a velocidade permanece igual. Valida: Requisitos 1.5, 2.5 e 3.5
    const entityArb = fc.record({
      pos: fc.record({
        x: fc.double({ min: -1e5, max: 1e5, noNaN: true }),
        y: fc.double({ min: -1e5, max: 1e5, noNaN: true }),
      }),
      vel: fc.record({
        x: fc.double({ min: -1000, max: 1000, noNaN: true }),
        y: fc.double({ min: -1000, max: 1000, noNaN: true }),
      }),
    })
    fc.assert(
      fc.property(arenaArb, entityArb, (arena, entity) => {
        const velBefore = { ...entity.vel }
        const posBefore = { ...entity.pos }
        const p = wrap(entity.pos, arena)
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.x).toBeLessThan(arena.width)
        expect(p.y).toBeGreaterThanOrEqual(0)
        expect(p.y).toBeLessThan(arena.height)
        // Equivalente ao original por um numero inteiro de voltas.
        const kx = (posBefore.x - p.x) / arena.width
        const ky = (posBefore.y - p.y) / arena.height
        expect(Math.abs(kx - Math.round(kx))).toBeLessThan(1e-6)
        expect(Math.abs(ky - Math.round(ky))).toBeLessThan(1e-6)
        // Velocidade e entrada intactas.
        expect(entity.vel).toEqual(velBefore)
        expect(entity.pos).toEqual(posBefore)
        // Ponto ja dentro da arena nao muda.
        // (tolerancia: o modulo em ponto flutuante pode mudar a ultima casa decimal)
        const again = wrap(p, arena)
        expect(Math.abs(again.x - p.x)).toBeLessThan(1e-9)
        expect(Math.abs(again.y - p.y)).toBeLessThan(1e-9)
      }),
      { numRuns: NUM_RUNS },
    )
  })
})
