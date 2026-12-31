import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { syncGuards, stepGuards } from '../../src/script/core/drones.js'
import { addOrEvolve } from '../../src/script/core/build.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { createRng } from '../../src/script/core/rng.js'
import { combatState, combatShip, SHIP_POS } from '../helpers/combatArbs.js'

const g = cfg.drones.guard
const ship = { pos: { ...SHIP_POS }, angle: 0 }
const dt = 1 / 120
const near = { pos: { x: SHIP_POS.x + 60, y: SHIP_POS.y } }

describe('drone de proteção', () => {
  it('gira quando há alvo perto, depois entra em recarga e não gira de novo até acabar', () => {
    let guards = syncGuards([], 1, ship)
    guards = stepGuards(guards, ship, [near], cfg, dt)
    expect(guards[0].phase).toBe('spin')
    const steps = Math.ceil(g.activeTime / dt) + 1
    for (let i = 0; i < steps; i++) guards = stepGuards(guards, ship, [near], cfg, dt)
    expect(guards[0].phase).toBe('idle')
    expect(guards[0].timer).toBeGreaterThan(0)
    guards = stepGuards(guards, ship, [near], cfg, dt)
    expect(guards[0].phase).toBe('idle')
  })

  it('sem alvo perto fica em repouso', () => {
    const far = { pos: { x: SHIP_POS.x + g.trigger + 200, y: SHIP_POS.y } }
    const out = stepGuards(syncGuards([], 1, ship), ship, [far], cfg, dt)
    expect(out[0].phase).toBe('idle')
  })

  it('dá dano uma vez por alvo em cada giro', () => {
    const asteroid = { id: 7, pos: { x: SHIP_POS.x + g.spinRadius, y: SHIP_POS.y }, vel: { x: 0, y: 0 }, radius: 20, hp: 3, size: 'large' }
    const drone = { pos: { ...asteroid.pos }, fireCooldown: 0, kind: 'guard', phase: 'spin', timer: 1, spinAngle: 0, hitIds: [] }
    let s = combatState({ asteroids: [asteroid], drones: [drone] })
    for (let i = 0; i < 3; i++) {
      const r = resolveCollisions(s, detectCollisions(s, cfg), createRng(1), cfg)
      s = r.state
    }
    expect(s.asteroids.find((a) => a.id === 7).hp).toBe(3 - g.damage)
    expect(s.drones[0].hitIds).toContain(7)
  })

  it('ocupa o slot de Ajuda: bloqueia drone de tiro e escudo, e o contrário', () => {
    const model = cfg.models[0]
    const c = cfg.upgrades.catalog
    const ids = (b) => b.map((e) => e.id)
    expect(ids(addOrEvolve(addOrEvolve([], 'guardDrone', c, model), 'drones', c, model))).toEqual(['guardDrone'])
    expect(ids(addOrEvolve(addOrEvolve([], 'shield', c, model), 'guardDrone', c, model))).toEqual(['shield'])
  })

  it('o drone de tiro tem intervalo longo entre tiros', () => {
    expect(cfg.drones.fireInterval).toBeGreaterThanOrEqual(1.5)
  })
})
