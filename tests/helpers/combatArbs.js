import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { makeAsteroid } from '../../src/script/core/asteroids.js'

/*
 * Arbitraries de combate: asteroides, projeteis e estados minimos (GameState)
 * para testar colisoes. A nave fica sempre em SHIP_POS e os alvos do projetil
 * ficam longe dela, para so a colisao desejada acontecer.
 */

export const SIZES = /** @type {const} */ (['large', 'medium', 'small'])

/** Posicao fixa da nave: centro da arena. */
export const SHIP_POS = { x: 480, y: 360 }

export const sizeArb = fc.constantFrom(...SIZES)

/** Vetor velocidade qualquer (inclusive parado). */
const velArb = fc.record({
  x: fc.double({ min: -150, max: 150, noNaN: true }),
  y: fc.double({ min: -150, max: 150, noNaN: true }),
})

/** Asteroide longe da nave (canto superior esquerdo da arena), com `id` dado. */
export function farAsteroidArb(id = 1) {
  return fc
    .record({
      size: sizeArb,
      x: fc.double({ min: 100, max: 300, noNaN: true }),
      y: fc.double({ min: 100, max: 300, noNaN: true }),
      vel: velArb,
    })
    .map(({ size, x, y, vel }) => makeAsteroid(id, size, { x, y }, vel))
}

/** Nave de combate parada em SHIP_POS. */
export function combatShip(over = {}) {
  return {
    pos: { ...SHIP_POS },
    vel: { x: 0, y: 0 },
    angle: 0,
    stats: GameConfig.ship.stats,
    hp: GameConfig.ship.startHp,
    maxHp: 5,
    invulnerableFor: 0,
    ...over,
  }
}

/** GameState minimo com defaults; `over` sobrescreve campos. */
export function combatState(over = {}) {
  return {
    ship: combatShip(),
    asteroids: [],
    enemies: [],
    projectiles: [],
    score: 0,
    phase: 'playing',
    nextId: 100,
    ...over,
  }
}

/**
 * Projetil da nave ou do drone que esta sobre o asteroide (dentro do raio,
 * deslocado ate 60% do raio do alvo), com dano, atravessamento e rebatidas dados.
 * @param {{ pos: {x:number,y:number}, radius: number }} target
 * @param {{ damage: import('fast-check').Arbitrary<number>, piercing: import('fast-check').Arbitrary<number>, bounces: import('fast-check').Arbitrary<number> }} opts
 */
export function projectileOnArb(target, opts) {
  return fc
    .record({
      ang: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
      frac: fc.double({ min: 0, max: 0.6, noNaN: true }),
      vel: velArb,
      owner: fc.constantFrom('ship', 'drone'),
      damage: opts.damage,
      piercingLeft: opts.piercing,
      bouncesLeft: opts.bounces,
    })
    .map(({ ang, frac, vel, owner, damage, piercingLeft, bouncesLeft }) => ({
      pos: {
        x: target.pos.x + Math.cos(ang) * frac * target.radius,
        y: target.pos.y + Math.sin(ang) * frac * target.radius,
      },
      vel,
      damage,
      traveled: 0,
      range: 500,
      piercingLeft,
      bouncesLeft,
      owner,
    }))
}

/**
 * Asteroide sobre a nave (contato certo): centro deslocado ate 30% do raio da nave.
 * @param {number} id
 */
export function asteroidOnShipArb(id = 1) {
  return fc
    .record({
      size: sizeArb,
      ang: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
      frac: fc.double({ min: 0, max: 0.3, noNaN: true }),
    })
    .map(({ size, ang, frac }) =>
      makeAsteroid(
        id,
        size,
        {
          x: SHIP_POS.x + Math.cos(ang) * frac * GameConfig.ship.radius,
          y: SHIP_POS.y + Math.sin(ang) * frac * GameConfig.ship.radius,
        },
        { x: 0, y: 0 },
      ),
    )
}

/** Projetil inimigo sobre a nave. */
export const enemyProjectileOnShipArb = fc
  .record({
    ang: fc.double({ min: 0, max: Math.PI * 2, noNaN: true }),
    frac: fc.double({ min: 0, max: 0.5, noNaN: true }),
  })
  .map(({ ang, frac }) => ({
    pos: {
      x: SHIP_POS.x + Math.cos(ang) * frac * GameConfig.ship.radius,
      y: SHIP_POS.y + Math.sin(ang) * frac * GameConfig.ship.radius,
    },
    vel: { x: 0, y: 0 },
    damage: 1,
    traveled: 0,
    range: 500,
    piercingLeft: 0,
    bouncesLeft: 0,
    owner: 'enemy',
  }))

/** Perigo que atinge a nave: asteroide em cima dela ou projetil inimigo. */
export const hazardOnShipArb = fc.oneof(
  asteroidOnShipArb(1).map((a) => ({ asteroids: [a], projectiles: [] })),
  enemyProjectileOnShipArb.map((p) => ({ asteroids: [], projectiles: [p] })),
)
