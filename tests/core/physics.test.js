import { describe, it, expect } from 'vitest'
import { wrap } from '../../src/script/core/vec2.js'
import { stepShip } from '../../src/script/core/physics.js'
import { GameConfig } from '../../src/script/core/config.js'

const arena = { width: 100, height: 50 }
const dt = GameConfig.time.fixedStep

function makeShip(over = {}) {
  return {
    pos: { x: 50, y: 25 },
    vel: { x: 0, y: 0 },
    angle: 0,
    stats: GameConfig.ship.stats,
    ...over,
  }
}
const idle = { turn: 0, thrust: false, fire: false }

describe('wrap', () => {
  it('mantém pontos dentro da arena', () => {
    expect(wrap({ x: 10, y: 20 }, arena)).toEqual({ x: 10, y: 20 })
  })

  it('leva para a borda oposta', () => {
    expect(wrap({ x: 101, y: 51 }, arena)).toEqual({ x: 1, y: 1 })
    expect(wrap({ x: -1, y: -2 }, arena)).toEqual({ x: 99, y: 48 })
  })

  it('trata a borda direita como 0 e nunca devolve a largura', () => {
    expect(wrap({ x: 100, y: 50 }, arena)).toEqual({ x: 0, y: 0 })
    expect(wrap({ x: -1e-20, y: 0 }, arena).x).toBeLessThan(100)
  })
})

describe('stepShip', () => {
  it('gira no sentido pedido', () => {
    const s = stepShip(makeShip({ angle: 1 }), { ...idle, turn: 1 }, GameConfig, 0.1)
    expect(s.angle).toBeCloseTo(1 + GameConfig.ship.stats.angularSpeed * 0.1)
    const t = stepShip(makeShip({ angle: 1 }), { ...idle, turn: -1 }, GameConfig, 0.1)
    expect(t.angle).toBeCloseTo(1 - GameConfig.ship.stats.angularSpeed * 0.1)
  })

  it('mantém o ângulo em [0, 2π)', () => {
    const s = stepShip(makeShip({ angle: 0 }), { ...idle, turn: -1 }, GameConfig, 0.1)
    expect(s.angle).toBeGreaterThanOrEqual(0)
    expect(s.angle).toBeLessThan(Math.PI * 2)
  })

  it('acelera na direção apontada com propulsão', () => {
    const s = stepShip(makeShip({ angle: Math.PI / 2 }), { ...idle, thrust: true }, GameConfig, 0.1)
    expect(s.vel.x).toBeCloseTo(0)
    expect(s.vel.y).toBeCloseTo(GameConfig.ship.stats.accel * 0.1)
  })

  it('limita o módulo da velocidade', () => {
    const max = GameConfig.ship.stats.maxSpeed
    const s = stepShip(makeShip({ vel: { x: max, y: 0 } }), { ...idle, thrust: true }, GameConfig, 0.5)
    expect(Math.hypot(s.vel.x, s.vel.y)).toBeCloseTo(max)
  })

  it('aplica atrito sem propulsão, mantendo a direção', () => {
    const s = stepShip(makeShip({ vel: { x: 30, y: 40 } }), idle, GameConfig, 0.1)
    const k = 1 - GameConfig.ship.stats.friction * 0.1
    expect(s.vel.x).toBeCloseTo(30 * k)
    expect(s.vel.y).toBeCloseTo(40 * k)
  })

  it('o atrito nunca inverte a velocidade, mesmo com dt grande', () => {
    const s = stepShip(makeShip({ vel: { x: 30, y: 0 } }), idle, GameConfig, 100)
    expect(s.vel.x).toBe(0)
  })

  it('move a nave e faz wrap preservando a velocidade', () => {
    const ship = makeShip({ pos: { x: 99, y: 25 }, vel: { x: 120, y: 0 } })
    const s = stepShip(ship, { ...idle, thrust: false }, { arena }, 0.1)
    expect(s.pos.x).toBeGreaterThanOrEqual(0)
    expect(s.pos.x).toBeLessThan(100)
    expect(s.pos.x).toBeLessThan(50)
    expect(s.vel.x).toBeGreaterThan(100)
  })

  it('não altera a nave recebida e preserva campos extras', () => {
    const ship = makeShip({ hp: 3 })
    const s = stepShip(ship, { ...idle, thrust: true }, GameConfig, dt)
    expect(s).not.toBe(ship)
    expect(ship.vel).toEqual({ x: 0, y: 0 })
    expect(s.hp).toBe(3)
  })
})