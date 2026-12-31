import { describe, it, expect } from 'vitest'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { makeBoss } from '../../src/script/core/enemies.js'
import { stepCombat } from '../../src/script/core/simulation.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'

const ship = (over = {}) => ({
  pos: { x: 480, y: 360 },
  vel: { x: 0, y: 0 },
  angle: 0,
  stats: GameConfig.ship.stats,
  hp: 3,
  maxHp: 3,
  invulnerableFor: 0,
  fireCooldown: 0,
  dashTimer: 0,
  dashCooldown: 0,
  dashDir: { x: 0, y: 0 },
  ...over,
})

const proj = (over = {}) => ({
  pos: { x: 100, y: 100 },
  vel: { x: 100, y: 0 },
  damage: 1,
  traveled: 0,
  range: 500,
  piercingLeft: 0,
  bouncesLeft: 0,
  owner: 'ship',
  ...over,
})

const enemy = (id, kind, x, y, hp = 2) => ({ id, kind, pos: { x, y }, vel: { x: 0, y: 0 }, hp, fireCooldown: 0 })

const state = (over = {}) => ({
  ship: ship(),
  asteroids: [],
  enemies: [],
  boss: null,
  projectiles: [],
  score: 0,
  phase: 'playing',
  nextId: 100,
  ...over,
})

const run = (s) => resolveCollisions(s, detectCollisions(s), createRng(1))

describe('projetil da nave contra inimigo', () => {
  it('tira hp sem destruir e remove o projetil', () => {
    const { state: s, events } = run(state({ enemies: [enemy(1, 'hunter', 100, 100)], projectiles: [proj()] }))
    expect(s.enemies[0].hp).toBe(1)
    expect(s.projectiles).toEqual([])
    expect(events).toEqual([])
  })

  it('destroi, soma pontos do tipo e emite explosion com source enemy', () => {
    const { state: s, events } = run(state({ enemies: [enemy(1, 'shooter', 100, 100, 1)], projectiles: [proj()] }))
    expect(s.enemies).toEqual([])
    expect(s.score).toBe(GameConfig.score.shooter)
    expect(events).toEqual([{ type: 'explosion', at: { x: 100, y: 100 }, source: 'enemy' }])
  })

  it('atravessa guardando o id do alvo e nao acerta duas vezes', () => {
    const s0 = state({ enemies: [enemy(1, 'hunter', 100, 100)], projectiles: [proj({ piercingLeft: 1 })] })
    const { state: s } = run(s0)
    expect(s.projectiles[0].piercingLeft).toBe(0)
    expect(s.projectiles[0].hitIds).toEqual([1])
    expect(detectCollisions(s)).toEqual([])
  })

  it('rebate quando ha rebatidas', () => {
    const { state: s } = run(state({ enemies: [enemy(1, 'hunter', 100, 100)], projectiles: [proj({ bouncesLeft: 2 })] }))
    expect(s.projectiles[0].bouncesLeft).toBe(1)
  })

  it('projetil inimigo nao acerta inimigo', () => {
    const s0 = state({ enemies: [enemy(1, 'hunter', 100, 100)], projectiles: [proj({ owner: 'enemy' })] })
    expect(detectCollisions(s0)).toEqual([])
  })
})

