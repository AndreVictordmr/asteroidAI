import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { createShip } from '../../src/script/core/models.js'
import { getModel } from '../../src/script/core/models.js'

// Requisito 16.1: o passo de simulação com 100 entidades cabe no orçamento de um quadro (16,6 ms).
// Um quadro roda até 2 passos de 1/120 s, então cada passo deve ficar bem abaixo disso.
describe('carga: 100 entidades', () => {
  it('o passo médio fica abaixo de 4 ms', () => {
    const rng = createRng(11)
    const ship = createShip(getModel('standard', cfg), cfg)
    const asteroids = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      pos: { x: 100 + (i % 10) * 80, y: 80 + Math.floor(i / 10) * 120 },
      vel: { x: (i % 7) * 8 - 24, y: (i % 5) * 8 - 16 },
      radius: 28,
      hp: 2,
      size: 'medium',
    }))
    const enemies = Array.from({ length: 30 }, (_, i) => ({
      id: 100 + i,
      kind: i % 2 ? 'hunter' : 'shooter',
      pos: { x: 60 + (i % 10) * 90, y: 40 + Math.floor(i / 10) * 300 },
      vel: { x: 0, y: 0 },
      hp: 99,
      fireCooldown: 0,
    }))
    const projectiles = Array.from({ length: 20 }, (_, i) => ({
      pos: { x: 50 + i * 40, y: 600 },
      vel: { x: 0, y: -100 },
      damage: 1,
      traveled: 0,
      range: 5000,
      piercingLeft: 0,
      bouncesLeft: 0,
      owner: 'enemy',
    }))
    let state = { ship: { ...ship, hp: 999, maxHp: 999 }, asteroids, enemies, boss: null, drones: [], projectiles, score: 0, phase: 'playing', nextId: 1000 }
    const steps = 300
    const t0 = performance.now()
    for (let i = 0; i < steps; i++) state = stepCombat(state, { turn: 1, thrust: true, fire: true }, 1 / 120, rng, cfg).state
    const avg = (performance.now() - t0) / steps
    expect(avg).toBeLessThan(4)
  })
})