import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { fireShip } from '../../src/script/core/physics.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { addOrEvolve } from '../../src/script/core/build.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { createRng } from '../../src/script/core/rng.js'
import { seedArb } from '../helpers/arbitraries.js'
import { combatShip, combatState } from '../helpers/combatArbs.js'

const cfg = GameConfig
const catalog = cfg.upgrades.catalog

describe('Propriedades: superaquecimento e esfera', () => {
  it('Property 42: superaquecimento', () => {
    // Feature: asteroidV0.1, Property 42: Para qualquer nave e sequencia de comandos de disparo, nenhum
    // projetil e criado enquanto overheatTimer > 0; o calor nunca e negativo; ao atingir heatCapacity o timer
    // passa a overheatTime; ao fim do bloqueio o calor e zero; sem disparar, o calor nao aumenta.
    // Valida: Requisitos 2.6, 2.7
    // Garante: a arma esquenta a cada tiro, trava ao chegar no limite, destrava com calor zero e esfria
    // quando fica parada. Nao usa sorteio; fast-check imprime o `seed` da execucao em caso de falha.
    const statsArb = fc.record({
      heatCapacity: fc.double({ min: 0.5, max: 20, noNaN: true }),
      heatPerShot: fc.double({ min: 0.1, max: 5, noNaN: true }),
      heatDecay: fc.double({ min: 0, max: 10, noNaN: true }),
      overheatTime: fc.oneof(fc.constant(0), fc.double({ min: 0.05, max: 3, noNaN: true })),
      fireInterval: fc.double({ min: 0, max: 0.3, noNaN: true }),
    })
    const stepArb = fc.record({
      fire: fc.boolean(),
      dt: fc.double({ min: 0.001, max: 0.4, noNaN: true }),
    })
    const close = (a, b) => Math.abs(a - b) < 1e-9

    fc.assert(
      fc.property(statsArb, fc.array(stepArb, { minLength: 1, maxLength: 80 }), (s, steps) => {
        let ship = {
          pos: { x: 100, y: 100 },
          vel: { x: 0, y: 0 },
          angle: 0,
          stats: { ...cfg.ship.stats, ...s },
          fireCooldown: 0,
          heat: 0,
          overheatTimer: 0,
        }
        for (const { fire, dt } of steps) {
          const prev = ship
          const r = fireShip(prev, { turn: 0, thrust: false, fire }, cfg, dt)
          ship = r.ship
          const blocked = prev.overheatTimer > 0
          const fired = r.projectiles.length > 0

          expect(ship.heat).toBeGreaterThanOrEqual(0)
          expect(ship.overheatTimer).toBeGreaterThanOrEqual(0)
          // Dispara se e somente se ha comando, recarga pronta e a arma nao esta travada.
          expect(fired).toBe(fire && prev.fireCooldown <= 0 && !blocked)

          if (blocked) {
            const timer = Math.max(0, prev.overheatTimer - dt)
            expect(close(ship.overheatTimer, timer)).toBe(true)
            expect(ship.heat).toBe(timer <= 0 ? 0 : prev.heat)
          } else if (fired) {
            const heat = prev.heat + s.heatPerShot
            if (heat >= s.heatCapacity) {
              expect(close(ship.overheatTimer, s.overheatTime)).toBe(true)
              if (s.overheatTime <= 0) expect(ship.heat).toBe(0)
              else expect(close(ship.heat, heat)).toBe(true)
            } else {
              expect(ship.overheatTimer).toBe(0)
              expect(close(ship.heat, heat)).toBe(true)
            }
          } else {
            // Sem disparar neste passo: o calor nao aumenta. Com o gatilho solto cai por heatDecay;
            // com o gatilho apertado (esperando a recarga) ele se mantem, para acumular.
            expect(ship.heat).toBeLessThanOrEqual(prev.heat)
            const expected = fire ? prev.heat : Math.max(0, prev.heat - s.heatDecay * dt)
            expect(close(ship.heat, expected)).toBe(true)
            expect(ship.overheatTimer).toBe(0)
          }
        }
      }),
      { numRuns: 200 },
    )
  })

  it('Property 43: explosao da esfera', () => {
    // Feature: asteroidV0.1, Property 43: Para qualquer esfera que acerta um alvo, todo asteroide, inimigo e
    // chefe a ate blastRadius do ponto de impacto perde blastDamage, a nave nao e afetada e o projetil e
    // removido. ("a ate blastRadius" = o circulo do alvo toca o circulo de raio blastRadius no impacto; o
    // alvo atingido perde blastDamage, e nao damage.)
    // Valida: Requisitos 22.3
    // Garante: a explosao fere so quem esta no raio, com o dano de area e nao o dano direto, e nunca a nave.
    // A resolucao usa rng com semente; falhas mostram a semente (e o `seed` do fast-check).
    const IMPACT = { x: 200, y: 200 }
    const FAR_SHIP = { x: 850, y: 650 }
    const HP = 1000
    const otherArb = fc.record({
      type: fc.constantFrom('asteroid', 'enemy'),
      kind: fc.constantFrom('hunter', 'shooter'),
      size: fc.constantFrom('large', 'medium', 'small'),
      ang: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
      dist: fc.double({ min: 0, max: 1, noNaN: true }), // fracao de (blastRadius + raio) * 1.6
    })
    const targetTypeArb = fc.constantFrom('asteroid', 'enemy', 'boss')

    fc.assert(
      fc.property(
        seedArb,
        targetTypeArb,
        fc.array(otherArb, { maxLength: 5 }),
        fc.boolean(), // chefe extra (so se o alvo atingido nao for o chefe)
        fc.double({ min: 0, max: 1, noNaN: true }), // posicao do chefe extra
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.integer({ min: 1, max: 6 }), // blastDamage
        fc.integer({ min: 1, max: 9 }), // damage direto (deve ser ignorado)
        fc.double({ min: 20, max: 120, noNaN: true }), // blastRadius
        fc.integer({ min: 0, max: 3 }), // piercingLeft
        fc.integer({ min: 0, max: 3 }), // bouncesLeft
        (seed, targetType, others, extraBoss, bossFrac, bossAng, blastDamage, damage, blastRadius, piercingLeft, bouncesLeft) => {
          let id = 1
          const asteroids = []
          const enemies = []
          let boss = null
          const radiusOfEnemy = (k) => cfg.enemies[k].radius
          const bossRadius = cfg.bosses.scouterMaster.radius
          const expected = new Map() // chave 'a<id>', 'e<id>' ou 'boss' -> hp esperado

          const addAsteroid = (pos, size) => {
            const a = { ...makeAsteroid(id++, size, pos, { x: 0, y: 0 }), hp: HP }
            asteroids.push(a)
            return a
          }
          const addEnemy = (pos, kind) => {
            const e = { id: id++, kind, pos, vel: { x: 0, y: 0 }, hp: HP, fireCooldown: 0 }
            enemies.push(e)
            return e
          }
          const setBoss = (pos) => {
            boss = { id: id++, profile: 'scouterMaster', pos, vel: { x: 0, y: 0 }, hp: HP, maxHp: HP, fireCooldown: 0, pattern: 0, patternTimer: 0 }
          }

          // Alvo atingido: o projetil esta no centro dele.
          if (targetType === 'asteroid') addAsteroid({ ...IMPACT }, 'large')
          else if (targetType === 'enemy') addEnemy({ ...IMPACT }, 'hunter')
          else setBoss({ ...IMPACT })
          const hitKey = targetType === 'asteroid' ? `a${asteroids[0].id}` : targetType === 'enemy' ? `e${enemies[0].id}` : 'boss'
          expected.set(hitKey, HP - blastDamage)

          // Os demais ficam fora do projetil (nao sao acertados direto) e dentro ou fora da explosao.
          const place = (r, frac, ang) => {
            const min = r + cfg.collision.projectileRadius + 8 // fora do contato direto
            const dist = min + frac * (blastRadius + r) * 1.6
            const inside = dist <= blastRadius + r
            // Evita o limite exato da regra, onde o arredondamento decide.
            if (Math.abs(dist - (blastRadius + r)) < 1e-6) return null
            return { pos: { x: IMPACT.x + Math.cos(ang) * dist, y: IMPACT.y + Math.sin(ang) * dist }, inside }
          }
          for (const o of others) {
            const r = o.type === 'asteroid' ? cfg.asteroids[o.size].radius : radiusOfEnemy(o.kind)
            const p = place(r, o.dist, o.ang)
            if (!p) return
            if (o.type === 'asteroid') {
              const a = addAsteroid(p.pos, o.size)
              expected.set(`a${a.id}`, p.inside ? HP - blastDamage : HP)
            } else {
              const e = addEnemy(p.pos, o.kind)
              expected.set(`e${e.id}`, p.inside ? HP - blastDamage : HP)
            }
          }
          if (extraBoss && targetType !== 'boss') {
            const p = place(bossRadius, bossFrac, bossAng)
            if (!p) return
            setBoss(p.pos)
            expected.set('boss', p.inside ? HP - blastDamage : HP)
          }

          const sphere = {
            pos: { ...IMPACT },
            vel: { x: 0, y: 0 },
            damage,
            traveled: 0,
            range: 400,
            piercingLeft,
            bouncesLeft,
            owner: 'ship',
            blastDamage,
            blastRadius,
          }
          const ship = combatShip({ pos: FAR_SHIP })
          const state = combatState({ ship, asteroids, enemies, boss, projectiles: [sphere], nextId: 500 })
          const rng = createRng(seed)
          const out = resolveCollisions(state, detectCollisions(state, cfg), rng, cfg).state

          expect(out.projectiles).toEqual([])
          expect(out.ship.hp).toBe(ship.hp)
          for (const a of out.asteroids) expect(a.hp).toBe(expected.get(`a${a.id}`))
          for (const e of out.enemies) expect(e.hp).toBe(expected.get(`e${e.id}`))
          if (out.boss) expect(out.boss.hp).toBe(expected.get('boss'))
          // Ninguem sumiu: o HP alto evita destruicao e fragmentos.
          expect(out.asteroids).toHaveLength(asteroids.length)
          expect(out.enemies).toHaveLength(enemies.length)
          expect(out.boss === null || out.boss === undefined).toBe(boss === null)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('Property 16 (complemento): duas Modificacoes do mesmo grupo exclusive nunca ficam instaladas juntas', () => {
    // Feature: asteroidV0.1, Property 16: (complemento) Aplicar addOrEvolve em qualquer sequencia de itens do
    // catalogo nunca deixa duas Modificacoes do mesmo grupo `exclusive` na build.
    // Valida: Requisitos 22.13, 6.17
    // Garante: metralhadora e esfera (grupo shotMode) se excluem, qualquer que seja a ordem de obtencao.
    const ids = catalog.map((u) => u.id)
    const groups = [...new Set(catalog.filter((u) => u.exclusive).map((u) => u.exclusive))]
    expect(groups.length).toBeGreaterThan(0)
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ids), { maxLength: 40 }), (seq) => {
        let build = []
        for (const id of seq) build = addOrEvolve(build, id, catalog)
        for (const g of groups) {
          const installed = build.filter((e) => catalog.find((u) => u.id === e.id)?.exclusive === g)
          expect(installed.length).toBeLessThanOrEqual(1)
        }
      }),
      { numRuns: 200 },
    )
  })
})
