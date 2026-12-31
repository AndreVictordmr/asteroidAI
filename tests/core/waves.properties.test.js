import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { difficultySpec, generate } from '../../src/script/core/waves.js'
import { stepEnemy } from '../../src/script/core/enemies.js'
import { wrapDelta } from '../../src/script/core/vec2.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'
import { seedArb } from '../helpers/arbitraries.js'
import {
  levelArb,
  anyNodeArb,
  posInArenaArb,
  spawnCfgArb,
  waveIndexArb,
  firstIdArb,
  shooterScenarioArb,
} from '../helpers/waveArbs.js'

// Em caso de falha o fast-check mostra o contraexemplo (inclusive `seed` do rng, que e
// um dos argumentos) e a semente da execucao; use { seed, path } em fc.assert para reproduzir.

const SHOOTER = GameConfig.enemies.shooter

describe('Propriedades: ondas, inimigos e chefes', () => {
  it('Property 13: dificuldade crescente', () => {
    // Feature: asteroidV0.1, Property 13: Para qualquer par de niveis a < b, a DifficultySpec de b
    // tem quantidade de asteroides, de inimigos e fator de velocidade maiores ou iguais aos de a, e os
    // tipos de inimigo de a estao contidos nos de b. O maximo de ondas de qualquer nivel nao passa de cinco.
    // Valida: Requisitos 5.4, 19.2
    // Garante: subir de nivel nunca deixa o no mais facil, e nenhum no tem mais de cinco ondas.
    fc.assert(
      fc.property(levelArb, levelArb, (x, y) => {
        const a = Math.min(x, y)
        const b = Math.max(x, y)
        const sa = difficultySpec(a, GameConfig)
        const sb = difficultySpec(b, GameConfig)
        expect(sb.asteroidCount).toBeGreaterThanOrEqual(sa.asteroidCount)
        expect(sb.enemyCount).toBeGreaterThanOrEqual(sa.enemyCount)
        expect(sb.speedFactor).toBeGreaterThanOrEqual(sa.speedFactor)
        for (const k of sa.enemyKinds) expect(sb.enemyKinds).toContain(k)
        for (const s of [sa, sb]) {
          expect(s.maxWaves).toBeLessThanOrEqual(5)
          expect(s.minWaves).toBeGreaterThanOrEqual(1)
          expect(s.minWaves).toBeLessThanOrEqual(s.maxWaves)
        }
      }),
      { numRuns: 100 },
    )
  })

  it('Property 14: distancia minima de spawn', () => {
    // Feature: asteroidV0.1, Property 14: Para qualquer onda e posicao da nave, toda entidade gerada
    // esta a uma distancia maior ou igual a minSpawnDistance da nave, considerando o wrap da arena.
    // Valida: Requisito 5.5
    // Garante: nada nasce em cima da nave, nem do outro lado da borda (caminho mais curto), inclusive no ponto de reserva.
    fc.assert(
      fc.property(
        seedArb,
        anyNodeArb,
        waveIndexArb,
        posInArenaArb,
        spawnCfgArb,
        firstIdArb,
        (seed, node, waveIndex, shipPos, cfg, firstId) => {
          const wave = generate(node, waveIndex, shipPos, cfg, createRng(seed), firstId)
          const all = [...wave.asteroids, ...wave.enemies, ...(wave.boss ? [wave.boss] : [])]
          for (const e of all) {
            const d = wrapDelta(e.pos, shipPos, cfg.arena)
            expect(Math.hypot(d.x, d.y)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
            expect(e.pos.x).toBeGreaterThanOrEqual(0)
            expect(e.pos.x).toBeLessThan(cfg.arena.width)
            expect(e.pos.y).toBeGreaterThanOrEqual(0)
            expect(e.pos.y).toBeLessThan(cfg.arena.height)
          }
          // Ids unicos a partir de firstId; nextId e o proximo livre.
          const ids = all.map((e) => e.id)
          expect(new Set(ids).size).toBe(ids.length)
          for (const id of ids) expect(id).toBeGreaterThanOrEqual(firstId)
          expect(wave.nextId).toBe(firstId + ids.length)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('Property 19: disparo de inimigo', () => {
    // Feature: asteroidV0.1, Property 19: Para qualquer inimigo atirador e posicao da nave, o inimigo
    // dispara na direcao da nave se e somente se a nave esta dentro do alcance e a recarga terminou,
    // e nunca antes de a recarga terminar.
    // Valida: Requisito 7.2
    // Garante: o atirador so atira com recarga zerada no inicio do passo e alvo ao alcance, mirando a nave pelo caminho mais curto.
    fc.assert(
      fc.property(
        shooterScenarioArb(
          fc.oneof(
            fc.constant(0),
            fc.double({ min: 0, max: SHOOTER.fireInterval, noNaN: true }),
          ),
          fc.double({ min: 1, max: SHOOTER.range * 1.5, noNaN: true }),
        ),
        ({ enemy, shipPos, dt }) => {
          const d = wrapDelta(shipPos, enemy.pos, GameConfig.arena)
          const dist = Math.hypot(d.x, d.y)
          const { enemy: after, shots } = stepEnemy(enemy, { pos: shipPos }, GameConfig, dt)

          const shouldFire = enemy.fireCooldown <= 0 && dist <= SHOOTER.range
          expect(shots.length > 0).toBe(shouldFire)
          if (enemy.fireCooldown > 0) {
            // Nunca antes de a recarga terminar: ela so diminui, sem ficar negativa.
            expect(shots).toHaveLength(0)
            expect(after.fireCooldown).toBeCloseTo(Math.max(0, enemy.fireCooldown - dt), 9)
          }
          if (shouldFire) {
            expect(shots).toHaveLength(1)
            const s = shots[0]
            expect(s.owner).toBe('enemy')
            expect(after.fireCooldown).toBe(SHOOTER.fireInterval)
            if (dist > 1e-6) {
              const speed = Math.hypot(s.vel.x, s.vel.y)
              expect(speed).toBeCloseTo(SHOOTER.projectileSpeed, 6)
              expect(s.vel.x / speed).toBeCloseTo(d.x / dist, 6)
              expect(s.vel.y / speed).toBeCloseTo(d.y / dist, 6)
            }
          }
        },
      ),
      { numRuns: 300 },
    )
  })

  it('Property 20: composicao do no', () => {
    // Feature: asteroidV0.1, Property 20: Para qualquer no de combate, os tipos de inimigo gerados
    // pertencem aos permitidos pela dificuldade e o numero de ondas esta entre um e cinco. Um no de
    // mini chefe ou de chefe gera exatamente um Chefe do perfil correspondente. Nos de combate nao geram Chefe.
    // Valida: Requisitos 5.4, 7.4, 8.1, 19.2
    // Garante: cada no gera so o que seu tipo e dificuldade permitem, e cada inimigo so entra a partir da sua onda minima.
    fc.assert(
      fc.property(
        seedArb,
        anyNodeArb,
        waveIndexArb,
        posInArenaArb,
        (seed, node, waveIndex, shipPos) => {
          const wave = generate(node, waveIndex, shipPos, GameConfig, createRng(seed))
          if (node.kind === 'combat') {
            const spec = difficultySpec(node.difficulty, GameConfig)
            expect(spec.minWaves).toBeGreaterThanOrEqual(1)
            expect(spec.maxWaves).toBeLessThanOrEqual(5)
            expect(wave.boss).toBeNull()
            for (const e of wave.enemies) {
              expect(spec.enemyKinds).toContain(e.kind)
              // waveIndex comeca em 0; minWave da config e waveIndex + 1.
              expect(GameConfig.enemies[e.kind].minWave).toBeLessThanOrEqual(waveIndex + 1)
              expect(e.hp).toBe(GameConfig.enemies[e.kind].hp)
            }
            for (const a of wave.asteroids) expect(a.size).toBe('large')
          } else if (node.kind === 'miniBoss' || node.kind === 'boss') {
            expect(wave.boss).not.toBeNull()
            expect(GameConfig.bosses[wave.boss.profile].tier).toBe(node.kind)
            expect(wave.boss.hp).toBe(GameConfig.bosses[wave.boss.profile].hp)
            expect(wave.boss.maxHp).toBe(GameConfig.bosses[wave.boss.profile].hp)
            expect(wave.asteroids).toEqual([])
            expect(wave.enemies).toEqual([])
          } else {
            // event e shop: onda vazia.
            expect(wave.boss).toBeNull()
            expect(wave.asteroids).toEqual([])
            expect(wave.enemies).toEqual([])
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
