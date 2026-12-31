import { describe, it, expect } from 'vitest'
import { stepEnemy, stepBoss, makeBoss } from '../../src/script/core/enemies.js'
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

describe('stepBoss', () => {
  const boss = (profile, over = {}) => ({ ...makeBoss(7, profile, { x: 100, y: 100 }, cfg), ...over })

  it('makeBoss usa o hp do perfil e o mini chefe e mais fraco', () => {
    expect(makeBoss(1, 'miniBoss', { x: 0, y: 0 }).hp).toBe(cfg.bosses.miniBoss.hp)
    expect(makeBoss(1, 'boss', { x: 0, y: 0 }).maxHp).toBe(cfg.bosses.boss.hp)
    expect(cfg.bosses.miniBoss.hp).toBeLessThan(cfg.bosses.boss.hp)
  })

  it('padrao 0 dispara um leque de fanCount projeteis centrado na nave', () => {
    const b = boss('boss', { pattern: 0, fireCooldown: 0, pos: { x: 100, y: 360 } })
    const { boss: next, shots } = stepBoss(b, ship, cfg, DT)
    expect(shots).toHaveLength(cfg.bosses.boss.fanCount)
    expect(shots.every((p) => p.owner === 'enemy')).toBe(true)
    const mid = shots[(shots.length - 1) / 2]
    expect(Math.atan2(mid.vel.y, mid.vel.x)).toBeCloseTo(0, 6)
    const first = shots[0]
    expect(Math.abs(Math.atan2(first.vel.y, first.vel.x))).toBeCloseTo(cfg.bosses.fan.spread / 2, 6)
    expect(next.fireCooldown).toBe(cfg.bosses.fan.fireInterval)
  })

  it('padrao 1 dispara um anel de ringCount projeteis em todas as direcoes', () => {
    const b = boss('miniBoss', { pattern: 1, fireCooldown: 0 })
    const { shots } = stepBoss(b, ship, cfg, DT)
    expect(shots).toHaveLength(cfg.bosses.miniBoss.ringCount)
    const angles = new Set(shots.map((p) => Math.atan2(p.vel.y, p.vel.x).toFixed(6)))
    expect(angles.size).toBe(shots.length)
  })

  it('nao dispara com recarga em andamento', () => {
    const { shots } = stepBoss(boss('boss', { fireCooldown: 0.3 }), ship, cfg, DT)
    expect(shots).toEqual([])
  })

  it('alterna leque e anel quando o tempo do padrao acaba', () => {
    const b = boss('boss', { pattern: 0, patternTimer: DT / 2, fireCooldown: 9 })
    const r1 = stepBoss(b, ship, cfg, DT)
    expect(r1.boss.pattern).toBe(1)
    expect(r1.boss.patternTimer).toBe(cfg.bosses.patternDuration)
    const r2 = stepBoss({ ...r1.boss, patternTimer: 0.001 }, ship, cfg, DT)
    expect(r2.boss.pattern).toBe(0)
  })

  it('anda em direcao a nave', () => {
    let b = boss('boss', { fireCooldown: 999 })
    const d0 = Math.hypot(ship.pos.x - b.pos.x, ship.pos.y - b.pos.y)
    for (let i = 0; i < 240; i++) b = stepBoss(b, ship, cfg, DT).boss
    expect(Math.hypot(ship.pos.x - b.pos.x, ship.pos.y - b.pos.y)).toBeLessThan(d0)
  })
})
