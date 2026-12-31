import { describe, it, expect } from 'vitest'
import { detectCollisions, resolveCollisions } from '../../src/script/core/collision.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'
import { createRng } from '../../src/script/core/rng.js'
import { GameConfig } from '../../src/script/core/config.js'

const rng = () => createRng(1)

function ship(over = {}) {
  return {
    pos: { x: 480, y: 360 },
    vel: { x: 0, y: 0 },
    angle: 0,
    stats: GameConfig.ship.stats,
    hp: 3,
    maxHp: 3,
    invulnerableFor: 0,
    ...over,
  }
}

function proj(over = {}) {
  return {
    pos: { x: 100, y: 100 },
    vel: { x: 100, y: 0 },
    damage: 1,
    traveled: 0,
    range: 500,
    piercingLeft: 0,
    bouncesLeft: 0,
    owner: 'ship',
    ...over,
  }
}

function state(over = {}) {
  return {
    ship: ship(),
    asteroids: [],
    enemies: [],
    projectiles: [],
    score: 0,
    phase: 'playing',
    nextId: 100,
    ...over,
  }
}

const ast = (id, size, x, y) => makeAsteroid(id, size, { x, y }, { x: 0, y: 0 })
const run = (s) => resolveCollisions(s, detectCollisions(s), rng())

describe('detectCollisions', () => {
  it('detecta projetil dentro do raio e ignora fora', () => {
    const s = state({ asteroids: [ast(1, 'small', 100, 100), ast(2, 'small', 300, 300)], projectiles: [proj()] })
    expect(detectCollisions(s)).toEqual([{ type: 'projectileAsteroid', projectile: 0, asteroid: 0 }])
  })

  it('considera o wrap: projetil na borda acerta asteroide do lado oposto', () => {
    const s = state({ asteroids: [ast(1, 'small', 955, 100)], projectiles: [proj({ pos: { x: 2, y: 100 } })] })
    expect(detectCollisions(s)).toHaveLength(1)
  })

  it('detecta nave contra asteroide e contra projetil inimigo', () => {
    const s = state({
      asteroids: [ast(1, 'small', 480, 360)],
      projectiles: [proj({ owner: 'enemy', pos: { x: 480, y: 360 } })],
    })
    const types = detectCollisions(s).map((h) => h.type)
    expect(types).toContain('shipAsteroid')
    expect(types).toContain('shipProjectile')
  })

  it('nao acerta alvo ja atravessado', () => {
    const s = state({ asteroids: [ast(1, 'small', 100, 100)], projectiles: [proj({ hitIds: [1] })] })
    expect(detectCollisions(s)).toEqual([])
  })
})

