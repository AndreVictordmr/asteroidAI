import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { fireShip } from '../../src/script/core/physics.js'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { addOrEvolve, computeStats, isExclusiveBlocked } from '../../src/script/core/build.js'
import { createShip } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { combatShip, combatState, SHIP_POS } from '../helpers/combatArbs.js'

const cfg = GameConfig
const catalog = cfg.upgrades.catalog
const [standard, interceptor, bulwark] = cfg.models
const FIRE = { turn: 0, thrust: false, fire: true }
const IDLE = { turn: 0, thrust: false, fire: false }
const DT = cfg.time.fixedStep

const heatShip = (stats = {}, over = {}) => ({
  pos: { ...SHIP_POS },
  vel: { x: 0, y: 0 },
  angle: 0,
  stats: { ...cfg.ship.stats, fireInterval: 0, ...stats },
  fireCooldown: 0,
  ...over,
})

describe('superaquecimento (2.6 a 2.8)', () => {
  it('cada disparo soma heatPerShot ao calor', () => {
    const { ship } = fireShip(heatShip({ heatPerShot: 2 }), FIRE, cfg, DT)
    expect(ship.heat).toBe(2)
    expect(ship.overheatTimer).toBe(0)
  })

  it('ao atingir heatCapacity a arma trava por overheatTime', () => {
    const { ship, projectiles } = fireShip(heatShip({ heatCapacity: 3, heatPerShot: 1 }, { heat: 2 }), FIRE, cfg, DT)
    expect(projectiles).toHaveLength(1)
    expect(ship.overheatTimer).toBe(cfg.ship.stats.overheatTime)
  })

  it('travada: ignora o disparo e o bloqueio diminui por dt, sem ficar negativo', () => {
    let ship = heatShip({ heatCapacity: 3 }, { heat: 3, overheatTimer: 0.5 })
    const a = fireShip(ship, FIRE, cfg, 0.2)
    expect(a.projectiles).toEqual([])
    expect(a.ship.overheatTimer).toBeCloseTo(0.3)
    expect(a.ship.heat).toBe(3)
    const b = fireShip(a.ship, FIRE, cfg, 5)
    expect(b.projectiles).toEqual([])
    expect(b.ship.overheatTimer).toBe(0)
  })

  it('ao fim do bloqueio o calor volta a zero e a arma dispara de novo', () => {
    const locked = heatShip({ heatCapacity: 3 }, { heat: 3, overheatTimer: 0.1 })
    const { ship } = fireShip(locked, FIRE, cfg, 0.1)
    expect(ship.heat).toBe(0)
    expect(fireShip(ship, FIRE, cfg, DT).projectiles).toHaveLength(1)
  })

  it('sem disparar o calor cai por heatDecay e nunca fica negativo', () => {
    const s = heatShip({ heatCapacity: 12, heatDecay: 6 }, { heat: 3 })
    const a = fireShip(s, IDLE, cfg, 0.25)
    expect(a.ship.heat).toBeCloseTo(1.5)
    expect(fireShip(a.ship, IDLE, cfg, 10).ship.heat).toBe(0)
  })

  it('sem heatCapacity (ou 0) nao ha superaquecimento nem campos de calor', () => {
    for (const stats of [{}, { heatCapacity: 0, heatPerShot: 1 }]) {
      let ship = heatShip({ ...stats })
      delete ship.stats.heatCapacity
      if (stats.heatCapacity === 0) ship.stats.heatCapacity = 0
      for (let i = 0; i < 50; i++) {
        const r = fireShip(ship, FIRE, cfg, DT)
        expect(r.projectiles).toHaveLength(1)
        ship = r.ship
      }
      expect(ship.heat).toBeUndefined()
      expect(ship.overheatTimer).toBeUndefined()
    }
  })

  it('tiro base: 12 disparos seguidos travam a arma por 1 s', () => {
    expect(cfg.ship.stats).toMatchObject({ heatPerShot: 1, heatCapacity: 12, heatDecay: 6, overheatTime: 1 })
    let ship = createShip(standard, cfg)
    let shots = 0
    for (let i = 0; i < 12; i++) {
      const r = fireShip({ ...ship, fireCooldown: 0 }, FIRE, cfg, DT)
      shots += r.projectiles.length
      ship = r.ship
    }
    expect(shots).toBe(12)
    expect(ship.overheatTimer).toBe(1)
    expect(fireShip({ ...ship, fireCooldown: 0 }, FIRE, cfg, DT).projectiles).toEqual([])
  })

  it('createShip comeca sem calor', () => {
    const ship = createShip(standard, cfg)
    expect(ship.heat).toBe(0)
    expect(ship.overheatTimer).toBe(0)
  })
})

