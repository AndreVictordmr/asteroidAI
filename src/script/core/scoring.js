/**
 * Chave de pontuacao: tamanho de asteroide ou, depois, tipo de inimigo.
 * @typedef {string} ScorableKind
 */

/**
 * Pontos por destruir um alvo (3.4, 7.3). `cfg` e `GameConfig.score`.
 * @param {ScorableKind} kind
 * @param {Record<string, number>} cfg
 * @returns {number}
 */
export function pointsFor(kind, cfg) {
  return cfg[kind] ?? 0
}
