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

/**
 * Moeda solta ao destruir um alvo (10.1): fonte secundaria. Sorteia uma vez com `rng`:
 * devolve a quantidade configurada se `r < chance`, senao 0. Tipo sem entrada devolve 0
 * sem consumir o `rng`.
 * @param {ScorableKind} kind Tamanho de asteroide ou tipo de inimigo.
 * @param {{ drops: Record<string, { chance: number, amount: number }> }} cfg `GameConfig.currency`
 * @param {import('./rng.js').Rng} rng
 * @returns {number}
 */
export function maybeCoinDrop(kind, cfg, rng) {
  const drop = cfg.drops[kind]
  if (!drop) return 0
  return rng.next() < drop.chance ? Math.max(0, drop.amount) : 0
}

/**
 * Resumo de uma partida (10.4).
 * @typedef {Object} RunSummary
 * @property {number} nodesCompleted
 * @property {number} score
 * @property {number} coinsLeft Moeda que sobrou e foi somada ao Saldo.
 * @property {boolean} victory
 * @property {boolean} newRecord Verdadeiro so se a pontuacao supera o recorde anterior (10.5).
 */

/**
 * Fecha a partida (10.3, 10.5): soma a moeda que sobrou ao Saldo, atualiza o recorde e
 * monta o resumo. Funcao pura; quem grava no disco e o `SaveSystem`.
 * @param {import('./progress.js').ProgressData} progress
 * @param {{ coins: number, score: number, completedNodeIds: number[] }} run
 * @param {boolean} victory
 * @returns {{ progress: import('./progress.js').ProgressData, summary: RunSummary }}
 */
export function finishRun(progress, run, victory) {
  const newRecord = run.score > progress.highScore
  return {
    progress: {
      ...progress,
      balance: progress.balance + run.coins,
      highScore: Math.max(progress.highScore, run.score),
    },
    summary: {
      nodesCompleted: run.completedNodeIds.length,
      score: run.score,
      coinsLeft: run.coins,
      victory,
      newRecord,
    },
  }
}
