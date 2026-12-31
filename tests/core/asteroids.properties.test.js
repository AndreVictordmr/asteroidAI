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
const COUNT = { large: 2, medium: 3 }
const TAU = Math.PI * 2

describe('Propriedades: asteroides e pontuacao', () => {
  it('Property 8: divisao de asteroides', () => {
    // Feature: asteroidV0.1, Property 8: Para qualquer asteroide destruido, grande gera exatamente dois
    // fragmentos medios, medio gera exatamente tres pequenos e pequeno gera vazio. As direcoes dos
    // fragmentos sao distintas entre si e a velocidade de cada um fica entre speedMin + splitImpulse
    // e speedMax + splitImpulse do tamanho do fragmento.
    // Valida: Requisitos 3.2, 3.3, 3.6
    // Garante: a divisao usa as quantidades da config, espalha os fragmentos em leque e os impulsiona.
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
          const child = GameConfig.asteroids[NEXT[size]]
          expect(frags).toHaveLength(COUNT[size])
          const angles = []
          for (const f of frags) {
            expect(f.size).toBe(NEXT[size])
            expect(f.hp).toBe(child.hp)
            expect(f.radius).toBe(child.radius)
            const speed = Math.hypot(f.vel.x, f.vel.y)
            const impulse = GameConfig.asteroids.splitImpulse
            expect(speed).toBeGreaterThanOrEqual(child.speedMin + impulse - 1e-6)
            expect(speed).toBeLessThanOrEqual(child.speedMax + impulse + 1e-6)
            angles.push(Math.atan2(f.vel.y, f.vel.x))
          }
          // Direcoes distintas: todo par de angulos difere (modulo 2*pi).
          for (let i = 0; i < angles.length; i++) {
            for (let j = i + 1; j < angles.length; j++) {
              const diff = Math.abs(((angles[i] - angles[j]) % TAU + TAU) % TAU)
              expect(Math.min(diff, TAU - diff)).toBeGreaterThan(1e-9)
              expect(frags[i].vel).not.toEqual(frags[j].vel)
            }
          }
        },
      ),
      { numRuns: 200 },
    )
  })
  it('Property 9: pontuacao por destruicao (asteroides)', () => {
    // Feature: asteroidV0.1, Property 9: Para qualquer pontuacao inicial e alvo destruido, a pontuacao
    // final e a inicial mais o valor configurado para o tamanho ou tipo.
    // Valida: Requisitos 3.4, 7.3 (asteroides no primeiro bloco, inimigos no segundo)
    // Garante: matar um alvo soma exatamente os pontos do tamanho ou tipo, e so ao destrui-lo.
    // Segundo bloco: inimigo (hunter ou shooter) atingido por projetil da nave, longe da nave.
    fc.assert(
      fc.property(
        seedArb,
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.constantFrom('hunter', 'shooter'),
        fc.double({ min: 100, max: 300, noNaN: true }),
        fc.double({ min: 100, max: 300, noNaN: true }),
        fc.double({ min: 0.5, max: 10, noNaN: true }),
        fc.boolean(),
        (seed, score, kind, x, y, damage, lethal) => {
          const hp = GameConfig.enemies[kind].hp
          const enemy = { id: 1, kind, pos: { x, y }, vel: { x: 0, y: 0 }, hp, fireCooldown: 0 }
          const dmg = lethal ? Math.max(damage, hp) : hp / 2
          const proj = { pos: { x, y }, vel: { x: 100, y: 0 }, damage: dmg, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }
          const s = combatState({ score, enemies: [enemy], projectiles: [proj] })
          const out = resolveCollisions(s, detectCollisions(s), createRng(seed)).state
          expect(out.score).toBe(lethal ? score + pointsFor(kind, GameConfig.score) : score)
          if (lethal) expect(out.score - score).toBe(GameConfig.score[kind])
        },
      ),
      { numRuns: 200 },
    )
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