describe('projetil da nave contra chefe', () => {
  const bossAt = (profile, x, y) => makeBoss(50, profile, { x, y })
  const cfgB = GameConfig.bosses

  it('tira hp do chefe', () => {
    const { state: s } = run(state({ boss: bossAt('scouterMaster', 100, 100), projectiles: [proj({ damage: 3 })] }))
    expect(s.boss.hp).toBe(cfgB.scouterMaster.hp - 3)
    expect(s.projectiles).toEqual([])
  })

  it.each(['eliteHunter', 'scouterMaster'])('ao zerar o hp (%s): remove, pontua e emite explosion e bossDefeated', (profile) => {
    const b = { ...bossAt(profile, 100, 100), hp: 1 }
    const { state: s, events } = run(state({ boss: b, projectiles: [proj()] }))
    expect(s.boss).toBeNull()
    expect(s.score).toBe(GameConfig.score[cfgB[profile].tier])
    expect(events).toEqual([
      { type: 'explosion', at: { x: 100, y: 100 }, source: 'boss' },
      { type: 'bossDefeated', profile, tier: cfgB[profile].tier },
    ])
  })

  it('atravessa o chefe uma vez so', () => {
    const s0 = state({ boss: bossAt('scouterMaster', 100, 100), projectiles: [proj({ piercingLeft: 2 })] })
    const { state: s } = run(s0)
    expect(s.projectiles[0].hitIds).toEqual([50])
    expect(detectCollisions(s)).toEqual([])
  })
})

describe('nave contra inimigo e chefe', () => {
  it('inimigo causa dano de contato, liga invulnerabilidade e continua vivo', () => {
    const { state: s, events } = run(state({ enemies: [enemy(1, 'hunter', 480, 360)] }))
    expect(s.ship.hp).toBe(3 - GameConfig.collision.enemyContactDamage)
    expect(s.ship.invulnerableFor).toBe(GameConfig.ship.invulnerableDuration)
    expect(s.enemies).toHaveLength(1)
    expect(events).toEqual([{ type: 'shipDamaged' }])
  })

  it('chefe causa o dano de contato do perfil', () => {
    const b = makeBoss(50, 'scouterMaster', { x: 480, y: 360 })
    const { state: s } = run(state({ boss: b }))
    expect(s.ship.hp).toBe(3 - GameConfig.bosses.scouterMaster.contactDamage)
    expect(s.boss).not.toBeNull()
  })

  it('invulneravel nao sofre dano', () => {
    const { state: s } = run(state({ ship: ship({ invulnerableFor: 1 }), enemies: [enemy(1, 'hunter', 480, 360)] }))
    expect(s.ship.hp).toBe(3)
  })

  it('projetil inimigo usa o dano do proprio projetil', () => {
    const { state: s } = run(state({ projectiles: [proj({ owner: 'enemy', pos: { x: 480, y: 360 }, damage: 2 })] }))
    expect(s.ship.hp).toBe(1)
  })
})

describe('stepCombat com inimigos e chefe', () => {
  it('move o cacador em direcao a nave e o atirador solta projetil inimigo', () => {
    const shooter = { ...enemy(2, 'shooter', 480 - 300, 360), fireCooldown: 0 }
    const s0 = state({ enemies: [enemy(1, 'hunter', 100, 360), shooter] })
    const { state: s } = stepCombat(s0, { turn: 0, thrust: false, fire: false, dash: false }, 1 / 120, createRng(1))
    expect(s.enemies[0].pos.x).toBeGreaterThan(100)
    expect(s.projectiles.filter((p) => p.owner === 'enemy')).toHaveLength(1)
  })

  it('o chefe se move e atira', () => {
    const b = { ...makeBoss(9, 'scouterMaster', { x: 480, y: 360 }), hp: 30, stage: 2, phase: 'idle', fireCooldown: 0, pos: { x: 480, y: 360 } }
    const { state: s } = stepCombat(state({ boss: b }), { turn: 0, thrust: false, fire: false, dash: false }, 1 / 120, createRng(1))
    expect(s.projectiles).toHaveLength(GameConfig.bosses.scouterMaster.corners.fanCount)
    expect(s.projectiles.every((p) => p.owner === 'enemy')).toBe(true)
  })

  it('estado sem o campo boss continua funcionando', () => {
    const { boss, ...semBoss } = state()
    const { state: s } = stepCombat(semBoss, { turn: 0, thrust: false, fire: false, dash: false }, 1 / 120, createRng(1))
    expect(s.boss).toBeNull()
  })
})
