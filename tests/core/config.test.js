import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'

describe('GameConfig', () => {
  it('usa passo fixo de 1/120 s', () => {
    expect(GameConfig.time.fixedStep).toBe(1 / 120)
  })

  it('traz os valores fixados pelos requisitos', () => {
    expect(GameConfig.ship.invulnerableDuration).toBe(1.5) // 4.3
    expect(GameConfig.powerUp.lifetime).toBe(10) // 9.5
    expect(GameConfig.boss.everyNWaves).toBe(5) // 8.1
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
