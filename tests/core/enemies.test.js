import { describe, it, expect } from 'vitest'
import { stepEnemy } from '../../src/script/core/enemies.js'
import { GameConfig } from '../../src/script/core/config.js'

const cfg = GameConfig
const DT = 1 / 120
const ship = { pos: { x: 480, y: 360 } }

const enemy = (kind, over = {}) => ({
  id: 1,
  kind,
  pos: { x: 100, y: 360 },
  vel: { x: 0, y: 0 },
  hp: 2,
  fireCooldown: 0,
  ...over,
})

describe('stepEnemy: cacador', () => {
  it('acelera em direcao a nave e nunca atira', () => {
    let e = enemy('hunter')
    let shots = 0
    for (let i = 0; i < 240; i++) {
      const r = stepEnemy(e, ship, cfg, DT)
      e = r.enemy
      shots += r.shots.length
    }
    expect(e.pos.x).toBeGreaterThan(100)
    expect(shots).toBe(0)
  })

  it('nao passa da velocidade maxima, e speedFactor a multiplica', () => {
    let e = enemy('hunter', { speedFactor: 2 })
    for (let i = 0; i < 200; i++) e = stepEnemy(e, ship, cfg, DT).enemy
    expect(Math.hypot(e.vel.x, e.vel.y)).toBeCloseTo(cfg.enemies.hunter.speed * 2, 6)
  })

  it('persegue pelo caminho mais curto, atravessando a borda', () => {
    const e = enemy('hunter', { pos: { x: 10, y: 360 } })
    const r = stepEnemy(e, { pos: { x: 950, y: 360 } }, cfg, DT)
    expect(r.enemy.vel.x).toBeLessThan(0)
  })
})

describe('stepEnemy: atirador', () => {
  const s = cfg.enemies.shooter

  it('dispara na direcao da nave quando ela esta no alcance e a recarga terminou', () => {
    const e = enemy('shooter', { pos: { x: 480 - 300, y: 360 } })
    const { enemy: next, shots } = stepEnemy(e, ship, cfg, DT)
    expect(shots).toHaveLength(1)
    expect(shots[0].owner).toBe('enemy')
    expect(shots[0].vel.x).toBeCloseTo(s.projectileSpeed, 6)
    expect(shots[0].vel.y).toBeCloseTo(0, 6)
    expect(shots[0].range).toBe(s.projectileRange)
    expect(next.fireCooldown).toBe(s.fireInterval)
  })

  it('nao dispara com recarga em andamento e a recarga diminui', () => {
    const e = enemy('shooter', { pos: { x: 180, y: 360 }, fireCooldown: 0.5 })
    const { enemy: next, shots } = stepEnemy(e, ship, cfg, DT)
    expect(shots).toEqual([])
    expect(next.fireCooldown).toBeCloseTo(0.5 - DT, 9)
  })

  it('nao dispara com a nave fora do alcance', () => {
    const e = enemy('shooter', { pos: { x: 480 - s.range - 50, y: 360 } })
    expect(stepEnemy(e, ship, cfg, DT).shots).toEqual([])
  })

  it('se aproxima quando longe e se afasta quando perto', () => {
    const far = stepEnemy(enemy('shooter', { pos: { x: 480 - 400, y: 360 }, fireCooldown: 9 }), ship, cfg, DT)
    expect(far.enemy.vel.x).toBeGreaterThan(0)
    const near = stepEnemy(enemy('shooter', { pos: { x: 480 - 100, y: 360 }, fireCooldown: 9 }), ship, cfg, DT)
    expect(near.enemy.vel.x).toBeLessThan(0)
  })

  it('mantem distancia: fica parado dentro da tolerancia', () => {
    const e = enemy('shooter', { pos: { x: 480 - s.preferredDistance, y: 360 }, fireCooldown: 9 })
    const r = stepEnemy(e, ship, cfg, DT)
    expect(r.enemy.vel).toEqual({ x: 0, y: 0 })
  })
})
