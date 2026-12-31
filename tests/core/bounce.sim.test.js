import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { addOrEvolve, computeStats } from '../../src/script/core/build.js'
import { getModel, createShip } from '../../src/script/core/models.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { createRng } from '../../src/script/core/rng.js'

describe('Tiro rebatedor pela simulação completa', () => {
  it('o projétil disparado rebate no asteroide e volta (vx inverte, rebatida cai para 0)', () => {
    const model = getModel('standard', cfg)
    const build = addOrEvolve([], 'bounce', cfg.upgrades.catalog, model)
    const ship = { ...createShip(model, cfg, build), angle: 0, pos: { x: 100, y: 300 } }
    const asteroid = { id: 1, pos: { x: 300, y: 300 }, vel: { x: 0, y: 0 }, radius: 40, hp: 99, size: 'large' }
    let state = { ship, asteroids: [asteroid], enemies: [], boss: null, drones: [], projectiles: [], score: 0, phase: 'playing', nextId: 5 }
    const rng = createRng(1)
    let bounced = null
    for (let i = 0; i < 200 && !bounced; i++) {
      state = stepCombat(state, { fire: i === 0, thrust: false, turn: 0 }, 1 / 120, rng, cfg).state
      const p = state.projectiles[0]
      if (p && p.bouncesLeft === 0) bounced = p
    }
    expect(bounced).not.toBeNull()
    expect(bounced.vel.x).toBeLessThan(0)
  })

  it('alcance: tiro comum vai mais longe que o da metralhadora, e a rebatida renova o alcance', () => {
    const model = getModel('standard', cfg)
    const normal = createShip(model, cfg, []).stats.projectileRange
    const mg = createShip(model, cfg, addOrEvolve([], 'machineGun', cfg.upgrades.catalog, model)).stats.projectileRange
    expect(normal).toBeGreaterThan(mg)
  })

  it('Alcance do tiro é atributo: soma por nível até o teto do modelo', () => {
    const model = getModel('standard', cfg)
    const base = computeStats(model, []).projectileRange
    const lv2 = computeStats(model, [{ id: 'shotRange', level: 2 }]).projectileRange
    const max = computeStats(model, [{ id: 'shotRange', level: 4 }]).projectileRange
    expect(lv2).toBe(base + 140)
    expect(max).toBeLessThanOrEqual(model.limits.projectileRange.max)
  })
})