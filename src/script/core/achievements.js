import { GameConfig } from './config.js'

/**
 * Conquistas: somam as estatisticas da partida ao progresso e liberam itens para a loja
 * permanente. Funcoes puras: o progresso entra e um novo sai.
 *
 * Contagem da partida, mantida pela sessao a partir dos eventos de destruicao.
 * @typedef {{ asteroids: number, enemies: number, miniBosses: number, bosses: number }} RunStats
 */

/**
 * Contadores zerados para o inicio de uma partida.
 * @returns {RunStats}
 */
export function emptyRunStats() {
  return { asteroids: 0, enemies: 0, miniBosses: 0, bosses: 0 }
}

/**
 * Soma uma partida terminada ao progresso, avalia as conquistas ainda nao obtidas e coloca
 * os itens delas a venda (`shopUnlocked`, sem repetir). Nao mexe em saldo nem recorde
 * (isso e do `finishRun`).
 * @param {import('./progress.js').ProgressData} progress
 * @param {RunStats} runStats
 * @param {{ nodesCompleted: number, score: number, victory: boolean }} summary Resumo de `finishRun`.
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ progress: import('./progress.js').ProgressData, unlocked: import('./config.js').Achievement[] }}
 */
export function applyRunToProgress(progress, runStats, summary, cfg = GameConfig) {
  const s = progress.stats
  const stats = {
    runsPlayed: s.runsPlayed + 1,
    runsWon: s.runsWon + (summary.victory ? 1 : 0),
    asteroids: s.asteroids + runStats.asteroids,
    enemies: s.enemies + runStats.enemies,
    miniBosses: s.miniBosses + runStats.miniBosses,
    bosses: s.bosses + runStats.bosses,
    nodesCompleted: s.nodesCompleted + summary.nodesCompleted,
    bestScore: Math.max(s.bestScore, summary.score),
  }
  const unlocked = cfg.achievements.filter((a) => !progress.achievements.includes(a.id) && stats[a.stat] >= a.atLeast)
  const achievements = [...progress.achievements, ...unlocked.map((a) => a.id)]
  const shopUnlocked = [...progress.shopUnlocked]
  for (const a of unlocked) for (const id of a.unlocks) if (!shopUnlocked.includes(id)) shopUnlocked.push(id)
  return { progress: { ...progress, stats, achievements, shopUnlocked }, unlocked }
}