describe('cinco raridades e catalogo (6.9)', () => {
  const rarity = (id) => catalog.find((u) => u.id === id)?.rarity
  it('distribui as raridades do pedido', () => {
    const expected = {
      common: ['shotDamage', 'fireRate', 'speed', 'friction', 'dashDistance', 'dashCooldown', 'bounceCount', 'sustainHp', 'shieldRecharge', 'multiShot', 'shotRange'],
      uncommon: ['pierce', 'nimble', 'sustain', 'shieldBlastPower', 'droneCount'],
      rare: ['bounce', 'drones', 'shield', 'shieldReflect', 'machineGun', 'sphere'],
      epic: ['multiShotEpic', 'shieldBlast'],
      legendary: [],
    }
    for (const [r, ids] of Object.entries(expected)) for (const id of ids) expect(rarity(id), id).toBe(r)
    expect(catalog.every((u) => u.rarity in expected)).toBe(true)
  })
})

describe('tiro multiplo (22.3)', () => {
  it('comum da 2 projeteis; epico da 5; os dois juntos respeitam o teto de 5', () => {
    expect(computeStats(standard, [{ id: 'multiShot', level: 1 }]).projectileCount).toBe(2)
    expect(computeStats(standard, [{ id: 'multiShotEpic', level: 1 }]).projectileCount).toBe(5)
    const both = [{ id: 'multiShot', level: 1 }, { id: 'multiShotEpic', level: 1 }]
    for (const m of cfg.models) expect(computeStats(m, both, catalog).projectileCount).toBe(5)
  })
})

describe('metralhadora e esfera (22.3, 22.13)', () => {
  const mg = [{ id: 'machineGun', level: 1 }]
  const sp = [{ id: 'sphere', level: 1 }]

  it('metralhadora: intervalo menor, dano menor, mais calor, trava 1,5 s', () => {
    const s = computeStats(standard, mg)
    expect(s).toMatchObject({ fireInterval: 0.08, projectileDamage: 0.6, heatCapacity: 30, overheatTime: 1.5 })
  })

  it('metralhadora baixa o teto de dano em 2 e o piso do intervalo em 0,04', () => {
    const withDamage = [...mg, { id: 'shotDamage', level: 5 }]
    expect(computeStats(standard, withDamage).projectileDamage).toBe(4) // teto 6 - 2
    expect(computeStats(standard, [...mg, { id: 'fireRate', level: 5 }]).fireInterval).toBeCloseTo(0.06) // piso 0,1 - 0,04
    expect(computeStats(standard, [{ id: 'shotDamage', level: 5 }]).projectileDamage).toBe(6) // sem a modificacao
  })

  it('esfera: lenta, calor pequeno, o maior superaquecimento, explosao', () => {
    const s = computeStats(standard, sp)
    expect(s).toMatchObject({ fireInterval: 0.7, heatCapacity: 3, overheatTime: 2, projectileBlastDamage: 4, projectileBlastRadius: 50 })
    expect(s.overheatTime).toBeGreaterThan(computeStats(standard, mg).overheatTime)
    expect(s.overheatTime).toBeGreaterThan(computeStats(standard, []).overheatTime)
  })

  it('a esfera realmente superaquece em ritmo continuo (o calor nao esfria rapido demais)', () => {
    let ship = createShip(standard, cfg, sp)
    let overheated = false
    for (let t = 0; t < 10 && !overheated; t += DT) {
      const r = fireShip(ship, FIRE, cfg, DT)
      ship = r.ship
      overheated = ship.overheatTimer > 0
    }
    expect(overheated).toBe(true)
  })

  it('computeStats: ordem base, set, step, teto (set seguido de step)', () => {
    const s = computeStats(standard, [...mg, { id: 'fireRate', level: 1 }])
    expect(s.fireInterval).toBeCloseTo(0.06) // 0,08 - 0,03 = 0,05, travado no piso 0,1 - 0,04
  })

  it('exclusivos: instalada uma, a outra e recusada (build igual)', () => {
    const withMg = addOrEvolve([], 'machineGun', catalog)
    expect(withMg).toEqual(mg)
    expect(addOrEvolve(withMg, 'sphere', catalog)).toBe(withMg)
    const withSp = addOrEvolve([], 'sphere', catalog)
    expect(addOrEvolve(withSp, 'machineGun', catalog)).toBe(withSp)
    expect(isExclusiveBlocked(withMg, catalog.find((u) => u.id === 'sphere'), catalog)).toBe(true)
    expect(isExclusiveBlocked([], catalog.find((u) => u.id === 'sphere'), catalog)).toBe(false)
    expect(isExclusiveBlocked(withMg, catalog.find((u) => u.id === 'machineGun'), catalog)).toBe(false)
  })

  it('o modelo bulwark mantem seu piso de intervalo (0,14 - 0,04)', () => {
    expect(computeStats(bulwark, mg).fireInterval).toBeCloseTo(0.1)
    expect(computeStats(interceptor, mg).projectileDamage).toBe(0.6)
  })

  it('fireShip da esfera cria projetil com blast e sem atravessar nem rebater', () => {
    const ship = createShip(standard, cfg, [...sp, { id: 'pierce', level: 1 }, { id: 'bounce', level: 1 }])
    const { projectiles } = fireShip(ship, FIRE, cfg, DT)
    expect(projectiles[0]).toMatchObject({ blastDamage: 4, blastRadius: 50, piercingLeft: 0, bouncesLeft: 0 })
  })

  it('tiro comum nao leva campos de explosao', () => {
    const { projectiles } = fireShip(createShip(standard, cfg), FIRE, cfg, DT)
    expect(projectiles[0].blastDamage).toBeUndefined()
  })
})

