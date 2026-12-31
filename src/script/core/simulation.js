import { GameConfig } from './config.js'
import { stepShip, fireShip, stepProjectile } from './physics.js'
import { detectCollisions, resolveCollisions } from './collision.js'
import { add, scale, wrap } from './vec2.js'

/**
 * @typedef {import('./collision.js').GameState} GameState
 * @typedef {import('./collision.js').CollisionEvent} CollisionEvent
 * @typedef {import('./physics.js').ShipInput} ShipInput
 * @typedef {import('./physics.js').Projectile} Projectile
 */

/**
 * Um passo de combate (primeira versão do `Simulation.step` da tarefa 12.1).
 * Ordem: nave (giro, propulsão, Impulso), disparo, invulnerabilidade, projéteis,
 * asteroides, colisões. Inimigos, chefe, power-ups e fim de onda entram nas
 * tarefas seguintes. Função pura: o estado entra e um novo estado sai.
 * @param {GameState} state
 * @param {ShipInput} input
 * @param {number} dt
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ state: GameState, events: CollisionEvent[] }}
 */
export function stepCombat(state, input, dt, rng, cfg = GameConfig) {
  if (state.phase === 'ended') return { state, events: [] }

  const moved = stepShip(state.ship, input, cfg, dt)
  const fired = fireShip(moved, input, cfg, dt)
  const ship = { ...fired.ship, invulnerableFor: Math.max(0, fired.ship.invulnerableFor - dt) }

  /** @type {Projectile[]} */
  const projectiles = []
  for (const p of state.projectiles) {
    const next = stepProjectile(p, cfg, dt)
    if (next) projectiles.push(next)
  }

  const asteroids = state.asteroids.map((a) => ({ ...a, pos: wrap(add(a.pos, scale(a.vel, dt)), cfg.arena) }))

  const next = { ...state, ship, asteroids, projectiles: projectiles.concat(fired.projectiles) }
  return resolveCollisions(next, detectCollisions(next, cfg), rng, cfg)
}
