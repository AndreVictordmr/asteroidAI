import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { createRng } from '../../src/script/core/rng.js'
import { seedArb } from '../helpers/arbitraries.js'
import { combatShip, combatState, SHIP_POS } from '../helpers/combatArbs.js'

const cfg = GameConfig
const idle = { turn: 0, thrust: false, fire: false }

describe('Propriedades: escudo de impacto', () => {
  it('Property 41: escudo de impacto', () => {
    // Feature: asteroidV0.1, Property 41: Para qualquer nave com shieldRechargeTime > 0 e impacto de perigo:
    // se shieldCooldown == 0, os Pontos_de_Vida nao mudam e shieldCooldown passa a shieldRechargeTime. Se
    // shieldCooldown > 0, o dano e aplicado normalmente. Com shieldReflect, o projetil inimigo atingido e
    // substituido por um projetil da nave com direcao invertida. Com shieldBlastDamage > 0, todo alvo dentro
    // do raio perde esse dano. A recarga nunca fica negativa.
    // Valida: Requisitos 22.6, 22.7, 22.8, 22.9, 22.10
    // Garante: o escudo absorve exatamente um impacto por recarga (e da a invulnerabilidade normal, para o
    // mesmo contato nao furar o escudo no passo seguinte), e os adjetivos so agem quando ele absorve.
    // Falhas mostram a semente do rng no contraexemplo (fast-check imprime tambem o `seed` da execucao).
    fc.assert(
      fc.property(
        seedArb,
        fc.constantFrom('asteroid', 'enemyProjectile'),
        fc.double({ min: 0.5, max: 10, noNaN: true }), // shieldRechargeTime (> 0)
        fc.boolean(), // escudo pronto?
        fc.double({ min: 0.01, max: 10, noNaN: true }), // recarga restante quando nao pronto
        fc.boolean(), // shieldReflect
        fc.integer({ min: 0, max: 4 }), // shieldBlastDamage
        fc.double({ min: 100, max: 150, noNaN: true }), // shieldBlastRadius
        fc.integer({ min: 1, max: 2 }), // dano do projetil inimigo
        fc.double({ min: -300, max: 300, noNaN: true }),
        fc.double({ min: -300, max: 300, noNaN: true }),
        (seed, hazard, recharge, ready, remaining, reflect, blast, radius, shotDamage, svx, svy) => {
          const stats = {
            ...cfg.ship.stats,
            shieldRechargeTime: recharge,
            shieldReflect: reflect ? 1 : 0,
            shieldBlastDamage: blast,
            shieldBlastRadius: radius,
          }
          const shieldCooldown = ready ? 0 : remaining
          const ship = combatShip({ stats, shieldCooldown, hp: 5, maxHp: 5 })
          const inside = makeAsteroid(2, 'medium', { x: SHIP_POS.x + 60, y: SHIP_POS.y }, { x: 0, y: 0 })
          const outside = makeAsteroid(3, 'medium', { x: SHIP_POS.x + 400, y: SHIP_POS.y }, { x: 0, y: 0 })
          const shot = {
            pos: { ...SHIP_POS },
            vel: { x: svx, y: svy },
            damage: shotDamage,
            traveled: 5,
            range: 500,
            piercingLeft: 0,
            bouncesLeft: 0,
            owner: 'enemy',
          }
          const isShot = hazard === 'enemyProjectile'
          const damage = isShot ? shotDamage : cfg.collision.asteroidDamage
          const state = combatState({
            ship,
            asteroids: [...(isShot ? [] : [makeAsteroid(1, 'small', { ...SHIP_POS }, { x: 0, y: 0 })]), inside, outside],
            projectiles: isShot ? [shot] : [],
          })

          const { state: out, events } = resolveCollisions(state, detectCollisions(state, cfg), createRng(seed), cfg)
          const types = events.map((e) => e.type)
          const insideAfter = out.asteroids.find((a) => a.id === 2)
          const outsideAfter = out.asteroids.find((a) => a.id === 3)
          expect(outsideAfter?.hp).toBe(outside.hp)

          if (ready) {
            // Absorve: vida igual, recarga cheia, invulnerabilidade normal e evento.
            expect(out.ship.hp).toBe(5)
            expect(out.ship.shieldCooldown).toBe(recharge)
            expect(out.ship.invulnerableFor).toBe(cfg.ship.invulnerableDuration)
            expect(types).toContain('shieldAbsorbed')
            expect(types).not.toContain('shipDamaged')
            // Refletor: o projetil inimigo vira projetil da nave com a direcao invertida.
            if (isShot) {
              if (reflect) {
                expect(out.projectiles).toHaveLength(1)
                expect(out.projectiles[0].owner).toBe('ship')
                expect(out.projectiles[0].vel.x).toBeCloseTo(-svx, 9)
                expect(out.projectiles[0].vel.y).toBeCloseTo(-svy, 9)
              } else {
                expect(out.projectiles).toEqual([])
              }
            }
            // Dano em area: o alvo dentro do raio perde `blast`; sem o adjetivo, fica intacto.
            if (blast > 0) {
              if (insideAfter) expect(insideAfter.hp).toBe(inside.hp - blast)
              else expect(inside.hp - blast).toBeLessThanOrEqual(0)
            } else {
              expect(insideAfter?.hp).toBe(inside.hp)
            }
          } else {
            // Em recarga: dano normal, recarga intocada, nenhum adjetivo age.
            expect(out.ship.hp).toBe(5 - damage)
            expect(out.ship.shieldCooldown).toBe(remaining)
            expect(out.ship.invulnerableFor).toBe(cfg.ship.invulnerableDuration)
            expect(types).toContain('shipDamaged')
            expect(types).not.toContain('shieldAbsorbed')
            expect(insideAfter?.hp).toBe(inside.hp)
            if (isShot) expect(out.projectiles).toEqual([])
          }

          // A recarga nunca fica negativa nem passa do maior entre shieldRechargeTime e a recarga inicial, mesmo avancando o tempo.
          let s = out
          const rng = createRng(seed)
          for (let i = 0; i < 5; i++) {
            s = stepCombat(s, idle, 1.5, rng, cfg).state
            expect(s.ship.shieldCooldown ?? 0).toBeGreaterThanOrEqual(0)
            expect(s.ship.shieldCooldown ?? 0).toBeLessThanOrEqual(Math.max(recharge, shieldCooldown))
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