describe('explosao da esfera (22.3)', () => {
  const rng = () => createRng(3)
  const resolve = (state) => resolveCollisions(state, detectCollisions(state, cfg), rng(), cfg)
  const sphere = (pos, over = {}) => ({
    pos, vel: { x: 100, y: 0 }, damage: 1, traveled: 0, range: 400,
    piercingLeft: 2, bouncesLeft: 2, owner: 'ship', blastDamage: 2, blastRadius: 60, ...over,
  })
  const at = { x: 200, y: 200 }
  const far = { x: 700, y: 600 }

  it('o alvo atingido e os vizinhos no raio perdem blastDamage; o projetil some', () => {
    const hit = { ...makeAsteroid(1, 'large', { ...at }, { x: 0, y: 0 }), hp: 10 }
    const near = { ...makeAsteroid(2, 'small', { x: at.x + 60, y: at.y }, { x: 0, y: 0 }), hp: 10 }
    const out = { ...makeAsteroid(3, 'small', { x: at.x + 300, y: at.y }, { x: 0, y: 0 }), hp: 10 }
    const state = combatState({ ship: combatShip({ pos: far }), asteroids: [hit, near, out], projectiles: [sphere({ ...at })] })
    const r = resolve(state).state
    expect(r.projectiles).toEqual([])
    expect(r.asteroids.find((a) => a.id === 1).hp).toBe(8)
    expect(r.asteroids.find((a) => a.id === 2).hp).toBe(8)
    expect(r.asteroids.find((a) => a.id === 3).hp).toBe(10)
  })

  it('nao fere a nave, mesmo dentro do raio', () => {
    const hit = { ...makeAsteroid(1, 'small', { x: SHIP_POS.x + 60, y: SHIP_POS.y }, { x: 0, y: 0 }), hp: 10 }
    const state = combatState({ asteroids: [hit], projectiles: [sphere({ x: SHIP_POS.x + 60, y: SHIP_POS.y })] })
    const r = resolve(state)
    expect(r.state.ship.hp).toBe(state.ship.hp)
    expect(r.events.some((e) => e.type === 'shipDamaged')).toBe(false)
  })

  it('destruir pela explosao soma pontos e gera fragmentos', () => {
    const big = { ...makeAsteroid(1, 'large', { ...at }, { x: 0, y: 0 }), hp: 1 }
    const state = combatState({ ship: combatShip({ pos: far }), asteroids: [big], projectiles: [sphere({ ...at })] })
    const r = resolve(state)
    expect(r.state.score).toBe(cfg.score.large)
    expect(r.state.asteroids.length).toBeGreaterThan(0)
    expect(r.events.some((e) => e.type === 'explosion')).toBe(true)
  })

  it('atinge inimigos e o chefe no raio', () => {
    const enemy = { id: 5, kind: 'hunter', pos: { ...at }, vel: { x: 0, y: 0 }, hp: 10, fireCooldown: 0 }
    const boss = { id: 6, profile: 'scouterMaster', pos: { x: at.x + 70, y: at.y }, vel: { x: 0, y: 0 }, hp: 50, maxHp: 50, fireCooldown: 0, pattern: 0, patternTimer: 0 }
    const state = combatState({ ship: combatShip({ pos: far }), enemies: [enemy], boss, projectiles: [sphere({ ...at })] })
    const r = resolve(state).state
    expect(r.enemies[0].hp).toBe(8)
    expect(r.boss.hp).toBe(48)
    expect(r.projectiles).toEqual([])
  })

  it('projetil comum segue a regra antiga (atravessa)', () => {
    const a = { ...makeAsteroid(1, 'large', { ...at }, { x: 0, y: 0 }), hp: 10 }
    const p = sphere({ ...at }, { blastDamage: undefined, blastRadius: undefined, piercingLeft: 1 })
    delete p.blastDamage
    delete p.blastRadius
    const r = resolve(combatState({ ship: combatShip({ pos: far }), asteroids: [a], projectiles: [p] })).state
    expect(r.asteroids[0].hp).toBe(9)
    expect(r.projectiles).toHaveLength(1)
  })
})
