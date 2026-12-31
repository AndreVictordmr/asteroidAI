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
 * Módulo positivo em [0, size). Só soma `size` quando o resto é negativo, para que
 * um valor já dentro da arena volte idêntico (o `%` é exato). O `>=` cobre o
 * arredondamento de negativos minúsculos, que somados a `size` dariam `size`.
 * @param {number} v
 * @param {number} size
 * @returns {number}
 */
function wrapAxis(v, size) {
  let r = v % size
  if (r < 0) r += size
  return r >= size ? 0 : r
}

/**
 * Diferenca a - b pelo caminho mais curto, considerando o wrap da arena.
 * Cada componente fica em [-size/2, size/2].
 * @param {Vec2} a
 * @param {Vec2} b
 * @param {{ width: number, height: number }} arena
 * @returns {Vec2}
 */
export function wrapDelta(a, b, arena) {
  return { x: deltaAxis(a.x - b.x, arena.width), y: deltaAxis(a.y - b.y, arena.height) }
}

/**
 * @param {number} d
 * @param {number} size
 * @returns {number}
 */
function deltaAxis(d, size) {
  if (d > size / 2) return d - size
  if (d < -size / 2) return d + size
  return d
}