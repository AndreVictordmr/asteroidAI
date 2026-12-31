// Propriedades dos chefes e mini chefes (design.md, "Inimigos e Chefe", requisitos 8.1 a 8.5).
// Complementa tests/core/bosses.test.js (exemplos); aqui só propriedades, numeradas de 64 a 73.
// Para reproduzir uma falha, use o `seed` e o `path` que o fast-check imprime:
//   fc.assert(prop, { seed: <seed>, path: '<path>' })
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { makeBoss, stepBoss, bossStage, bossTier, stepEnemyProjectile } from '../../src/script/core/enemies.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { generateMap } from '../../src/script/core/map.js'
import { generate } from '../../src/script/core/waves.js'
import { wrapDelta } from '../../src/script/core/vec2.js'
import { createRng } from '../../src/script/core/rng.js'
import { createSaveSystem } from '../../src/script/app/save.js'
import { createSession } from '../../src/script/app/session.js'
import { createMemoryStorage } from '../helpers/memoryStorage.js'
import { combatState, combatShip, SHIP_POS } from '../helpers/combatArbs.js'
import { arbLayerWidths } from '../helpers/survivalArbs.js'
import {
  cfg, W, H, BOSS_IDS, MINI_IDS, arbProfile, arbBossProfile, arbFrac, arbArenaPos, arbDt, arbSeed, arbBossState, advance,
} from '../helpers/bossArbs.js'

// Poucas execuções e passos curtos: a suíte inteira precisa continuar rápida.
const NUM_RUNS = 100
const DT = 1 / 120
const EPS = 1e-9

/** Ângulo normalizado para (-π, π]. */
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y)

