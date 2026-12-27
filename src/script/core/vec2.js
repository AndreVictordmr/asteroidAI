/**
 * @typedef {Object} Vec2
 * @property {number} x
 * @property {number} y
 */

/**
 * Cria um vetor 2D. Os vetores do núcleo são imutáveis: toda função devolve um novo.
 * @param {number} x
 * @param {number} y
 * @returns {Vec2}
 */
export function vec2(x, y) {
  return { x, y }
}

/**
 * @param {Vec2} a
 * @param {Vec2} b
 * @returns {Vec2}
 */
export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y }
}

/**
 * @param {Vec2} a
 * @param {Vec2} b
 * @returns {Vec2}
 */
export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y }
}

/**
 * @param {Vec2} v
 * @param {number} k
 * @returns {Vec2}
 */
export function scale(v, k) {
  return { x: v.x * k, y: v.y * k }
}

/**
 * Módulo (comprimento) do vetor.
 * @param {Vec2} v
 * @returns {number}
 */
export function length(v) {
  return Math.hypot(v.x, v.y)
}
