import { add, scale, length, wrap } from './vec2.js'

/**
 * @typedef {import('./vec2.js').Vec2} Vec2
 * @typedef {import('./config.js').ShipStats} ShipStats
 */

/**
 * Entrada da nave em um passo. `turn` vale -1, 0 ou 1; esquerda e direita
 * juntas chegam como 0 (as duas se anulam).
 * @typedef {Object} ShipInput
 * @property {-1 | 0 | 1} turn
 * @property {boolean} thrust
 * @property {boolean} fire
 */

/**
 * Parte da nave usada pela física. O `Ship` completo do design tem mais campos,
 * que `stepShip` devolve intactos.
 * @typedef {Object} Ship
 * @property {Vec2} pos
 * @property {Vec2} vel
 * @property {number} angle Radianos, em [0, 2π).
 * @property {ShipStats} stats
 */

/**
 * Configuração de `stepShip`: só a arena (o `GameConfig` inteiro também serve).
 * @typedef {Object} ShipConfig
 * @property {{ width: number, height: number }} arena
 */

const TWO_PI = Math.PI * 2

/**
 * Atualiza a nave por `dt` segundos: rotação, propulsão, atrito, limite de
 * velocidade e posição com wrap. Devolve uma nova nave.
 * @template {Ship} S
 * @param {S} ship
 * @param {ShipInput} input
 * @param {ShipConfig} cfg
 * @param {number} dt
 * @returns {S}
 */
export function stepShip(ship, input, cfg, dt) {
  const { stats } = ship

  // 1.1: giro a velocidade angular constante, mantendo o ângulo em [0, 2π).
  let angle = (ship.angle + input.turn * stats.angularSpeed * dt) % TWO_PI
  if (angle < 0) angle += TWO_PI
  if (angle >= TWO_PI) angle = 0

  let vel = ship.vel
  if (input.thrust) {
    // 1.2: acelera na direção apontada.
    vel = add(vel, scale({ x: Math.cos(angle), y: Math.sin(angle) }, stats.accel * dt))
  } else {
    // 1.3: sem propulsão, o atrito reduz a velocidade aos poucos.
    vel = scale(vel, Math.max(0, 1 - stats.friction * dt))
  }

  // 1.4: limite do módulo da velocidade.
  const speed = length(vel)
  if (speed > stats.maxSpeed) vel = scale(vel, stats.maxSpeed / speed)

  // 1.5: posição com wrap, velocidade preservada.
  const pos = wrap(add(ship.pos, scale(vel, dt)), cfg.arena)

  return { ...ship, angle, vel, pos }
}