describe('Chefes e mini chefes: propriedades', () => {
  // Feature: asteroidV0.1, Property 64: bossStage é monotônica na vida; chefes vão de 1 a 3 e mini chefes ficam sempre na etapa 1
  // Garante que perder vida nunca faz o chefe voltar a uma etapa anterior e que os mini chefes não têm etapas. Valida 8.2.
  it('Property 64: etapa monotônica pela vida, 1 a 3 nos chefes e sempre 1 nos mini chefes', () => {
    fc.assert(
      fc.property(arbProfile, arbFrac, arbFrac, (profile, f1, f2) => {
        const [lo, hi] = f1 <= f2 ? [f1, f2] : [f2, f1]
        const at = (f) => bossStage({ profile, hp: 60 * f, maxHp: 60 }, cfg)
        const sLow = at(lo)
        const sHigh = at(hi)
        // Menos vida nunca diminui a etapa.
        expect(sLow).toBeGreaterThanOrEqual(sHigh)
        if (MINI_IDS.includes(profile)) {
          expect(sLow).toBe(1)
          expect(sHigh).toBe(1)
        } else {
          expect([1, 2, 3]).toContain(sLow)
          expect([1, 2, 3]).toContain(sHigh)
          // As extremidades fecham o intervalo: vida cheia é etapa 1 e vida zero é etapa 3.
          expect(at(1)).toBe(1)
          expect(at(0)).toBe(3)
        }
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 65: stepBoss é determinístico (mesmo estado e mesmo rng dão a mesma saída) e não altera a entrada
  // Garante que o chefe é função pura: nada de estado escondido, e a entrada fica intacta. Valida 8.2 e a regra de núcleo puro.
  it('Property 65: stepBoss é determinístico e não muta a entrada', () => {
    const arbShot = fc.record({
      pos: arbArenaPos,
      vel: fc.record({ x: fc.double({ min: -500, max: 500, noNaN: true }), y: fc.double({ min: -500, max: 500, noNaN: true }) }),
      owner: fc.constantFrom('ship', 'drone', 'enemy'),
    })
    fc.assert(
      fc.property(
        arbBossState, arbDt, arbSeed, fc.integer({ min: 0, max: 8 }), fc.array(arbShot, { maxLength: 4 }),
        ({ boss, ship }, dt, seed, hunters, shots) => {
          const projectiles = shots.map((s) => ({ ...s, damage: 1, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0 }))
          const snapshot = structuredClone({ boss, ship, projectiles })
          const a = stepBoss(boss, ship, cfg, dt, { rng: createRng(seed), hunters, projectiles })
          const b = stepBoss(boss, ship, cfg, dt, { rng: createRng(seed), hunters, projectiles })
          expect(a).toEqual(b)
          expect({ boss, ship, projectiles }).toEqual(snapshot)
          // Sem contexto também: o padrão (sem rng) é determinístico.
          expect(stepBoss(boss, ship, cfg, dt)).toEqual(stepBoss(boss, ship, cfg, dt))
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 66: chefe escondido nunca recebe dano nem causa dano de colisão
  // Garante que o chefe invulnerável (Scouter Master etapa 1, Nave Mãe etapa 3) ignora tiros, explosões e Impulso, e não fere a nave. Valida 8.5.
  it('Property 66: chefe escondido não recebe nem causa dano em nenhuma sequência de colisões', () => {
    const arbHiddenBoss = fc.oneof(
      fc.record({ profile: fc.constant('scouterMaster'), frac: fc.double({ min: 0.7, max: 1, noNaN: true }) }),
      fc.record({ profile: fc.constant('motherShip'), frac: fc.double({ min: 0.05, max: 1 / 3, noNaN: true }) }),
    )
    const arbShot = fc.record({ damage: fc.double({ min: 0.5, max: 80, noNaN: true }), blast: fc.boolean(), owner: fc.constantFrom('ship', 'drone') })
    fc.assert(
      fc.property(
        arbHiddenBoss, fc.record({ x: fc.double({ min: -30, max: 30, noNaN: true }), y: fc.double({ min: -30, max: 30, noNaN: true }) }),
        fc.array(arbShot, { minLength: 1, maxLength: 4 }), fc.boolean(), fc.integer({ min: 1, max: 3 }), arbSeed,
        ({ profile, frac }, off, shots, dashing, rounds, seed) => {
          const pos = { x: SHIP_POS.x + off.x, y: SHIP_POS.y + off.y }
          // timer enorme: o padrão não reaparece durante o teste.
          const base = makeBoss(7, profile, pos, cfg)
          const boss = { ...base, hp: base.maxHp * frac, stage: bossStage({ profile, hp: base.maxHp * frac, maxHp: base.maxHp }, cfg), hidden: true, phase: 'hidden', timer: 1e9 }
          const projectiles = shots.map((s) => ({
            pos: { ...pos }, vel: { x: 0, y: 0 }, damage: s.damage, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: s.owner,
            ...(s.blast ? { blastDamage: 9, blastRadius: 80 } : {}),
          }))
          const ship = combatShip({
            pos: { ...SHIP_POS }, hp: 5, maxHp: 5, invulnerableFor: 0,
            stats: { ...cfg.ship.stats, dashContactDamage: 5 }, ...(dashing ? { dashTimer: 0.1 } : {}),
          })
          let state = combatState({ boss, ship, projectiles })
          const events = []
          // Pipeline real: detectCollisions + resolveCollisions repetidos.
          for (let i = 0; i < rounds; i++) {
            const out = resolveCollisions(state, detectCollisions(state, cfg), createRng(seed + i), cfg)
            state = out.state
            events.push(...out.events)
          }
          // Acertos forjados que passam pelo dano ao chefe (tiro, explosão e Impulso).
          const forged = [{ type: 'projectileBoss', projectile: 0 }, { type: 'dashHit', target: 'boss', index: 0 }]
          const out = resolveCollisions(state, forged, createRng(seed), cfg)
          state = out.state
          events.push(...out.events)
          // E o passo de combate completo, com o chefe ainda escondido.
          let sim = combatState({ boss, ship, projectiles })
          for (let i = 0; i < 3; i++) {
            const r = stepCombat(sim, { turn: 0, thrust: false, fire: false, dash: false }, DT, createRng(seed + i), cfg)
            sim = r.state
            events.push(...r.events)
          }
          for (const s of [state, sim]) {
            expect(s.boss).not.toBeNull()
            expect(s.boss.hp).toBe(boss.hp)
            expect(s.ship.hp).toBe(5)
          }
          expect(events.some((e) => e.type === 'bossDefeated' || (e.type === 'explosion' && e.source === 'boss'))).toBe(false)
          expect(events.some((e) => e.type === 'shipDamaged')).toBe(false)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 67: todo tiro criado por stepBoss é do inimigo, com o dano do perfil e velocidade finita
  // Garante que nenhum padrão de ataque gera tiro com dono errado, dano diferente do perfil ou NaN, em qualquer posição da nave e dt. Valida 8.2 e 4.2.
  it('Property 67: tiros do chefe têm owner enemy, dano do perfil e velocidade finita', () => {
    let total = 0
    fc.assert(
      fc.property(arbBossState, arbArenaPos, arbDt, ({ boss }, shipPos, dt) => {
        const { results } = advance(boss, { pos: shipPos }, 40, dt, 1)
        for (const r of results) {
          expect(finite(r.boss.pos)).toBe(true)
          expect(finite(r.boss.vel)).toBe(true)
          for (const s of r.shots) {
            total++
            expect(s.owner).toBe('enemy')
            expect(s.damage).toBe(cfg.bosses[boss.profile].projectileDamage)
            expect(finite(s.vel)).toBe(true)
            expect(finite(s.pos)).toBe(true)
            expect(s.range).toBeGreaterThan(0)
            // Bomba do Attacker: os destroços também usam o dano do perfil.
            if (s.debris) expect(s.debris.damage).toBe(cfg.bosses[boss.profile].projectileDamage)
          }
        }
      }),
      { numRuns: NUM_RUNS },
    )
    // O gerador precisa mesmo produzir tiros, senão a propriedade passaria sem verificar nada.
    expect(total).toBeGreaterThan(0)
  })

  // Feature: asteroidV0.1, Property 68: a Nave Mãe nunca faz o número de caçadores vivos passar de summon.maxAlive
  // Garante o teto de caçadores chamados, tanto no stepBoss (com mortes arbitrárias) quanto no stepCombat real. Valida 8.2.
  it('Property 68: caçadores vivos nunca passam do teto da Nave Mãe', () => {
    const max = cfg.bosses.motherShip.summon.maxAlive
    const count = cfg.bosses.motherShip.summon.count
    fc.assert(
      fc.property(
        fc.double({ min: 0.4, max: 0.65, noNaN: true }), fc.integer({ min: 0, max: max }), arbDt, arbSeed,
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 20 }), arbArenaPos,
        (frac, initial, dt, seed, kills, shipPos) => {
          // Parte 1: stepBoss isolado; caçadores morrem por um roteiro arbitrário.
          const base = makeBoss(7, 'motherShip', { x: W - 70, y: H / 2 }, cfg)
          let boss = { ...base, hp: base.maxHp * frac }
          const rng = createRng(seed)
          let hunters = initial
          for (let i = 0; i < 200; i++) {
            const r = stepBoss(boss, { pos: shipPos }, cfg, dt, { rng, hunters })
            boss = r.boss
            expect(r.spawns.length).toBeLessThanOrEqual(count)
            expect(hunters + r.spawns.length).toBeLessThanOrEqual(max)
            hunters = Math.max(0, hunters + r.spawns.length - kills[i % kills.length])
          }

          // Parte 2: stepCombat com a nave imortal; os caçadores ficam vivos (contato não os destrói).
          const start = Array.from({ length: initial }, (_, i) => ({
            id: 200 + i, kind: 'hunter', pos: { x: 100 + i * 20, y: 100 }, vel: { x: 0, y: 0 }, hp: cfg.enemies.hunter.hp, fireCooldown: 0,
          }))
          let state = combatState({
            boss: { ...base, hp: base.maxHp * frac }, enemies: start,
            ship: combatShip({ hp: 1000, maxHp: 1000, invulnerableFor: 1e9 }),
          })
          const simRng = createRng(seed)
          for (let i = 0; i < 400; i++) {
            state = stepCombat(state, { turn: 0, thrust: false, fire: false, dash: false }, 0.05, simRng, cfg).state
            expect(state.enemies.filter((e) => e.kind === 'hunter').length).toBeLessThanOrEqual(Math.max(initial, max))
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 69: na etapa 3 o Attacker quica nas bordas e fica sempre dentro da arena
  // Garante que o Attacker não usa wrap: o corpo inteiro (raio incluído) fica dentro da tela e a velocidade mantém o módulo. Valida 8.2.
  it('Property 69: Attacker na etapa 3 fica dentro da arena e mantém a velocidade', () => {
    const r = cfg.bosses.attacker.radius
    const speed = cfg.bosses.attacker.bounce.speed
    fc.assert(
      fc.property(
        arbArenaPos, fc.record({ x: fc.double({ min: -400, max: 400, noNaN: true }), y: fc.double({ min: -400, max: 400, noNaN: true }) }),
        fc.double({ min: 0.01, max: 1 / 3, noNaN: true }), arbArenaPos, arbDt, arbSeed,
        (pos, vel, frac, shipPos, dt, seed) => {
          const base = makeBoss(7, 'attacker', pos, cfg)
          let boss = { ...base, hp: base.maxHp * frac, vel }
          const rng = createRng(seed)
          for (let i = 0; i < 200; i++) {
            boss = stepBoss(boss, { pos: shipPos }, cfg, dt, { rng }).boss
            expect(boss.stage).toBe(3)
            expect(boss.pos.x).toBeGreaterThanOrEqual(r - EPS)
            expect(boss.pos.x).toBeLessThanOrEqual(W - r + EPS)
            expect(boss.pos.y).toBeGreaterThanOrEqual(r - EPS)
            expect(boss.pos.y).toBeLessThanOrEqual(H - r + EPS)
            expect(Math.hypot(boss.vel.x, boss.vel.y)).toBeCloseTo(speed, 6)
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 70: o puxão do Batedor Elite é nulo fora do raio de atração, aponta para o chefe e não cresce com a distância
  // Garante que a atração só age dentro de pull.radius, com a força dada por accel*(1-dist/radius)*dt, sempre rumo ao chefe. Valida 8.2.
  it('Property 70: puxão do Batedor Elite é zero fora do raio e não aumenta com a distância', () => {
    const { radius, accel } = cfg.bosses.eliteHunter.pull
    const mag = (v) => (v ? Math.hypot(v.x, v.y) : 0)
    fc.assert(
      fc.property(
        arbBossState, arbArenaPos, arbArenaPos, arbDt,
        fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
        fc.double({ min: 0, max: 359, noNaN: true }), fc.double({ min: 0, max: 359, noNaN: true }),
        ({ boss: warmed }, bossPos, shipPos, dt, theta, da, db) => {
          // Qualquer fase do Batedor: o puxão não depende da fase.
          const hunter = { ...makeBoss(7, 'eliteHunter', bossPos, cfg), phase: ['chase', 'telegraph', 'charge', 'recover'][Math.floor(da) % 4], timer: 1, pos: bossPos }
          void warmed
          // (a) posições quaisquer, com o wrap: dentro do raio puxa para o chefe com a força certa; fora não puxa.
          const d = wrapDelta(shipPos, bossPos, cfg.arena)
          const dist = Math.hypot(d.x, d.y)
          const { pull } = stepBoss(hunter, { pos: shipPos }, cfg, dt)
          if (dist >= radius) {
            expect(pull).toBeNull()
          } else {
            expect(pull).not.toBeNull()
            expect(finite(pull)).toBe(true)
            expect(mag(pull)).toBeCloseTo(accel * (1 - dist / radius) * dt, 9)
            // O puxão aponta da nave para o chefe (oposto à direção chefe->nave).
            if (dist > 1e-9) expect(pull.x * d.x + pull.y * d.y).toBeLessThanOrEqual(1e-9)
          }
          // (b) mais longe, nunca mais forte: duas distâncias na mesma direção.
          const c = { x: W / 2, y: H / 2 }
          const at = (dd) => stepBoss({ ...hunter, pos: c }, { pos: { x: c.x + Math.cos(theta) * dd, y: c.y + Math.sin(theta) * dd } }, cfg, dt).pull
          const [near, far] = da <= db ? [da, db] : [db, da]
          expect(mag(at(near))).toBeGreaterThanOrEqual(mag(at(far)) - 1e-12)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 71: o tiro teleguiado mantém o módulo da velocidade e gira no máximo turnRate*dt por passo, rumo à nave
  // Garante que o tiro meio teleguiado do Atirador Elite é uma curva suave: sem acelerar, sem virar de vez e sem se afastar do alvo. Valida 8.2.
  it('Property 71: tiro teleguiado mantém o módulo e limita o giro por passo', () => {
    fc.assert(
      fc.property(
        arbArenaPos, arbArenaPos, fc.double({ min: 0, max: Math.PI * 2, noNaN: true }), fc.double({ min: 1, max: 600, noNaN: true }),
        fc.double({ min: 0.05, max: 5, noNaN: true }), arbDt, fc.integer({ min: 1, max: 15 }),
        (pos, shipPos, heading, speed, turnRate, dt, steps) => {
          let p = {
            pos, vel: { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed }, damage: 1, traveled: 0, range: 1e9,
            piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', turnRate,
          }
          for (let i = 0; i < steps; i++) {
            const out = stepEnemyProjectile(p, { pos: shipPos }, cfg, dt)
            expect(out).toHaveLength(1)
            const q = out[0]
            expect(finite(q.vel)).toBe(true)
            expect(Math.hypot(q.vel.x, q.vel.y)).toBeCloseTo(speed, 6)
            const before = Math.atan2(p.vel.y, p.vel.x)
            const after = Math.atan2(q.vel.y, q.vel.x)
            const turned = Math.abs(norm(after - before))
            expect(turned).toBeLessThanOrEqual(turnRate * dt + 1e-6)
            // Vira rumo à nave: o desvio em relação ao alvo não aumenta.
            const d = wrapDelta(shipPos, p.pos, cfg.arena)
            if (d.x !== 0 || d.y !== 0) {
              const aim = Math.atan2(d.y, d.x)
              expect(Math.abs(norm(aim - after))).toBeLessThanOrEqual(Math.abs(norm(aim - before)) + 1e-6)
            }
            p = q
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 72: todo nó boss/miniBoss do mapa tem profile do nível certo, e a mesma semente dá os mesmos perfis
  // Garante que o sorteio de perfil acontece na geração do mapa, respeita os níveis e que o gerador de ondas usa o perfil guardado. Valida 8.1 e 18.5.
  it('Property 72: perfil dos nós de chefe e mini chefe pertence ao nível e é reproduzível', () => {
    fc.assert(
      fc.property(arbSeed, fc.option(arbLayerWidths, { nil: null }), (seed, widths) => {
        const mapCfg = widths ? { ...cfg, map: { ...cfg.map, ...widths } } : cfg
        const map = generateMap(mapCfg, createRng(seed))
        const again = generateMap(mapCfg, createRng(seed))
        expect(again).toEqual(map)
        expect(map.nodes.some((n) => n.kind === 'boss')).toBe(true)
        for (const n of map.nodes) {
          if (n.kind === 'boss') {
            expect(BOSS_IDS).toContain(n.profile)
            expect(cfg.bosses[n.profile].tier).toBe('boss')
          } else if (n.kind === 'miniBoss') {
            expect(MINI_IDS).toContain(n.profile)
            expect(cfg.bosses[n.profile].tier).toBe('miniBoss')
          } else {
            expect(n.profile).toBeUndefined()
          }
          if (n.kind === 'boss' || n.kind === 'miniBoss') {
            const w = generate(n, 0, { x: SHIP_POS.x, y: SHIP_POS.y }, mapCfg, createRng(seed))
            expect(w.boss?.profile).toBe(n.profile)
            expect(w.asteroids).toHaveLength(0)
          }
        }
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 73: bossDefeated traz profile e tier coerentes com o perfil, e a sessão conta em bosses ou miniBosses
  // Garante que derrotar qualquer perfil emite um único bossDefeated com o nível certo, soma a pontuação do nível e alimenta a contagem das conquistas. Valida 8.4.
  it('Property 73: bossDefeated é coerente com o perfil e a sessão o conta no nível certo', () => {
    fc.assert(
      fc.property(arbProfile, (profile) => {
        const tier = cfg.bosses[profile].tier
        const boss = makeBoss(7, profile, { x: 200, y: 200 }, cfg)
        expect(bossTier(boss, cfg)).toBe(tier)
        expect(tier === 'boss').toBe(BOSS_IDS.includes(profile))
        const killShot = { pos: { ...boss.pos }, vel: { x: 0, y: 0 }, damage: boss.hp + 1, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'ship' }

        // Pipeline de colisão.
        const state = combatState({ boss, projectiles: [killShot] })
        const out = resolveCollisions(state, detectCollisions(state, cfg), createRng(1), cfg)
        const defeated = out.events.filter((e) => e.type === 'bossDefeated')
        expect(defeated).toEqual([{ type: 'bossDefeated', profile, tier }])
        expect(out.state.boss).toBeNull()
        expect(out.state.score - state.score).toBe(cfg.score[tier])

        // Sessão: o chefe cai no mesmo passo em que a nave morre, o que encerra a corrida e grava as estatísticas.
        const session = createSession({ cfg, rng: createRng(5), save: createSaveSystem(createMemoryStorage(), () => 1, cfg), seed: () => 5 })
        session.machine.send('play')
        expect(session.chooseModel('standard')).toBe(true)
        expect(session.finishCutscene()).toBe(true)
        const run = session.run
        const before = { ...session.progress.stats }
        const deadly = { pos: { ...run.ship.pos }, vel: { x: 0, y: 0 }, damage: 1, traveled: 0, range: 500, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy' }
        run.asteroids = []
        run.enemies = []
        run.boss = boss
        run.projectiles = [killShot, deadly]
        run.ship = { ...run.ship, hp: 1, invulnerableFor: 0 }
        session.step({ turn: 0, thrust: false, fire: false, dash: false }, DT)
        const after = session.progress.stats
        expect(after.bosses - before.bosses).toBe(tier === 'boss' ? 1 : 0)
        expect(after.miniBosses - before.miniBosses).toBe(tier === 'miniBoss' ? 1 : 0)
      }),
      { numRuns: NUM_RUNS },
    )
  })
})
