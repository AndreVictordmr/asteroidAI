import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'

describe('GameConfig', () => {
  it('usa passo fixo de 1/120 s', () => {
    expect(GameConfig.time.fixedStep).toBe(1 / 120)
  })

  it('traz os valores fixados pelos requisitos', () => {
    expect(GameConfig.ship.invulnerableDuration).toBe(1.5) // 4.3
    expect(GameConfig).not.toHaveProperty('powerUp') // Requisito 9 removido
    expect(GameConfig.waves.difficulties).toHaveLength(3) // 19.1
    expect(Math.max(...GameConfig.waves.difficulties.map((d) => d.maxWaves))).toBeLessThanOrEqual(5) // 5.4
    const { tiers } = GameConfig.bosses // 8.1: todo mini chefe e mais fraco que todo chefe
    for (const m of tiers.miniBoss) for (const c of tiers.boss) expect(GameConfig.bosses[m].hp).toBeLessThan(GameConfig.bosses[c].hp)
    expect(GameConfig.upgrades.optionCount).toBe(3) // 6.1
  })

  it('é imutável, inclusive nos objetos internos', () => {
    expect(Object.isFrozen(GameConfig)).toBe(true)
    expect(Object.isFrozen(GameConfig.ship.stats)).toBe(true)
    expect(() => {
      'use strict'
      // @ts-expect-error: a propriedade é somente leitura de propósito
      GameConfig.arena.width = 1
    }).toThrow()
  })
})
