import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { syncDrones, stepDrones } from '../../src/script/core/drones.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { createRng } from '../../src/script/core/rng.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { combatState, combatShip, SHIP_POS } from '../helpers/combatArbs.js'

const cfg = GameConfig
const ship = { pos: { ...SHIP_POS }, angle: 0 }
const idle = { turn: 0, thrust: false, fire: false }

describe('syncDrones', () => {
  it('cria e remove até ter exatamente a quantidade pedida', () => {
    const three = syncDrones([], 3, ship)
    expect(three).toHaveLength(3)
    expect(three.every((d) => d.fireCooldown === 0)).toBe(true)
    expect(syncDrones(three, 1, ship)).toHaveLength(1)
    expect(syncDrones(three, 0, ship)).toEqual([])
  })

  it('mantém os drones existentes ao aumentar', () => {
    const d1 = [{ pos: { x: 1, y: 2 }, fireCooldown: 0.4 }]
    expect(syncDrones(d1, 2, ship)[0]).toBe(d1[0])
  })
})

describe('stepDrones', () => {
  const near = { pos: { x: SHIP_POS.x + 100, y: SHIP_POS.y } }
  const far = { pos: { x: SHIP_POS.x + 250, y: SHIP_POS.y } }

  it('atira no alvo mais próximo dentro do alcance, com owner "drone"', () => {
    const drones = [{ pos: { ...SHIP_POS }, fireCooldown: 0 }]
    const r = stepDrones(drones, ship, [far, near], cfg, 1 / 120)
    expect(r.shots).toHaveLength(1)
    const s = r.shots[0]
    expect(s.owner).toBe('drone')
    expect(s.damage).toBe(cfg.drones.damage)
    expect(s.vel.x).toBeGreaterThan(0)
    expect(Math.abs(s.vel.y)).toBeLessThan(40) // o alvo mais próximo está à direita
    expect(r.drones[0].fireCooldown).toBe(cfg.drones.fireInterval)
  })

  it('não atira fora do alcance, e a recarga fica pronta', () => {
    const drones = [{ pos: { ...SHIP_POS }, fireCooldown: 0.3 }]
    const outOfRange = { pos: { x: SHIP_POS.x + cfg.drones.range + 50, y: SHIP_POS.y } }
    const r = stepDrones(drones, ship, [outOfRange], cfg, 1 / 120)
    expect(r.shots).toEqual([])
    expect(r.drones[0].fireCooldown).toBeCloseTo(0.3 - 1 / 120)
    const ready = stepDrones([{ pos: { ...SHIP_POS }, fireCooldown: 0 }], ship, [outOfRange], cfg, 1 / 120)
    expect(ready.drones[0].fireCooldown).toBe(0)
  })

  it('não atira durante a recarga', () => {
    const r = stepDrones([{ pos: { ...SHIP_POS }, fireCooldown: 0.5 }], ship, [near], cfg, 1 / 120)
    expect(r.shots).toEqual([])
  })

  it('segue a nave: se aproxima do ponto de órbita', () => {
    const start = { x: SHIP_POS.x + 300, y: SHIP_POS.y }
    let drones = [{ pos: start, fireCooldown: 1 }]
    for (let i = 0; i < 240; i++) drones = stepDrones(drones, ship, [], cfg, 1 / 120).drones
    const d = Math.hypot(drones[0].pos.x - SHIP_POS.x, drones[0].pos.y - SHIP_POS.y)
    expect(d).toBeCloseTo(cfg.drones.orbitRadius, 0)
  })
})

describe('drones no stepCombat', () => {
  it('a quantidade acompanha stats.droneCount e o drone atira no asteroide', () => {
    const stats = { ...cfg.ship.stats, droneCount: 2 }
    const asteroid = makeAsteroid(1, 'large', { x: SHIP_POS.x + 150, y: SHIP_POS.y }, { x: 0, y: 0 })
    let state = combatState({ ship: combatShip({ stats }), asteroids: [asteroid] })
    const rng = createRng(1)
    state = stepCombat(state, idle, 1 / 120, rng, cfg).state
    expect(state.drones).toHaveLength(2)
    expect(state.projectiles.some((p) => p.owner === 'drone')).toBe(true)
    // Sem drones nas estatísticas, a lista esvazia.
    state = stepCombat({ ...state, ship: { ...state.ship, stats: cfg.ship.stats } }, idle, 1 / 120, rng, cfg).state
    expect(state.drones).toEqual([])
  })

  it('o projétil do drone fere o asteroide', () => {
    const stats = { ...cfg.ship.stats, droneCount: 1 }
    const asteroid = makeAsteroid(1, 'large', { x: SHIP_POS.x + 150, y: SHIP_POS.y }, { x: 0, y: 0 })
    let state = combatState({ ship: combatShip({ stats }), asteroids: [asteroid] })
    const rng = createRng(1)
    for (let i = 0; i < 240; i++) state = stepCombat(state, idle, 1 / 120, rng, cfg).state
    expect(state.score).toBeGreaterThanOrEqual(0)
    const hp = state.asteroids.reduce((s, a) => s + a.hp, 0)
    expect(hp < asteroid.hp || state.asteroids.length !== 1).toBe(true)
  })
})