describe('resolveCollisions: projetil contra asteroide', () => {
  it('causa dano, remove o projetil e nao destroi se sobra hp', () => {
    const s = state({ asteroids: [ast(1, 'large', 100, 100)], projectiles: [proj()] })
    const { state: r, events } = run(s)
    expect(r.asteroids[0].hp).toBe(GameConfig.asteroids.large.hp - 1)
    expect(r.projectiles).toEqual([])
    expect(r.score).toBe(0)
    expect(events).toEqual([])
  })

  it('destruir asteroide medio gera fragmentos com ids, soma pontos e emite explosion', () => {
    const s = state({ asteroids: [{ ...ast(1, 'medium', 100, 100), hp: 1 }], projectiles: [proj()] })
    const { state: r, events } = run(s)
    expect(r.asteroids.map((a) => a.size)).toEqual(['small', 'small', 'small'])
    expect(r.asteroids.map((a) => a.id)).toEqual([100, 101, 102])
    expect(r.nextId).toBe(103)
    expect(r.score).toBe(GameConfig.score.medium)
    expect(events).toEqual([{ type: 'explosion', at: { x: 100, y: 100 }, source: 'asteroid' }])
  })

  it('asteroide pequeno destruido nao gera fragmentos', () => {
    const s = state({ asteroids: [ast(1, 'small', 100, 100)], projectiles: [proj()] })
    const { state: r } = run(s)
    expect(r.asteroids).toEqual([])
    expect(r.score).toBe(GameConfig.score.small)
  })

  it('com piercingLeft o projetil atravessa e nao acerta o mesmo alvo de novo', () => {
    const s = state({ asteroids: [ast(1, 'large', 100, 100)], projectiles: [proj({ piercingLeft: 1 })] })
    const { state: r } = run(s)
    expect(r.projectiles).toHaveLength(1)
    expect(r.projectiles[0].piercingLeft).toBe(0)
    expect(r.projectiles[0].hitIds).toEqual([1])
    expect(detectCollisions(r)).toEqual([])
  })

  it('com bouncesLeft rebate: inverte a velocidade, sai do alvo e decrementa', () => {
    const s = state({
      asteroids: [ast(1, 'large', 100, 100)],
      projectiles: [proj({ pos: { x: 60, y: 100 }, vel: { x: 100, y: 0 }, bouncesLeft: 2 })],
    })
    const { state: r } = run(s)
    const p = r.projectiles[0]
    expect(p.bouncesLeft).toBe(1)
    expect(p.vel.x).toBeCloseTo(-100)
    expect(p.vel.y).toBeCloseTo(0)
    expect(p.pos.x).toBeLessThan(100 - GameConfig.asteroids.large.radius)
    expect(detectCollisions(r)).toEqual([])
  })

  it('dois projeteis no mesmo asteroide ja destruido: o segundo segue', () => {
    const s = state({
      asteroids: [ast(1, 'small', 100, 100)],
      projectiles: [proj(), proj()],
    })
    const { state: r } = run(s)
    expect(r.projectiles).toHaveLength(1)
    expect(r.score).toBe(GameConfig.score.small)
  })
})

describe('resolveCollisions: dano na nave', () => {
  it('asteroide tira hp, liga invulnerabilidade de 1,5 s e emite shipDamaged', () => {
    const s = state({ asteroids: [ast(1, 'small', 480, 360)] })
    const { state: r, events } = run(s)
    expect(r.ship.hp).toBe(2)
    expect(r.ship.invulnerableFor).toBe(1.5)
    expect(events).toEqual([{ type: 'shipDamaged' }])
    expect(r.phase).toBe('playing')
  })

  it('projetil inimigo tira hp e e removido', () => {
    const s = state({ projectiles: [proj({ owner: 'enemy', pos: { x: 480, y: 360 } })] })
    const { state: r } = run(s)
    expect(r.ship.hp).toBe(2)
    expect(r.projectiles).toEqual([])
  })

  it('nave invulneravel nao sofre dano', () => {
    const s = state({ ship: ship({ invulnerableFor: 0.5 }), asteroids: [ast(1, 'small', 480, 360)] })
    const { state: r, events } = run(s)
    expect(r.ship.hp).toBe(3)
    expect(r.ship.invulnerableFor).toBe(0.5)
    expect(events).toEqual([])
  })

  it('dois impactos no mesmo passo causam so um dano', () => {
    const s = state({ asteroids: [ast(1, 'small', 480, 360), ast(2, 'small', 485, 360)] })
    expect(run(s).state.ship.hp).toBe(2)
  })

  it('hp zero encerra a partida e emite runEnded', () => {
    const s = state({ ship: ship({ hp: 1 }), asteroids: [ast(1, 'small', 480, 360)] })
    const { state: r, events } = run(s)
    expect(r.ship.hp).toBe(0)
    expect(r.phase).toBe('ended')
    expect(events.map((e) => e.type)).toEqual(['shipDamaged', 'runEnded'])
  })

  it('partida encerrada nao muda mais', () => {
    const s = state({ phase: 'ended', asteroids: [ast(1, 'small', 480, 360)] })
    const { state: r, events } = run(s)
    expect(r).toBe(s)
    expect(events).toEqual([])
  })

  it('nao altera o estado de entrada', () => {
    const s = state({ asteroids: [ast(1, 'small', 100, 100)], projectiles: [proj()] })
    const copy = structuredClone(s)
    run(s)
    expect(s).toEqual(copy)
  })
})
