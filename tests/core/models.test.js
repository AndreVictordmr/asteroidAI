import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { createShip, getModel } from '../../src/script/core/models.js'
import { computeStats } from '../../src/script/core/build.js'

const standard = GameConfig.models[0]

describe('modelos de nave', () => {
  it('traz três modelos, com o padrão grátis e neutro (24.1)', () => {
    expect(GameConfig.models).toHaveLength(3)
    expect(standard.id).toBe('standard')
    expect(standard.price).toBe(0)
    expect(standard.baseStats).toBe(GameConfig.ship.stats)
    expect(standard.baseHp).toBe(GameConfig.ship.startHp)
    expect(GameConfig.models.slice(1).every((m) => m.price > 0)).toBe(true)
  })

  it('os modelos não padrão têm um valor melhor e um pior que o padrão (24.3)', () => {
    for (const m of GameConfig.models.slice(1)) {
      const better = []
      const worse = []
      for (const k of Object.keys(standard.baseStats)) {
        // Em friction, fireInterval e dashCooldownTime, menor é melhor.
        const lowerIsBetter = ['friction', 'fireInterval', 'dashCooldownTime'].includes(k)
        const d = (m.baseStats[k] - standard.baseStats[k]) * (lowerIsBetter ? -1 : 1)
        if (d > 0) better.push(k)
        if (d < 0) worse.push(k)
      }
      if (m.baseHp > standard.baseHp) better.push('baseHp')
      if (m.baseHp < standard.baseHp) worse.push('baseHp')
      for (const [k, lim] of Object.entries(m.limits)) {
        const ref = standard.limits[k]
        if (lim.max !== undefined && ref?.max !== undefined) {
          if (lim.max > ref.max) better.push(`limite ${k}`)
          if (lim.max < ref.max) worse.push(`limite ${k}`)
        }
      }
      expect(better.length, m.id).toBeGreaterThan(0)
      expect(worse.length, m.id).toBeGreaterThan(0)
    }
  })

  it('o valor inicial de cada modelo respeita o próprio teto', () => {
    for (const m of GameConfig.models) {
      expect(computeStats(m, [])).toEqual(m.baseStats)
    }
  })

  it('getModel acha por id e devolve undefined para id desconhecido', () => {
    expect(getModel('interceptor')?.id).toBe('interceptor')
    expect(getModel('nao-existe')).toBeUndefined()
  })
})

describe('createShip', () => {
  it('cria a nave com todos os campos do design e hp = baseHp (4.1)', () => {
    for (const m of GameConfig.models) {
      const ship = createShip(m)
      expect(ship.hp).toBe(m.baseHp)
      expect(ship.maxHp).toBe(m.baseHp)
      expect(ship.stats).toEqual(m.baseStats)
      expect(ship).toMatchObject({
        invulnerableFor: 0,
        fireCooldown: 0,
        dashTimer: 0,
        dashCooldown: 0,
        shieldCooldown: 0,
        effects: [],
      })
      expect(ship.dashDir).toEqual({ x: 0, y: 0 })
    }
  })

  it('a vida extra de uma Modificação de sustentação entra no hp inicial', () => {
    const ship = createShip(standard, GameConfig, [{ id: 'sustain', level: 1 }])
    expect(ship.hp).toBe(standard.baseHp + 1)
    expect(ship.maxHp).toBe(ship.hp)
  })
})
