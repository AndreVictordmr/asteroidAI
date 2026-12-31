import { describe, it, expect } from 'vitest'
import { stepShip } from '../../src/script/core/physics.js'
import { GameConfig } from '../../src/script/core/config.js'

const stats = GameConfig.ship.stats
const dt = GameConfig.time.fixedStep
// Arena grande, para o wrap não atrapalhar a medida da distância.
const cfg = { arena: { width: 100000, height: 100000 } }
const idle = { turn: 0, thrust: false, fire: false, dash: false }
const dash = { ...idle, dash: true }

function makeShip(over = {}) {
  return { pos: { x: 50000, y: 50000 }, vel: { x: 0, y: 0 }, angle: 0, stats, ...over }
}

/** Roda passos até o surto acabar e devolve a nave e a distância percorrida. */
function runDash(ship, stepDt) {
  let s = stepShip(ship, dash, cfg, stepDt)
  let dist = Math.hypot(s.pos.x - ship.pos.x, s.pos.y - ship.pos.y)
  let guard = 0
  while (s.dashTimer > 0 && guard++ < 100000) {
    const prev = s.pos
    s = stepShip(s, idle, cfg, stepDt)
    dist += Math.hypot(s.pos.x - prev.x, s.pos.y - prev.y)
  }
  return { ship: s, dist }
}

describe('Impulso (stepShip)', () => {
  it('inicia o surto na direção do ângulo com a velocidade de impulso', () => {
    const s = stepShip(makeShip({ angle: Math.PI / 2 }), dash, cfg, dt)
    const speed = stats.dashDistance / stats.dashDuration
    expect(s.vel.x).toBeCloseTo(0, 6)
    expect(s.vel.y).toBeCloseTo(speed, 6)
    expect(s.dashTimer).toBeCloseTo(stats.dashDuration - dt, 9)
    expect(s.dashCooldown).toBeCloseTo(stats.dashCooldownTime - dt, 9)
  })

  it('não limita a velocidade a maxSpeed durante o surto', () => {
    const s = stepShip(makeShip(), dash, cfg, dt)
    expect(Math.hypot(s.vel.x, s.vel.y)).toBeGreaterThan(stats.maxSpeed)
  })

  it('percorre exatamente dashDistance quando dt divide a duração', () => {
    const { dist } = runDash(makeShip(), dt)
    expect(dist).toBeCloseTo(stats.dashDistance, 6)
  })

  it('percorre exatamente dashDistance quando dt não divide a duração', () => {
    for (const stepDt of [0.07, 0.04, 0.0123, 0.2]) {
      const { dist } = runDash(makeShip({ angle: 1 }), stepDt)
      expect(dist).toBeCloseTo(stats.dashDistance, 6)
    }
  })

  it('mantém a direção do início do surto mesmo se a nave girar', () => {
    let s = stepShip(makeShip(), dash, cfg, dt)
    s = stepShip(s, { ...idle, turn: 1 }, cfg, dt)
    expect(s.vel.y).toBeCloseTo(0, 6)
    expect(s.vel.x).toBeGreaterThan(0)
  })

  it('ao fim do surto, limita a velocidade a maxSpeed', () => {
    const { ship } = runDash(makeShip(), dt)
    expect(ship.dashTimer).toBe(0)
    expect(Math.hypot(ship.vel.x, ship.vel.y)).toBeLessThanOrEqual(stats.maxSpeed + 1e-9)
  })

  it('ignora o comando durante o surto', () => {
    const a = stepShip(makeShip(), dash, cfg, dt)
    const b = stepShip(a, dash, cfg, dt)
    expect(b.dashCooldown).toBeCloseTo(stats.dashCooldownTime - 2 * dt, 9)
  })

  it('ignora o comando com recarga em andamento', () => {
    const s = stepShip(makeShip({ dashCooldown: 1 }), dash, cfg, dt)
    expect(s.dashTimer).toBe(0)
    expect(s.vel).toEqual({ x: 0, y: 0 })
    expect(s.dashCooldown).toBeCloseTo(1 - dt, 9)
  })

  it('a recarga diminui a cada passo e não fica negativa', () => {
    const s = stepShip(makeShip({ dashCooldown: dt / 2 }), idle, cfg, dt)
    expect(s.dashCooldown).toBe(0)
  })

  it('permite novo impulso quando a recarga termina', () => {
    const s = stepShip(makeShip({ dashCooldown: 0, dashTimer: 0 }), dash, cfg, dt)
    expect(s.dashTimer).toBeGreaterThan(0)
  })

  it('sem stats de impulso ou campos de impulso, não ocorre e não quebra', () => {
    const { dashDistance, dashDuration, dashCooldownTime, ...old } = stats
    const s = stepShip(makeShip({ stats: old }), dash, cfg, dt)
    expect(s.vel).toEqual({ x: 0, y: 0 })
    expect(s.dashTimer).toBe(0)
  })

  it('sem o comando, o comportamento normal continua (propulsão)', () => {
    const s = stepShip(makeShip(), { ...idle, thrust: true }, cfg, dt)
    expect(s.vel.x).toBeCloseTo(stats.accel * dt, 9)
  })
})
