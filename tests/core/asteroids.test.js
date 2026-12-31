import { describe, it, expect } from 'vitest'
import { splitAsteroid, makeAsteroid } from '../../src/script/core/asteroids.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'

const make = (size) => makeAsteroid(1, size, { x: 100, y: 100 }, { x: 40, y: 0 })

describe('splitAsteroid', () => {
  it('grande gera dois medios', () => {
    const r = splitAsteroid(make('large'), createRng(1))
    expect(r.map((a) => a.size)).toEqual(['medium', 'medium'])
  })

  it('medio gera tres pequenos', () => {
    const r = splitAsteroid(make('medium'), createRng(1))
    expect(r.map((a) => a.size)).toEqual(['small', 'small', 'small'])
  })

  it('pequeno nao gera nada', () => {
    expect(splitAsteroid(make('small'), createRng(1))).toEqual([])
  })

  it('fragmentos tem direcoes distintas e hp, raio e velocidade da config', () => {
    for (let seed = 0; seed < 50; seed++) {
      const [a, b] = splitAsteroid(make('large'), createRng(seed))
      const angA = Math.atan2(a.vel.y, a.vel.x)
      const angB = Math.atan2(b.vel.y, b.vel.x)
      expect(Math.abs(angA - angB)).toBeGreaterThan(0.5)
      const c = GameConfig.asteroids.medium
      for (const f of [a, b]) {
        expect(f.hp).toBe(c.hp)
        expect(f.radius).toBe(c.radius)
        expect(f.pos).toEqual({ x: 100, y: 100 })
        const s = Math.hypot(f.vel.x, f.vel.y)
        expect(s).toBeGreaterThanOrEqual(c.speedMin + GameConfig.asteroids.splitImpulse - 1e-9)
        expect(s).toBeLessThanOrEqual(c.speedMax + GameConfig.asteroids.splitImpulse + 1e-9)
      }
    }
  })

  it('e determinista para a mesma semente', () => {
    expect(splitAsteroid(make('large'), createRng(7))).toEqual(splitAsteroid(make('large'), createRng(7)))
  })
})
