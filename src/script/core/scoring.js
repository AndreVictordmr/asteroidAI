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

/**
 * Moeda concedida ao concluir um no (10.2, 19.3): fonte principal. Nao negativa e nao
 * decrescente na dificuldade. Tipos sem entrada (evento, loja) valem 0.
 * @param {1 | 2 | 3 | 'miniBoss' | 'boss' | string} difficulty
 * @param {{ nodeCoins: Record<string, number> }} cfg `GameConfig.currency`
 * @returns {number}
 */
export function nodeCoins(difficulty, cfg) {
  return Math.max(0, cfg.nodeCoins[difficulty] ?? 0)
}