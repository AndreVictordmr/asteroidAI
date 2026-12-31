import { add, scale, wrap, wrapDelta } from './vec2.js'


/**
 * Drone (22.5): auxiliar que segue a nave em órbita e atira no alvo mais próximo.
 * @typedef {Object} Drone
 * @property {import('./vec2.js').Vec2} pos
 * @property {number} fireCooldown Segundos até poder atirar de novo (drone de tiro).
 * @property {'shooter' | 'guard'} [kind] Ausente vale 'shooter'.
 * @property {'idle' | 'spin'} [phase] Só no drone de proteção: 'spin' gira e dá dano.
 * @property {number} [timer] Só no drone de proteção: segundos restantes da fase (recarga em 'idle').
 * @property {number} [spinAngle] Só no drone de proteção: ângulo acumulado do giro.
 * @property {number[]} [hitIds] Só no drone de proteção: alvos já atingidos neste giro.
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

/** @param {Drone} d */
export const isGuard = (d) => d.kind === 'guard'

/**
 * Mantém exatamente `count` drones de proteção (mesma ideia de `syncDrones`). Recebe só os
 * drones de proteção. Nascem prontos para girar (`timer` 0).
 * @param {Drone[]} guards
 * @param {number} count
 * @param {{ pos: import('./vec2.js').Vec2 }} ship
 * @returns {Drone[]}
 */
export function syncGuards(guards, count, ship) {
  const n = Math.max(0, Math.floor(count))
  if (guards.length === n) return guards
  if (guards.length > n) return guards.slice(0, n)
  const created = []
  for (let i = guards.length; i < n; i++) {
    created.push({ pos: ship.pos, fireCooldown: 0, kind: /** @type {const} */ ('guard'), phase: /** @type {const} */ ('idle'), timer: 0, spinAngle: 0, hitIds: [] })
  }
  return [...guards, ...created]
}

/**
 * Drone de proteção: em repouso orbita perto da nave; com a recarga pronta e algum alvo a
 * `guard.trigger` px da nave, gira ao redor dela por `guard.activeTime` (o dano é aplicado
 * em `resolveCollisions`, uma vez por alvo) e depois entra em recarga por `guard.cooldown`.
 * @param {Drone[]} guards
 * @param {{ pos: import('./vec2.js').Vec2, angle: number }} ship
 * @param {Array<{ pos: import('./vec2.js').Vec2 }>} targets
 * @param {import('./config.js').GameConfig} cfg
 * @param {number} dt
 * @returns {Drone[]}
 */
export function stepGuards(guards, ship, targets, cfg, dt) {
  const g = cfg.drones.guard
  const n = guards.length
  return guards.map((drone, i) => {
    const base = (i / n) * Math.PI * 2
    const phase = drone.phase ?? 'idle'
    const timer = drone.timer ?? 0

    if (phase === 'spin') {
      const spinAngle = (drone.spinAngle ?? 0) + g.spinSpeed * dt
      const a = base + spinAngle
      const pos = wrap(add(ship.pos, scale({ x: Math.cos(a), y: Math.sin(a) }, g.spinRadius)), cfg.arena)
      const left = timer - dt
      if (left <= 0) return { ...drone, pos, phase: /** @type {const} */ ('idle'), timer: g.cooldown, spinAngle: 0, hitIds: [] }
      return { ...drone, pos, timer: left, spinAngle }
    }

    // Repouso: segue a órbita curta e espera a recarga.
    const a = ship.angle + base
    const orbit = wrap(add(ship.pos, scale({ x: Math.cos(a), y: Math.sin(a) }, cfg.drones.orbitRadius)), cfg.arena)
    const toOrbit = wrapDelta(orbit, drone.pos, cfg.arena)
    const pos = wrap(add(drone.pos, scale(toOrbit, Math.min(1, cfg.drones.followRate * dt))), cfg.arena)
    if (timer > 0) return { ...drone, pos, timer: Math.max(0, timer - dt) }

    const near = targets.some((t) => {
      const d = wrapDelta(t.pos, ship.pos, cfg.arena)
      return Math.hypot(d.x, d.y) <= g.trigger
    })
    if (!near) return { ...drone, pos }
    return { ...drone, pos, phase: /** @type {const} */ ('spin'), timer: g.activeTime, spinAngle: 0, hitIds: [] }
  })
}
