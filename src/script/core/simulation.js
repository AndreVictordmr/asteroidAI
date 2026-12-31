import { GameConfig } from './config.js'
import { stepShip, fireShip, stepProjectile } from './physics.js'
import { detectCollisions, resolveCollisions } from './collision.js'
import { stepEnemy, stepBoss } from './enemies.js'
import { syncDrones, stepDrones } from './drones.js'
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
 * asteroides, inimigos, chefe, colisões. Drop de moeda e fim de onda entram nas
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
  const cooled = fired.ship
  // Recarga do escudo de impacto (22.8): so mexe no campo se ele esta em andamento.
  const shieldTick = (cooled.shieldCooldown ?? 0) > 0 ? { shieldCooldown: Math.max(0, cooled.shieldCooldown - dt) } : {}
  const ship = { ...cooled, ...shieldTick, invulnerableFor: Math.max(0, cooled.invulnerableFor - dt) }

  /** @type {Projectile[]} */
  const projectiles = []
  for (const p of state.projectiles) {
    const next = stepProjectile(p, cfg, dt)
    if (next) projectiles.push(next)
  }

  const asteroids = state.asteroids.map((a) => ({ ...a, pos: wrap(add(a.pos, scale(a.vel, dt)), cfg.arena) }))

  // Inimigos e chefe: movem-se e atiram na nave (a posicao da nave e a deste passo).
  /** @type {Projectile[]} */
  const enemyShots = []
  const enemies = state.enemies.map((e) => {
    const r = stepEnemy(e, ship, cfg, dt)
    enemyShots.push(...r.shots)
    return r.enemy
  })
  let boss = state.boss ?? null
  if (boss) {
    const r = stepBoss(boss, ship, cfg, dt)
    enemyShots.push(...r.shots)
    boss = r.boss
  }

  // Drones (22.5): a quantidade acompanha `stats.droneCount`; atiram nos alvos ja movidos.
  const droneSet = syncDrones(state.drones ?? [], ship.stats.droneCount ?? 0, ship)
  const droneStep = stepDrones(droneSet, ship, [...asteroids, ...enemies, ...(boss ? [boss] : [])], cfg, dt)

  const next = {
    ...state,
    ship,
    asteroids,
    enemies,
    boss,
    drones: droneStep.drones,
    projectiles: projectiles.concat(fired.projectiles, droneStep.shots, enemyShots),
  }
  return resolveCollisions(next, detectCollisions(next, cfg), rng, cfg)
}
