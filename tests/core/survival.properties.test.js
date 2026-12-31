// Propriedades da arena de sobrevivência (design.md, "Arena de sobrevivência", requisitos 5.7 a 5.9).
// Complementa tests/core/survival.test.js (exemplos); aqui só propriedades.
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { step, survivalInterval } from '../../src/script/core/simulation.js'
import { survivalTimeLeft, startRun, enterNode } from '../../src/script/core/run.js'
import { generateMap } from '../../src/script/core/map.js'
import { getModel } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'
import { wrapDelta } from '../../src/script/core/vec2.js'
import { DT, survivalCfg, enterSurvival, arbMoveInput, arbFullInput, arbSeed, arbDifficulty, arbLayerWidths } from '../helpers/survivalArbs.js'

const NUM_RUNS = 40
const total = (s) => s.asteroids.length + s.enemies.length
/** Nave imortal para a corrida não acabar antes do fim do cenário. */
const immortal = (s) => ({ ...s, ship: { ...s.ship, hp: s.ship.maxHp, invulnerableFor: 9 } })

describe('Arena de sobrevivência: propriedades', () => {
  // Feature: asteroidV0.1, Property 56: em sobrevivência, asteroides + inimigos nunca passam de maxEntities mais os asteroides iniciais
  // Garante que o teto de entidades vale em qualquer sequência de passos. Valida 5.8.
  it('Property 56: contagem de entidades respeita maxEntities', () => {
    fc.assert(
      fc.property(
        arbSeed, arbDifficulty, fc.integer({ min: 1, max: 6 }), fc.array(arbMoveInput, { minLength: 1, maxLength: 40 }),
        (seed, diff, maxEntities, inputs) => {
          // Intervalos curtos fazem o teto ser alcançado de verdade.
          const cfg = survivalCfg({ maxEntities, baseInterval: 0.05, minInterval: 0.02 })
          let { run, rng } = enterSurvival(seed, cfg, diff)
          const initial = run.asteroids.length + run.enemies.length
          let s = run
          for (const input of inputs) {
            for (let k = 0; k < 5; k++) {
              ;({ state: s } = step(s, input, DT, rng, cfg))
              expect(total(s)).toBeLessThanOrEqual(maxEntities + cfg.survival.initialAsteroids)
              // Sem disparo nada se divide: o limite real é o maior entre o teto e os iniciais.
              expect(total(s)).toBeLessThanOrEqual(Math.max(maxEntities, initial))
            }
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 57: survivalTime só cresce e nunca passa de duration; survivalTimeLeft nunca é negativa e cai
  // Garante a contagem regressiva do HUD coerente até o fim do nó. Valida 5.9.
  it('Property 57: survivalTime monótono, limitado a duration; tempo restante não negativo e decrescente', () => {
    fc.assert(
      fc.property(
        arbSeed, arbDifficulty, fc.double({ min: 0, max: 0.5, noNaN: true }), fc.array(arbFullInput, { minLength: 1, maxLength: 40 }),
        (seed, diff, remaining, inputs) => {
          const cfg = survivalCfg()
          const { run, node, rng } = enterSurvival(seed, cfg, diff)
          // Começa perto do fim para o cenário atravessar a duração.
          let s = immortal({ ...run, survivalTime: node.duration - remaining })
          let prevTime = s.survivalTime
          let prevLeft = survivalTimeLeft(s, cfg)
          for (const input of inputs) {
            ;({ state: s } = step(immortal(s), input, DT, rng, cfg))
            expect(s.survivalTime).toBeGreaterThanOrEqual(prevTime)
            expect(s.survivalTime).toBeLessThanOrEqual(node.duration)
            const left = survivalTimeLeft(s, cfg)
            expect(left).toBeGreaterThanOrEqual(0)
            expect(left).toBeLessThanOrEqual(prevLeft)
            prevTime = s.survivalTime
            prevLeft = left
          }
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 58: tudo que nasce na sobrevivência fica a minSpawnDistance ou mais da nave parada
  // Garante que ninguém surge em cima do jogador. Sem exceção de fallback: o ponto de reserva é o oposto da nave,
  // a meia diagonal da arena (600 px com 960x720), sempre maior que minSpawnDistance (200). Valida 5.8.
  it('Property 58: nascimentos ficam a minSpawnDistance ou mais da nave parada', () => {
    fc.assert(
      fc.property(
        arbSeed, arbDifficulty, fc.double({ min: 0, max: 960, noNaN: true }), fc.double({ min: 0, max: 720, noNaN: true }),
        (seed, diff, x, y) => {
          const cfg = survivalCfg({ baseInterval: 0.1, minInterval: 0.05, maxEntities: 200 })
          const { run, rng } = enterSurvival(seed, cfg, diff)
          let s = immortal({ ...run, asteroids: [], enemies: [], ship: { ...run.ship, pos: { x, y }, vel: { x: 0, y: 0 } } })
          const idle = { turn: 0, thrust: false, fire: false, dash: false }
          const seen = new Set()
          let born = 0
          for (let i = 0; i < 300; i++) {
            ;({ state: s } = step(immortal(s), idle, DT, rng, cfg))
            for (const e of [...s.asteroids, ...s.enemies]) {
              if (seen.has(e.id)) continue
              seen.add(e.id)
              born++
              // Nasceu neste passo e ainda não se moveu (o nascimento vem depois do movimento).
              const d = wrapDelta(e.pos, s.ship.pos, cfg.arena)
              expect(Math.hypot(d.x, d.y)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
            }
          }
          expect(born).toBeGreaterThan(0)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 59: survivalInterval é não crescente no tempo e nunca menor que minInterval
  // Garante que a pressão só aumenta e que há um piso. Valida 5.8.
  it('Property 59: survivalInterval não cresce e respeita minInterval', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1000, noNaN: true }), fc.double({ min: 0, max: 1000, noNaN: true }), fc.double({ min: 1, max: 300, noNaN: true }),
        (a, b, duration) => {
          const [t1, t2] = a <= b ? [a, b] : [b, a]
          const i1 = survivalInterval(t1, duration, GameConfig)
          const i2 = survivalInterval(t2, duration, GameConfig)
          expect(i2).toBeLessThanOrEqual(i1)
          expect(i1).toBeGreaterThanOrEqual(GameConfig.survival.minInterval)
          expect(i2).toBeGreaterThanOrEqual(GameConfig.survival.minInterval)
          expect(i1).toBeLessThanOrEqual(GameConfig.survival.baseInterval)
        },
      ),
      { numRuns: 200 },
    )
  })

  // Feature: asteroidV0.1, Property 60: ao fim do tempo a fase é nodeCleared com campo limpo, vida intacta, e depois o estado congela
  // Garante a conclusão do nó sem punir o jogador no passo final. Valida 5.9.
  it('Property 60: fim do tempo limpa o campo, preserva a vida e congela o estado', () => {
    fc.assert(
      fc.property(
        arbSeed, arbDifficulty, fc.double({ min: 0, max: 0.99, noNaN: true }), fc.integer({ min: 1, max: 4 }), arbFullInput,
        (seed, diff, frac, nShots, input) => {
          const cfg = survivalCfg()
          const { run, node, rng } = enterSurvival(seed, cfg, diff)
          // Tiros inimigos longe da nave (a vida não pode mudar no passo final).
          const far = { x: (run.ship.pos.x + 480) % 960, y: (run.ship.pos.y + 360) % 720 }
          const shots = Array.from({ length: nShots }, (_, i) => ({
            pos: far, vel: { x: 0, y: 0 }, damage: 1, traveled: 0, range: 999, piercingLeft: 0, bouncesLeft: 0, owner: 'enemy', i,
          }))
          const before = { ...run, projectiles: shots, survivalTime: node.duration - frac * DT, ship: { ...run.ship, invulnerableFor: 0 } }
          // Sem disparo: com fire a nave poderia ferir algo, mas a vida é o que interessa; mantém o cenário simples.
          const r = step(before, { ...input, fire: false, thrust: false, dash: false }, DT, rng, cfg)
          expect(r.state.phase).toBe('nodeCleared')
          expect(r.events).toContainEqual({ type: 'survivalEnd' })
          expect(r.state.asteroids).toEqual([])
          expect(r.state.enemies).toEqual([])
          expect(r.state.projectiles.filter((p) => p.owner === 'enemy')).toEqual([])
          expect(r.state.ship.hp).toBe(before.ship.hp)
          expect(r.state.survivalTime).toBe(node.duration)
          expect(survivalTimeLeft(r.state, cfg)).toBe(0)
          const again = step(r.state, input, DT, rng, cfg)
          expect(again.state).toBe(r.state)
          expect(again.events).toEqual([])
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 61: mesma semente e mesmas entradas dão estado idêntico
  // Garante o determinismo da sobrevivência (todo sorteio vem do rng injetado). Valida 5.7, 16.3.
  it('Property 61: determinismo com mesma semente e mesmas entradas', () => {
    fc.assert(
      fc.property(arbSeed, arbDifficulty, fc.array(arbFullInput, { minLength: 1, maxLength: 60 }), (seed, diff, inputs) => {
        const cfg = survivalCfg({ baseInterval: 0.1, minInterval: 0.05 })
        const play = () => {
          const { run, rng } = enterSurvival(seed, cfg, diff)
          let s = run
          const events = []
          for (const input of inputs) {
            for (let k = 0; k < 4; k++) {
              const r = step(s, input, DT, rng, cfg)
              s = r.state
              events.push(...r.events)
            }
          }
          return { s, events }
        }
        expect(play()).toEqual(play())
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 62: mapas com larguras de camada arbitrárias: sobrevivência só da camada 2 em diante, duração e waves corretas
  // Garante que o sorteio de arena respeita as regras do mapa para qualquer formato. Valida 5.7, 18.1.
  it('Property 62: mapa gera sobrevivência só da camada 2, com duration e waves === 1', () => {
    fc.assert(
      fc.property(arbSeed, arbLayerWidths, fc.constantFrom(0.3, 0.7, 1), (seed, layout, chance) => {
        const cfg = { ...GameConfig, map: { ...GameConfig.map, ...layout }, survival: { ...GameConfig.survival, chance } }
        const map = generateMap(cfg, createRng(seed))
        for (const n of map.nodes) {
          if (n.kind !== 'combat') {
            expect(n.arena).toBeUndefined()
            expect(n.duration).toBeUndefined()
            continue
          }
          if (n.layer < 2) expect(n.arena === undefined || n.arena === 'wave').toBe(true)
          if (n.arena === 'survival') {
            expect(n.layer).toBeGreaterThanOrEqual(2)
            expect(n.waves).toBe(1)
            expect(n.duration).toBe(cfg.survival.durationByDifficulty[n.difficulty - 1])
          } else {
            expect(n.duration).toBeUndefined()
          }
        }
        // Mesma semente, mesmo mapa.
        expect(generateMap(cfg, createRng(seed))).toEqual(map)
      }),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 63: no modo ondas (arena ausente ou 'wave') o step nunca altera survivalTime
  // Garante que a sobrevivência não vaza para o modo ondas. Valida 5.1 a 5.6.
  it('Property 63: modo ondas nunca altera survivalTime', () => {
    fc.assert(
      fc.property(arbSeed, fc.constantFrom('absent', 'wave'), fc.array(arbFullInput, { minLength: 1, maxLength: 40 }), (seed, mode, inputs) => {
        const cfg = GameConfig
        const run = startRun(getModel('standard', cfg), seed, cfg)
        const rng = createRng(seed)
        const nodes = run.map.nodes.map((n) => {
          if (n.id !== run.map.startId) return n
          const { arena, ...rest } = n
          return mode === 'wave' ? { ...rest, arena: 'wave' } : rest
        })
        const inWave = enterNode({ ...run, map: { ...run.map, nodes } }, run.map.startId, rng, cfg)
        let s = inWave
        const initial = s.survivalTime
        for (const input of inputs) {
          for (let k = 0; k < 3; k++) {
            ;({ state: s } = step(immortal(s), input, DT, rng, cfg))
            expect(s.survivalTime).toBe(initial)
          }
        }
      }),
      { numRuns: NUM_RUNS },
    )
  })
})