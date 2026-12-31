import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { stepShip } from '../../src/script/core/physics.js'
import { createRng } from '../../src/script/core/rng.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { combatShip, combatState, SHIP_POS } from '../helpers/combatArbs.js'

const cfg = GameConfig
const dt = cfg.time.fixedStep
const idle = { turn: 0, thrust: false, fire: false, dash: false }
const resolve = (state) => resolveCollisions(state, detectCollisions(state, cfg), createRng(7), cfg)
const onShip = (id = 1, size = 'small') => makeAsteroid(id, size, { ...SHIP_POS }, { x: 0, y: 0 })
const stats = (over) => ({ ...cfg.ship.stats, ...over })

describe('escudo de dimensão (22.16)', () => {
  const phaseStats = stats({ shieldRechargeTime: 6, shieldPhaseTime: 2 })

  it('absorve o impacto, pisca por shieldPhaseTime e a recarga ganha o bônus', () => {
    const state = combatState({ ship: combatShip({ stats: phaseStats, shieldCooldown: 0 }), asteroids: [onShip()] })
    const { state: out, events } = resolve(state)
    expect(out.ship.hp).toBe(state.ship.hp)
    expect(out.ship.invulnerableFor).toBe(2)
    expect(out.ship.shieldCooldown).toBe(6 + cfg.shield.phaseRechargeBonus)
    expect(events.map((e) => e.type)).toEqual(['shieldAbsorbed'])
  })

  it('durante a dimensão não há dano nem novo escudo gasto', () => {
    const state = combatState({ ship: combatShip({ stats: phaseStats, shieldCooldown: 0 }), asteroids: [onShip()] })
    const once = resolve(state).state
    const twice = resolve(once).state
    expect(twice.ship.hp).toBe(state.ship.hp)
    expect(twice.ship.shieldCooldown).toBe(once.ship.shieldCooldown)
  })

  it('em recarga, o dano é normal', () => {
    const state = combatState({ ship: combatShip({ stats: phaseStats, shieldCooldown: 3 }), asteroids: [onShip()] })
    expect(resolve(state).state.ship.hp).toBe(state.ship.hp - cfg.collision.asteroidDamage)
  })

  it('sem shieldPhaseTime o escudo comum segue igual', () => {
    const state = combatState({ ship: combatShip({ stats: stats({ shieldRechargeTime: 6 }), shieldCooldown: 0 }), asteroids: [onShip()] })
    const out = resolve(state).state
    expect(out.ship.shieldCooldown).toBe(6)
    expect(out.ship.invulnerableFor).toBe(cfg.ship.invulnerableDuration)
  })
})

describe('Impulso com dano (22.17)', () => {
  const dmgStats = stats({ dashContactDamage: 2 })
  const dashing = (over = {}) => combatShip({ stats: dmgStats, dashTimer: 0.1, ...over })

  it('fere o asteroide tocado durante o surto', () => {
    const state = combatState({ ship: dashing(), asteroids: [onShip(1, 'large')] })
    const out = resolve(state).state
    expect(out.asteroids.find((a) => a.id === 1).hp).toBe(cfg.asteroids.large.hp - 2)
    expect(out.ship.dashHitIds).toEqual([1])
  })

  it('uma vez por alvo por Impulso', () => {
    const state = combatState({ ship: dashing(), asteroids: [onShip(1, 'large')] })
    const once = resolve(state).state
    const twice = resolve(once).state
    expect(twice.asteroids.find((a) => a.id === 1).hp).toBe(once.asteroids.find((a) => a.id === 1).hp)
  })

  it('um novo surto zera a lista de alvos', () => {
    const ship = stepShip(dashing({ dashTimer: 0, dashCooldown: 0, dashHitIds: [1] }), { ...idle, dash: true }, cfg, dt)
    expect(ship.dashHitIds).toEqual([])
  })

  it('fora do surto ou sem a modificação não causa dano', () => {
    const asteroid = onShip(1, 'large')
    const rest = resolve(combatState({ ship: dashing({ dashTimer: 0 }), asteroids: [asteroid] })).state
    expect(rest.asteroids[0].hp).toBe(cfg.asteroids.large.hp)
    const plain = resolve(combatState({ ship: combatShip({ dashTimer: 0.1 }), asteroids: [asteroid] })).state
    expect(plain.asteroids[0].hp).toBe(cfg.asteroids.large.hp)
  })

  it('destruir o alvo soma pontos e emite explosão', () => {
    const state = combatState({ ship: dashing(), asteroids: [onShip(1, 'small')] })
    const { state: out, events } = resolve(state)
    expect(out.score).toBeGreaterThan(state.score)
    expect(events.some((e) => e.type === 'explosion')).toBe(true)
  })
})

describe('Impulso fantasma (22.17)', () => {
  const ghostStats = stats({ dashGhost: 1 })
  const dash = { ...idle, dash: true }
  const ship = (over) => ({ pos: { ...SHIP_POS }, vel: { x: 0, y: 0 }, angle: 0, stats: ghostStats, invulnerableFor: 0, ...over })

  it('a recarga do Impulso sobe pelo bônus', () => {
    const s = stepShip(ship(), dash, cfg, dt)
    expect(s.dashCooldown).toBeCloseTo(ghostStats.dashCooldownTime + cfg.dash.ghostCooldownBonus - dt, 9)
    const plain = stepShip(ship({ stats: cfg.ship.stats }), dash, cfg, dt)
    expect(plain.dashCooldown).toBeCloseTo(cfg.ship.stats.dashCooldownTime - dt, 9)
  })

  it('fica invulnerável durante todo o surto', () => {
    let s = stepShip(ship(), dash, cfg, dt)
    expect(s.invulnerableFor).toBeGreaterThanOrEqual(stats().dashDuration)
    expect(s.dashTimer).toBeGreaterThan(0)
  })

  it('o impacto durante o surto não causa dano nem gasta escudo', () => {
    const state = combatState({
      ship: combatShip({ stats: stats({ dashGhost: 1, shieldRechargeTime: 6 }), dashTimer: 0.1, invulnerableFor: 0, shieldCooldown: 0 }),
      asteroids: [onShip()],
    })
    const out = resolve(state).state
    expect(out.ship.hp).toBe(state.ship.hp)
    expect(out.ship.shieldCooldown).toBe(0)
  })

  it('sem o fantasma, o impacto no surto causa dano', () => {
    const state = combatState({ ship: combatShip({ dashTimer: 0.1, invulnerableFor: 0 }), asteroids: [onShip()] })
    expect(resolve(state).state.ship.hp).toBe(state.ship.hp - cfg.collision.asteroidDamage)
  })
})