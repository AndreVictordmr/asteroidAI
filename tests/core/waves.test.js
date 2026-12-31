import { describe, it, expect } from 'vitest'
import { difficultySpec, generate } from '../../src/script/core/waves.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'

const cfg = GameConfig
const shipPos = { x: 480, y: 360 }

function wrappedDist(a, b) {
  let dx = Math.abs(a.x - b.x)
  let dy = Math.abs(a.y - b.y)
  dx = Math.min(dx, cfg.arena.width - dx)
  dy = Math.min(dy, cfg.arena.height - dy)
  return Math.hypot(dx, dy)
}

describe('difficultySpec', () => {
  it('tem tres niveis, monotonicos, com no maximo 5 ondas', () => {
    const [a, b, c] = [1, 2, 3].map((l) => difficultySpec(/** @type {1|2|3} */ (l), cfg))
    for (const [lo, hi] of [[a, b], [b, c]]) {
      expect(hi.asteroidCount).toBeGreaterThanOrEqual(lo.asteroidCount)
      expect(hi.enemyCount).toBeGreaterThanOrEqual(lo.enemyCount)
      expect(hi.speedFactor).toBeGreaterThanOrEqual(lo.speedFactor)
      expect(hi.minWaves).toBeGreaterThanOrEqual(lo.minWaves)
      expect(hi.maxWaves).toBeGreaterThanOrEqual(lo.maxWaves)
      expect(lo.enemyKinds.every((k) => hi.enemyKinds.includes(k))).toBe(true)
    }
    for (const s of [a, b, c]) {
      expect(s.minWaves).toBeGreaterThanOrEqual(1)
      expect(s.maxWaves).toBeLessThanOrEqual(5)
      expect(s.minWaves).toBeLessThanOrEqual(s.maxWaves)
    }
  })
})

describe('generate: no de combate', () => {
  it('nao gera chefe, so tipos permitidos, e respeita a distancia minima', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const difficulty of /** @type {const} */ ([1, 2, 3])) {
        const spec = difficultySpec(difficulty, cfg)
        for (let w = 0; w < spec.maxWaves; w++) {
          const wave = generate({ kind: 'combat', difficulty }, w, shipPos, cfg, createRng(seed))
          expect(wave.boss).toBeNull()
          expect(wave.asteroids.length).toBeGreaterThan(0)
          for (const e of wave.enemies) expect(spec.enemyKinds).toContain(e.kind)
          for (const o of [...wave.asteroids, ...wave.enemies]) {
            expect(wrappedDist(o.pos, shipPos)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
          }
        }
      }
    }
  })

  it('o atirador so aparece a partir da onda minima', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const first = generate({ kind: 'combat', difficulty: 3 }, 0, shipPos, cfg, createRng(seed))
      expect(first.enemies.some((e) => e.kind === 'shooter')).toBe(false)
    }
    const kinds = new Set()
    for (let seed = 1; seed <= 30; seed++) {
      generate({ kind: 'combat', difficulty: 3 }, 2, shipPos, cfg, createRng(seed)).enemies.forEach((e) => kinds.add(e.kind))
    }
    expect(kinds.has('shooter')).toBe(true)
  })

  it('ids unicos a partir de firstId e nextId logo depois', () => {
    const w = generate({ kind: 'combat', difficulty: 2 }, 1, shipPos, cfg, createRng(5), 10)
    const ids = [...w.asteroids, ...w.enemies].map((o) => o.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(Math.min(...ids)).toBe(10)
    expect(w.nextId).toBe(10 + ids.length)
  })

  it('e deterministico para a mesma semente', () => {
    const run = () => generate({ kind: 'combat', difficulty: 3 }, 2, shipPos, cfg, createRng(9))
    expect(run()).toEqual(run())
  })

  it('a dificuldade maior gera mais ou igual na primeira onda', () => {
    const count = (d) => {
      const w = generate({ kind: 'combat', difficulty: d }, 1, shipPos, cfg, createRng(3))
      return w.asteroids.length + w.enemies.length
    }
    expect(count(2)).toBeGreaterThanOrEqual(count(1))
    expect(count(3)).toBeGreaterThanOrEqual(count(2))
  })

  it('mantem a distancia mesmo com a nave num canto (wrap)', () => {
    const corner = { x: 5, y: 5 }
    const wave = generate({ kind: 'combat', difficulty: 3 }, 4, corner, cfg, createRng(2))
    for (const o of [...wave.asteroids, ...wave.enemies]) {
      expect(wrappedDist(o.pos, corner)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
    }
  })
})

describe('generate: chefes e outros nos', () => {
  it.each(/** @type {const} */ (['miniBoss', 'boss']))('no %s gera exatamente um chefe do perfil', (kind) => {
    const w = generate({ kind }, 0, shipPos, cfg, createRng(4))
    expect(cfg.bosses[w.boss.profile].tier).toBe(kind)
    expect(w.boss?.hp).toBe(cfg.bosses[w.boss.profile].hp)
    expect(w.asteroids).toEqual([])
    expect(w.enemies).toEqual([])
    expect(wrappedDist(w.boss.pos, shipPos)).toBeGreaterThanOrEqual(cfg.waves.minSpawnDistance)
  })

  it('nos de evento e loja geram onda vazia', () => {
    for (const kind of /** @type {const} */ (['event', 'shop'])) {
      const w = generate({ kind }, 0, shipPos, cfg, createRng(1))
      expect(w).toEqual({ asteroids: [], enemies: [], boss: null, nextId: 0 })
    }
  })
})
