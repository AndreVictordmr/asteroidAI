import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { fireShip } from '../../src/script/core/physics.js'
import { createRng } from '../../src/script/core/rng.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { combatShip, combatState, SHIP_POS } from '../helpers/combatArbs.js'

const cfg = GameConfig
const shieldStats = (over = {}) => ({ ...cfg.ship.stats, shieldRechargeTime: 6, ...over })
const rng = () => createRng(7)

/** Asteroide pequeno em cima da nave. */
const onShip = (id = 1) => makeAsteroid(id, 'small', { ...SHIP_POS }, { x: 0, y: 0 })

function resolve(state) {
  return resolveCollisions(state, detectCollisions(state, cfg), rng(), cfg)
}

describe('escudo de impacto (22.7, 22.8)', () => {
  it('pronto: absorve o dano, inicia a recarga e dá invulnerabilidade', () => {
    const state = combatState({ ship: combatShip({ stats: shieldStats(), shieldCooldown: 0 }), asteroids: [onShip()] })
    const { state: out, events } = resolve(state)
    expect(out.ship.hp).toBe(state.ship.hp)
    expect(out.ship.shieldCooldown).toBe(6)
    expect(out.ship.invulnerableFor).toBe(cfg.ship.invulnerableDuration)
    expect(events.map((e) => e.type)).toEqual(['shieldAbsorbed'])
  })

  it('campo shieldCooldown ausente conta como pronto', () => {
    const state = combatState({ ship: combatShip({ stats: shieldStats() }), asteroids: [onShip()] })
    expect(resolve(state).state.ship.hp).toBe(state.ship.hp)
  })

  it('em recarga: o dano é normal', () => {
    const state = combatState({ ship: combatShip({ stats: shieldStats(), shieldCooldown: 2 }), asteroids: [onShip()] })
    const { state: out, events } = resolve(state)
    expect(out.ship.hp).toBe(state.ship.hp - cfg.collision.asteroidDamage)
    expect(out.ship.shieldCooldown).toBe(2)
    expect(events.map((e) => e.type)).toEqual(['shipDamaged'])
  })

  it('sem shieldRechargeTime nada muda: o dano é normal', () => {
    const state = combatState({ asteroids: [onShip()] })
    expect(resolve(state).state.ship.hp).toBe(state.ship.hp - cfg.collision.asteroidDamage)
  })

  it('nave invulnerável não gasta o escudo', () => {
    const state = combatState({
      ship: combatShip({ stats: shieldStats(), invulnerableFor: 1, shieldCooldown: 0 }),
      asteroids: [onShip()],
    })
    expect(resolve(state).state.ship.shieldCooldown).toBe(0)
  })

  it('o stepCombat reduz a recarga com o tempo, sem passar de zero', () => {
    let state = combatState({ ship: combatShip({ stats: shieldStats(), shieldCooldown: 0.02 }) })
    state = stepCombat(state, { turn: 0, thrust: false, fire: false }, 0.01, rng(), cfg).state
    expect(state.ship.shieldCooldown).toBeCloseTo(0.01)
    state = stepCombat(state, { turn: 0, thrust: false, fire: false }, 0.05, rng(), cfg).state
    expect(state.ship.shieldCooldown).toBe(0)
  })

  it('o mesmo contato não fura o escudo no passo seguinte', () => {
    let state = combatState({ ship: combatShip({ stats: shieldStats() }), asteroids: [onShip()] })
    for (let i = 0; i < 10; i++) {
      state = stepCombat(state, { turn: 0, thrust: false, fire: false }, 1 / 120, rng(), cfg).state
    }
    expect(state.ship.hp).toBe(cfg.ship.startHp)
  })
})

describe('adjetivos do escudo (22.9)', () => {
  const enemyShot = {
    pos: { ...SHIP_POS },
    vel: { x: 100, y: -40 },
    damage: 1,
    traveled: 5,
    range: 500,
    piercingLeft: 0,
    bouncesLeft: 0,
    owner: 'enemy',
  }

  it('refletor: o projétil inimigo vira projétil da nave com direção invertida', () => {
    const state = combatState({
      ship: combatShip({ stats: shieldStats({ shieldReflect: 1 }) }),
      projectiles: [enemyShot],
    })
    const { state: out } = resolve(state)
    expect(out.ship.hp).toBe(state.ship.hp)
    expect(out.projectiles).toHaveLength(1)
    expect(out.projectiles[0]).toMatchObject({ owner: 'ship', vel: { x: -100, y: 40 }, traveled: 0 })
  })

  it('sem refletor, o projétil inimigo some', () => {
    const state = combatState({ ship: combatShip({ stats: shieldStats() }), projectiles: [enemyShot] })
    expect(resolve(state).state.projectiles).toEqual([])
  })

  it('de dano: fere alvos dentro do raio e poupa os de fora', () => {
    const stats = shieldStats({ shieldBlastDamage: 1, shieldBlastRadius: 100 })
    const inside = makeAsteroid(2, 'medium', { x: SHIP_POS.x + 60, y: SHIP_POS.y }, { x: 0, y: 0 })
    const outside = makeAsteroid(3, 'medium', { x: SHIP_POS.x + 300, y: SHIP_POS.y }, { x: 0, y: 0 })
    const enemy = { id: 4, kind: 'hunter', pos: { x: SHIP_POS.x, y: SHIP_POS.y - 80 }, vel: { x: 0, y: 0 }, hp: 5, fireCooldown: 0 }
    const state = combatState({
      ship: combatShip({ stats }),
      asteroids: [onShip(1), inside, outside],
      enemies: [enemy],
    })
    const { state: out } = resolve(state)
    expect(out.ship.hp).toBe(state.ship.hp)
    const byId = (id) => out.asteroids.find((a) => a.id === id)
    expect(byId(2).hp).toBe(inside.hp - 1)
    expect(byId(3).hp).toBe(outside.hp)
    expect(out.enemies[0].hp).toBe(4)
  })

  it('de dano: o alvo que zera o hp some, soma pontos e gera fragmentos', () => {
    const stats = shieldStats({ shieldBlastDamage: 5, shieldBlastRadius: 100 })
    const state = combatState({ ship: combatShip({ stats }), asteroids: [onShip(1), makeAsteroid(2, 'medium', { x: SHIP_POS.x + 60, y: SHIP_POS.y }, { x: 0, y: 0 })] })
    const { state: out, events } = resolve(state)
    expect(out.asteroids.some((a) => a.id === 2)).toBe(false)
    expect(out.asteroids.filter((a) => a.size === 'small').length).toBeGreaterThanOrEqual(2)
    expect(out.score).toBeGreaterThan(0)
    expect(events.some((e) => e.type === 'explosion')).toBe(true)
  })
})

describe('fireShip e rebatida', () => {
  it('usa stats.projectileBounces em bouncesLeft', () => {
    const ship = combatShip({ stats: { ...cfg.ship.stats, projectileBounces: 2 }, fireCooldown: 0 })
    const { projectiles } = fireShip(ship, { turn: 0, thrust: false, fire: true }, cfg, 1 / 120)
    expect(projectiles[0].bouncesLeft).toBe(2)
  })

  it('sem o campo, bouncesLeft vale 0', () => {
    const { projectileBounces, ...rest } = cfg.ship.stats
    const ship = combatShip({ stats: rest, fireCooldown: 0 })
    const { projectiles } = fireShip(ship, { turn: 0, thrust: false, fire: true }, cfg, 1 / 120)
    expect(projectiles[0].bouncesLeft).toBe(0)
  })
})
