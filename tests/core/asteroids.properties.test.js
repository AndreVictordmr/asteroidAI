import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { makeAsteroid, splitAsteroid } from '../../src/script/core/asteroids.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { pointsFor } from '../../src/script/core/scoring.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'
import { seedArb } from '../helpers/arbitraries.js'
import { sizeArb, farAsteroidArb, combatState } from '../helpers/combatArbs.js'

const NEXT = { large: 'medium', medium: 'small' }
const TAU = Math.PI * 2

describe('Propriedades: asteroides e pontuacao', () => {
  it('Property 8: divisao de asteroides', () => {
    // Feature: asteroidV0.1, Property 8: Para qualquer asteroide destruido, grande ou medio gera
    // exatamente dois fragmentos do tamanho imediatamente menor com direcoes distintas; pequeno gera vazio.
    // Valida: Requisitos 3.2, 3.3
    // Garante: a divisao segue a regra do jogo classico para qualquer posicao, velocidade e semente.
    fc.assert(
      fc.property(
        seedArb,
        sizeArb,
        fc.double({ min: -200, max: 200, noNaN: true }),
        fc.double({ min: -200, max: 200, noNaN: true }),
        (seed, size, vx, vy) => {
          const parent = makeAsteroid(7, size, { x: 100, y: 200 }, { x: vx, y: vy })
          const frags = splitAsteroid(parent, createRng(seed))
          if (size === 'small') {
            expect(frags).toEqual([])
            return
          }
          expect(frags).toHaveLength(2)
          for (const f of frags) {
            expect(f.size).toBe(NEXT[size])
            expect(f.hp).toBe(GameConfig.asteroids[NEXT[size]].hp)
            expect(f.radius).toBe(GameConfig.asteroids[NEXT[size]].radius)
          }
          const [a, b] = frags
          // Direcoes distintas: os angulos diferem (modulo 2*pi) e as velocidades tambem.
          const angA = Math.atan2(a.vel.y, a.vel.x)
          const angB = Math.atan2(b.vel.y, b.vel.x)
          const diff = Math.abs(((angA - angB) % TAU + TAU) % TAU)
          expect(Math.min(diff, TAU - diff)).toBeGreaterThan(1e-9)
          expect(a.vel).not.toEqual(b.vel)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('Property 9: pontuacao por destruicao (asteroides)', () => {
    // Feature: asteroidV0.1, Property 9: Para qualquer pontuacao inicial e alvo destruido, a pontuacao
    // final e a inicial mais o valor configurado para o tamanho ou tipo.
    // Valida: Requisitos 3.4, 7.3 (so asteroides; o caso de inimigo entra na tarefa 6)
    // Garante: matar um asteroide soma exatamente os pontos do tamanho, e so ao destrui-lo.
    // TODO tarefa 6: repetir com inimigos (hunter, shooter) quando existirem em resolveCollisions.
    fc.assert(
      fc.property(
        seedArb,
        fc.integer({ min: 0, max: 1_000_000 }),
        farAsteroidArb(1),
        fc.double({ min: 0.5, max: 10, noNaN: true }),
        fc.boolean(),
        (seed, score, asteroid, damage, lethal) => {
          // Letal: dano >= hp. Nao letal: dano menor que o hp (asteroide sobrevive).
          const dmg = lethal ? Math.max(damage, asteroid.hp) : asteroid.hp / 2
          const proj = { pos: { ...asteroid.pos }, vel: { x: 100, y: 0 }, damage: dmg, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
          const s = combatState({ score, asteroids: [asteroid], projectiles: [proj] })
          const out = resolveCollisions(s, detectCollisions(s), createRng(seed)).state
          const expected = lethal ? score + pointsFor(asteroid.size, GameConfig.score) : score
          expect(out.score).toBe(expected)
          if (lethal) expect(out.score - score).toBe(GameConfig.score[asteroid.size])
        },
      ),
      { numRuns: 200 },
    )
  })
})

