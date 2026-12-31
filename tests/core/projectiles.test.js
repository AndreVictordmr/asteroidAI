import { describe, it, expect } from 'vitest'
import { fireShip, stepProjectile } from '../../src/script/core/physics.js'
import { GameConfig } from '../../src/script/core/config.js'

const dt = GameConfig.time.fixedStep
const fire = { turn: 0, thrust: false, fire: true }
const idle = { turn: 0, thrust: false, fire: false }

function makeShip(over = {}) {
  return {
    pos: { x: 100, y: 100 },
    vel: { x: 0, y: 0 },
    angle: 0,
    fireCooldown: 0,
    stats: GameConfig.ship.stats,
    ...over,
  }
}

describe('fireShip', () => {
  it('dispara na ponta da nave, na direção do ângulo', () => {
    const { ship, projectiles } = fireShip(makeShip({ angle: Math.PI / 2 }), fire, GameConfig, dt)
    expect(projectiles).toHaveLength(1)
    const [p] = projectiles
    const st = GameConfig.ship.stats
    expect(p.pos.x).toBeCloseTo(100)
    expect(p.pos.y).toBeCloseTo(100 + GameConfig.ship.radius)
    expect(p.vel.x).toBeCloseTo(0)
    expect(p.vel.y).toBeCloseTo(st.projectileSpeed)
    expect(p).toMatchObject({
      damage: st.projectileDamage,
      range: st.projectileRange,
      piercingLeft: st.piercing,
      traveled: 0,
      bouncesLeft: 0,
      owner: 'ship',
    })
    expect(ship.fireCooldown).toBe(st.fireInterval)
  })

  it('ignora o comando enquanto a recarga não terminou', () => {
    const { ship, projectiles } = fireShip(makeShip({ fireCooldown: 0.1 }), fire, GameConfig, dt)
    expect(projectiles).toEqual([])
    expect(ship.fireCooldown).toBeCloseTo(0.1 - dt)
  })

  it('a recarga diminui sem passar de zero e sem comando de disparo', () => {
    const { ship, projectiles } = fireShip(makeShip({ fireCooldown: 0.001 }), idle, GameConfig, dt)
    expect(projectiles).toEqual([])
    expect(ship.fireCooldown).toBe(0)
  })

  it('não dispara sem o comando, mesmo com a recarga pronta', () => {
    expect(fireShip(makeShip(), idle, GameConfig, dt).projectiles).toEqual([])
  })

  it('trata fireCooldown ausente como zero', () => {
    const ship = makeShip()
    delete ship.fireCooldown
    expect(fireShip(ship, fire, GameConfig, dt).projectiles).toHaveLength(1)
  })

  it('cria projectileCount projéteis em leque', () => {
    const stats = { ...GameConfig.ship.stats, projectileCount: 3 }
    const { projectiles } = fireShip(makeShip({ stats }), fire, GameConfig, dt)
    expect(projectiles).toHaveLength(3)
    const angles = projectiles.map((p) => Math.atan2(p.vel.y, p.vel.x))
    expect(angles[0]).toBeCloseTo(-GameConfig.ship.multiShotSpread / 2)
    expect(angles[1]).toBeCloseTo(0)
    expect(angles[2]).toBeCloseTo(GameConfig.ship.multiShotSpread / 2)
  })

  it('não altera a nave recebida', () => {
    const ship = makeShip()
    fireShip(ship, fire, GameConfig, dt)
    expect(ship.fireCooldown).toBe(0)
  })
})

describe('stepProjectile', () => {
  const proj = (over = {}) => ({
    pos: { x: 10, y: 10 },
    vel: { x: 100, y: 0 },
    damage: 1,
    traveled: 0,
    range: 50,
    piercingLeft: 0,
    bouncesLeft: 0,
    owner: 'ship',
    ...over,
  })

  it('avança e acumula a distância percorrida', () => {
    const p = stepProjectile(proj(), GameConfig, 0.1)
    expect(p.pos.x).toBeCloseTo(20)
    expect(p.traveled).toBeCloseTo(10)
  })

  it('remove ao chegar exatamente ao alcance', () => {
    expect(stepProjectile(proj({ traveled: 40 }), GameConfig, 0.1)).toBeNull()
  })

  it('mantém antes do alcance', () => {
    expect(stepProjectile(proj({ traveled: 39 }), GameConfig, 0.1)).not.toBeNull()
  })

  it('reposiciona na borda oposta (wrap)', () => {
    const w = GameConfig.arena.width
    const p = stepProjectile(proj({ pos: { x: w - 1, y: 10 }, range: 1000 }), GameConfig, 0.1)
    expect(p.pos.x).toBeCloseTo(9)
  })
})