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


/**
 * Reposiciona `p` na borda oposta quando ultrapassa a arena (1.5, 2.5, 3.5).
 * A arena vai de 0 a `width` e de 0 a `height`. Não mexe na velocidade.
 * @param {Vec2} p
 * @param {{ width: number, height: number }} arena
 * @returns {Vec2}
 */
export function wrap(p, arena) {
  return { x: wrapAxis(p.x, arena.width), y: wrapAxis(p.y, arena.height) }
}

/**
 * Módulo positivo em [0, size). O `>=` final cobre o arredondamento de valores
 * negativos minúsculos, que somados a `size` dariam exatamente `size`.
 * @param {number} v
 * @param {number} size
 * @returns {number}
 */
function wrapAxis(v, size) {
  const r = ((v % size) + size) % size
  return r >= size ? 0 : r
}
