import { add, scale, wrap, wrapDelta } from './vec2.js'

/**
 * Drone (22.5): auxiliar que segue a nave em órbita e atira no alvo mais próximo.
 * @typedef {Object} Drone
 * @property {import('./vec2.js').Vec2} pos
 * @property {number} fireCooldown Segundos até poder atirar de novo.
 *
 * @typedef {import('./physics.js').Projectile} Projectile
 * @typedef {{ pos: import('./vec2.js').Vec2 }} Target
 */

/**
 * Ajusta a lista de drones para ter exatamente `count` (Property 40). Os drones
 * existentes ficam; os novos nascem na posição da nave com a recarga zerada.
 * @param {Drone[]} drones
 * @param {number} count
 * @param {{ pos: import('./vec2.js').Vec2 }} ship
 * @returns {Drone[]}
 */
export function syncDrones(drones, count, ship) {
  const n = Math.max(0, Math.floor(count))
  if (drones.length === n) return drones
  if (drones.length > n) return drones.slice(0, n)
  const created = []
  for (let i = drones.length; i < n; i++) created.push({ pos: ship.pos, fireCooldown: 0 })
  return [...drones, ...created]
}

/**
 * Atualiza os drones por `dt`: cada um se aproxima do seu ponto de órbita (distribuídos
 * em círculo ao redor da nave, girando com ela) e, com a recarga pronta, atira no alvo
 * mais próximo dentro de `cfg.drones.range`. Sem alvo, a recarga fica pronta.
 * Os projéteis têm `owner: 'drone'`.
 * @param {Drone[]} drones
 * @param {{ pos: import('./vec2.js').Vec2, angle: number }} ship
 * @param {Target[]} targets Asteroides, inimigos e chefe (qualquer coisa com `pos`).
 * @param {import('./config.js').GameConfig} cfg
 * @param {number} dt
 * @returns {{ drones: Drone[], shots: Projectile[] }}
 */
export function stepDrones(drones, ship, targets, cfg, dt) {
  const d = cfg.drones
  /** @type {Projectile[]} */
  const shots = []
  const n = drones.length

  const next = drones.map((drone, i) => {
    // Segue o ponto de órbita (a diferença usa o caminho mais curto, com wrap).
    const a = ship.angle + (i / n) * Math.PI * 2
    const orbit = wrap(add(ship.pos, scale({ x: Math.cos(a), y: Math.sin(a) }, d.orbitRadius)), cfg.arena)
    const toOrbit = wrapDelta(orbit, drone.pos, cfg.arena)
    const pos = wrap(add(drone.pos, scale(toOrbit, Math.min(1, d.followRate * dt))), cfg.arena)

    if (drone.fireCooldown > 0) return { pos, fireCooldown: Math.max(0, drone.fireCooldown - dt) }

    // Alvo mais próximo dentro do alcance.
    let best = null
    let bestDist = d.range
    for (const t of targets) {
      const delta = wrapDelta(t.pos, pos, cfg.arena)
      const dist = Math.hypot(delta.x, delta.y)
      if (dist <= bestDist) {
        best = delta
        bestDist = dist
      }
    }
    if (!best) return { pos, fireCooldown: 0 }

    const dir = bestDist > 0 ? scale(best, 1 / bestDist) : { x: 1, y: 0 }
    shots.push({
      pos,
      vel: scale(dir, d.projectileSpeed),
      damage: d.damage,
      traveled: 0,
      range: d.projectileRange,
      piercingLeft: 0,
      bouncesLeft: 0,
      owner: 'drone',
    })
    return { pos, fireCooldown: d.fireInterval }
  })

  return { drones: next, shots }
}
