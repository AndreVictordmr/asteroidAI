import { describe, it, expect } from 'vitest'
import { buildHud } from '../../src/script/app/hud.js'

const ship = (over = {}) => ({
  hp: 3,
  maxHp: 4,
  dashCooldown: 0,
  stats: { dashCooldownTime: 2, heatCapacity: 0, shieldRechargeTime: 0 },
  ...over,
})
const node = { name: 'Fase 2', wave: 1, wavesTotal: 3 }

describe('buildHud', () => {
  it('traz vida, pontos, moedas, nó e onda', () => {
    const h = buildHud({ ship: ship(), score: 120, coins: 15 }, node)
    expect(h).toMatchObject({ hp: 3, maxHp: 4, score: 120, coins: 15, node: 'Fase 2', wave: 'Onda 1 / 3' })
  })

  it('arena de chefe não mostra onda', () => {
    expect(buildHud({ ship: ship(), score: 0 }, { ...node, boss: true }).wave).toBe('')
  })

  it('barra do Impulso enche conforme a recarga e fica pronta em 0', () => {
    expect(buildHud({ ship: ship({ dashCooldown: 1 }), score: 0 }, node).bars[0]).toMatchObject({ fill: 0.5, ready: false })
    expect(buildHud({ ship: ship(), score: 0 }, node).bars[0]).toMatchObject({ fill: 1, ready: true })
  })

  it('barra de calor só existe com arma que esquenta e fica vermelha ao superaquecer', () => {
    expect(buildHud({ ship: ship(), score: 0 }, node).bars.map((b) => b.label)).toEqual(['Impulso'])
    const hot = ship({ heat: 6, overheatTimer: 0, stats: { dashCooldownTime: 2, heatCapacity: 12, overheatTime: 1 } })
    expect(buildHud({ ship: hot, score: 0 }, node).bars[1]).toMatchObject({ label: 'Calor', fill: 0.5, warning: false })
    const over = { ...hot, overheatTimer: 0.5 }
    expect(buildHud({ ship: over, score: 0 }, node).bars[1]).toMatchObject({ label: 'Superaquecido', warning: true })
  })

  it('barra do escudo só com escudo e acompanha a recarga', () => {
    const s = ship({ shieldCooldown: 4, stats: { dashCooldownTime: 2, shieldRechargeTime: 8 } })
    expect(buildHud({ ship: s, score: 0 }, node).bars.find((b) => b.label === 'Escudo')).toMatchObject({ ready: false })
    expect(buildHud({ ship: s, score: 0 }, node).bars.find((b) => b.label === 'Escudo').fill).toBeCloseTo(0.5, 2)
  })
})