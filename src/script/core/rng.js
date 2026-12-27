/**
 * Gerador pseudoaleatório com semente. Mesma semente, mesma sequência.
 * Todo sorteio do núcleo usa um `Rng` recebido por parâmetro, nunca `Math.random`.
 * @typedef {Object} Rng
 * @property {() => number} next Devolve o próximo número em [0, 1).
 */

/**
 * Cria um gerador com o algoritmo mulberry32 (pequeno, rápido e determinístico).
 * @param {number} seed Semente inteira. Valores não inteiros são truncados para 32 bits.
 * @returns {Rng}
 */
export function createRng(seed) {
  let state = seed | 0
  return {
    next() {
      state = (state + 0x6d2b79f5) | 0
      let t = state
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
  }
}
