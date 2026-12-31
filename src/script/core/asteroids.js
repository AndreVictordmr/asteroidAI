import { GameConfig } from './config.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {'large' | 'medium' | 'small'} AsteroidSize
 */

/**
 * Asteroide. `id` identifica o alvo (usado por projeteis que atravessam).
 * @typedef {Object} Asteroid
 * @property {number} id
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {AsteroidSize} size
 * @property {number} hp
 * @property {number} radius
 */

/** Tamanho que cada tamanho gera ao ser destruido (3.2, 3.3). */
const NEXT_SIZE = /** @type {const} */ ({ large: 'medium', medium: 'small', small: null })

/**
 * Cria um asteroide do tamanho dado, com hp e raio de `GameConfig`.
 * @param {number} id
 * @param {AsteroidSize} size
 * @param {Vec2} pos
 * @param {Vec2} vel
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {Asteroid}
 */
export function makeAsteroid(id, size, pos, vel, cfg = GameConfig) {
  const c = cfg.asteroids[size]
  return { id, pos, vel, size, hp: c.hp, radius: c.radius }
}

/**
 * Divide um asteroide destruido (3.2, 3.3, 3.6): grande gera dois medios, medio
 * gera tres pequenos (`splitCount` do tamanho), pequeno gera nada. Os fragmentos
 * nascem na posicao do pai e saem em leque em torno do rumo dele (passo delta > 0,
 * de `cfg.asteroids.splitAngle`), entao as direcoes sao sempre distintas. A
 * velocidade e a do tamanho mais `splitImpulse`. Velocidade e delta saem do `rng`.
 * Os fragmentos ainda nao tem `id`: quem os insere no estado atribui.
 * @param {Asteroid} a
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {Omit<Asteroid, 'id'>[]}
 */
export function splitAsteroid(a, rng, cfg = GameConfig) {
  const next = NEXT_SIZE[a.size]
  if (next === null) return []

  const count = cfg.asteroids[a.size].splitCount
  if (count <= 0) return []

  const c = cfg.asteroids[next]
  const { min, max } = cfg.asteroids.splitAngle
  const delta = min + rng.next() * (max - min)
  const heading = Math.atan2(a.vel.y, a.vel.x)
  // Leque centrado no rumo do pai: 2 fragmentos em -delta e +delta; 3 em -delta, 0 e +delta.
  const offsets =
    count === 1 ? [0] : Array.from({ length: count }, (_, i) => delta * (2 * i / (count - 1) - 1))

  return offsets.map((d) => {
    // 3.6: a quebra impulsiona os fragmentos para longe do ponto da quebra.
    const speed = c.speedMin + rng.next() * (c.speedMax - c.speedMin) + cfg.asteroids.splitImpulse
    const angle = heading + d
    return {
      pos: { x: a.pos.x, y: a.pos.y },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      size: next,
      hp: c.hp,
      radius: c.radius,
    }
  })
}
