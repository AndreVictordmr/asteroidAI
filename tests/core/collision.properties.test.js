import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'
import { seedArb } from '../helpers/arbitraries.js'
import { farAsteroidArb, combatState, combatShip, projectileOnArb, hazardOnShipArb } from '../helpers/combatArbs.js'

const resolve = (s, seed) => resolveCollisions(s, detectCollisions(s), createRng(seed))

describe('Propriedades: colisoes e dano', () => {
  it('Property 6: colisao de projetil da nave com alvo', () => {
    // Feature: asteroidV0.1, Property 6: Para qualquer projetil da nave que colide com um asteroide
    // (inimigo entra na tarefa 6), o hp do alvo diminui pelo dano e o projetil e removido,
    // exceto quando restar atravessamento.
    // Valida: Requisito 2.3
    // Garante: o dano e aplicado uma vez e o projetil some, salvo atravessar (ou rebater, que tem prioridade menor).
    fc.assert(
      fc.property(
        seedArb,
        farAsteroidArb(1).chain((a) =>
          fc.tuple(
            fc.constant(a),
            projectileOnArb(a, {
              damage: fc.double({ min: 0.25, max: 6, noNaN: true }),
              piercing: fc.integer({ min: 0, max: 3 }),
              bounces: fc.integer({ min: 0, max: 3 }),
            }),
          ),
        ),
        (seed, [asteroid, proj]) => {
          const s = combatState({ asteroids: [asteroid], projectiles: [proj] })
          const { state } = resolve(s, seed)

          // Dano ao alvo: sobrevive com hp - dano, ou deixa de existir com o mesmo id.
          const target = state.asteroids.find((x) => x.id === asteroid.id)
          if (asteroid.hp - proj.damage > 0) {
            expect(target).toBeDefined()
            expect(target.hp).toBeCloseTo(asteroid.hp - proj.damage, 9)
          } else {
            expect(target).toBeUndefined()
          }

          // Destino do projetil: atravessa > rebate > removido.
          if (proj.piercingLeft > 0) {
            expect(state.projectiles).toHaveLength(1)
            expect(state.projectiles[0].piercingLeft).toBe(proj.piercingLeft - 1)
            expect(state.projectiles[0].hitIds).toContain(asteroid.id)
          } else if (proj.bouncesLeft > 0) {
            expect(state.projectiles).toHaveLength(1)
            expect(state.projectiles[0].bouncesLeft).toBe(proj.bouncesLeft - 1)
          } else {
            expect(state.projectiles).toHaveLength(0)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('Property 11: dano e invulnerabilidade', () => {
    // Feature: asteroidV0.1, Property 11: Para qualquer nave e colisao com perigo, se nao estiver
    // invulneravel (nem com escudo), os Pontos_de_Vida diminuem pelo dano e invulnerableFor passa a 1,5 s.
    // Se estiver invulneravel, os Pontos_de_Vida nao mudam.
    // Valida: Requisitos 4.2, 4.3
    // Garante: um golpe tira vida uma vez e abre uma janela de 1,5 s sem novo dano. O escudo (tarefa 7.4) ainda nao existe.
    fc.assert(
      fc.property(
        seedArb,
        hazardOnShipArb,
        fc.integer({ min: 1, max: 10 }),
        fc.boolean(),
        fc.double({ min: 0.01, max: 1.5, noNaN: true }),
        (seed, hazard, hp, invulnerable, remaining) => {
          const ship = combatShip({ hp, maxHp: 10, invulnerableFor: invulnerable ? remaining : 0 })
          const s = combatState({ ship, ...hazard })
          const { state, events } = resolve(s, seed)

          if (invulnerable) {
            expect(state.ship.hp).toBe(hp)
            expect(state.ship.invulnerableFor).toBe(remaining)
            expect(events.some((e) => e.type === 'shipDamaged')).toBe(false)
          } else {
            const damage = hazard.projectiles.length
              ? GameConfig.collision.enemyProjectileDamage
              : GameConfig.collision.asteroidDamage
            expect(state.ship.hp).toBe(Math.max(0, hp - damage))
            expect(state.ship.invulnerableFor).toBe(1.5)
            expect(events.filter((e) => e.type === 'shipDamaged')).toHaveLength(1)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('Property 12: fim de partida por vida zero', () => {
    // Feature: asteroidV0.1, Property 12: Para qualquer estado de partida, se os Pontos_de_Vida da nave
    // chegam a zero, a fase da partida passa a `ended`.
    // Valida: Requisito 4.4
    // Garante: a partida acaba exatamente quando a vida zera, com o evento runEnded, e continua se sobrar vida.
    fc.assert(
      fc.property(
        seedArb,
        hazardOnShipArb,
        fc.integer({ min: 1, max: 6 }),
        (seed, hazard, hp) => {
          const s = combatState({ ship: combatShip({ hp, maxHp: 6 }), ...hazard })
          const { state, events } = resolve(s, seed)
          const ended = events.some((e) => e.type === 'runEnded')
          if (state.ship.hp === 0) {
            expect(state.phase).toBe('ended')
            expect(ended).toBe(true)
          } else {
            expect(state.phase).toBe('playing')
            expect(ended).toBe(false)
          }
          // Com dano 1 e hp 1, a vida tem de zerar (garante que o ramo 'ended' e exercitado).
          if (hp === 1) expect(state.ship.hp).toBe(0)
        },
      ),
      { numRuns: 200 },
    )
  })
})
