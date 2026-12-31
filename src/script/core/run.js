import { GameConfig } from './config.js'
import { createRng } from './rng.js'
import { generateMap } from './map.js'
import { createShip, getModel } from './models.js'
import { addOrEvolve, rollCombatReward } from './build.js'
import { generate } from './waves.js'
import { nodeCoins } from './scoring.js'

/**
 * RunFlow: a corrida pelo mapa (design: RunFlow). Funções puras: o estado entra e um novo sai.
 *
 * @typedef {import('./map.js').GameMap} GameMap
 * @typedef {import('./build.js').BuildEntry} BuildEntry
 * @typedef {import('./build.js').CombatReward} CombatReward
 * @typedef {import('./models.js').FullShip} FullShip
 * @typedef {import('./config.js').ShipModel} ShipModel
 *
 * @typedef {Object} RunState
 * @property {number} seed
 * @property {string} modelId
 * @property {GameMap} map
 * @property {number} currentNodeId Nó inicial até a primeira entrada; depois, o último nó em que se entrou.
 * @property {number[]} completedNodeIds
 * @property {'map' | 'combat' | 'event' | 'shop' | 'ended'} screen
 * @property {boolean} victory
 * @property {number} coins
 * @property {number} score
 * @property {BuildEntry[]} build
 * @property {number} waveIndex
 * @property {number} wavesTotal
 * @property {FullShip} ship
 * @property {import('./asteroids.js').Asteroid[]} asteroids
 * @property {import('./enemies.js').Enemy[]} enemies
 * @property {import('./enemies.js').Boss | null} boss
 * @property {any[]} drones
 * @property {import('./physics.js').Projectile[]} projectiles
 * @property {'playing' | 'waveCleared' | 'nodeCleared' | 'ended'} phase
 * @property {number} nextId Próximo id livre de entidade.
 */

/**
 * Começa a corrida (6.6): build vazia, moeda zero, mapa gerado da semente (18.1, 18.5).
 * @param {ShipModel} model
 * @param {number} seed
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {RunState}
 */
export function startRun(model, seed, cfg = GameConfig) {
  const map = generateMap(cfg, createRng(seed))
  return {
    seed,
    modelId: model.id,
    map,
    currentNodeId: map.startId,
    completedNodeIds: [],
    screen: 'map',
    victory: false,
    coins: 0,
    score: 0,
    build: [],
    waveIndex: 0,
    wavesTotal: 0,
    ship: createShip(model, cfg),
    asteroids: [],
    enemies: [],
    boss: null,
    drones: [],
    projectiles: [],
    phase: 'playing',
    nextId: 0,
  }
}

/**
 * Recria a nave a partir do modelo e da build atual (novas estatísticas, recargas zeradas,
 * posição no centro), mantendo a vida: ela muda só pela diferença do máximo (sustentação),
 * com piso de 1 e teto no máximo novo. Chame depois de mudar a build fora de `enterNode`.
 * @param {RunState} run
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {RunState}
 */
export function refreshShip(run, cfg = GameConfig) {
  const model = getModel(run.modelId, cfg)
  if (!model) throw new Error(`Modelo desconhecido: ${run.modelId}`)
  const fresh = createShip(model, cfg, run.build)
  const hp = Math.min(fresh.maxHp, Math.max(1, run.ship.hp + (fresh.maxHp - run.ship.maxHp)))
  return { ...run, ship: { ...fresh, hp } }
}

/**
 * Entra em um nó (18.2). Só vale na tela do mapa e para um nó ligado ao nó concluído atual
 * (ou o nó inicial, antes de qualquer nó concluído). Caso contrário devolve o mesmo `run`.
 * Nó de combate, mini chefe e chefe: gera a Onda 1 (5.1, 8.1). Evento e loja só trocam a tela.
 * @param {RunState} run
 * @param {number} nodeId
 * @param {import('./rng.js').Rng} rng
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {RunState}
 */
export function enterNode(run, nodeId, rng, cfg = GameConfig) {
  const node = run.map.nodes[nodeId]
  if (!node || run.screen !== 'map' || run.completedNodeIds.includes(nodeId)) return run
  const allowed =
    run.completedNodeIds.length === 0
      ? nodeId === run.map.startId
      : run.completedNodeIds.includes(run.currentNodeId) && run.map.nodes[run.currentNodeId].next.includes(nodeId)
  if (!allowed) return run

  if (node.kind === 'event') return { ...run, currentNodeId: nodeId, screen: 'event' }
  if (node.kind === 'shop') return { ...run, currentNodeId: nodeId, screen: 'shop' }

  const ready = refreshShip({ ...run, currentNodeId: nodeId }, cfg)
  const wave = generate(node, 0, ready.ship.pos, cfg, rng, run.nextId)
  return {
    ...ready,
    screen: 'combat',
    waveIndex: 0,
    wavesTotal: node.waves ?? 1,
    asteroids: wave.asteroids,
    enemies: wave.enemies,
    boss: wave.boss,
    drones: [],
    projectiles: [],
    phase: 'playing',
    nextId: wave.nextId,
  }
}

/**
 * Conclui o nó atual (5.3, 8.4): soma a moeda do nó, marca como concluído e volta ao mapa.
 * Combate e mini chefe também sorteiam e aplicam a Recompensa_de_Combate. O chefe final termina
 * a corrida com vitória. Evento e loja concluem sem moeda nem recompensa. Fora de combate,
 * evento ou loja, ou com o nó já concluído, devolve o mesmo `run`.
 * @param {RunState} run
 * @param {import('./rng.js').Rng} rng
 * @param {{ unlockedUpgrades: string[] }} progress
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ run: RunState, reward: CombatReward | null }}
 */
export function completeNode(run, rng, progress, cfg = GameConfig) {
  const node = run.map.nodes[run.currentNodeId]
  if (!node || !['combat', 'event', 'shop'].includes(run.screen) || run.completedNodeIds.includes(node.id)) {
    return { run, reward: null }
  }
  const key = node.kind === 'combat' ? (node.difficulty ?? 1) : node.kind
  let coins = run.coins + nodeCoins(key, cfg.currency)
  let build = run.build
  /** @type {CombatReward | null} */
  let reward = null

  if (node.kind === 'combat' || node.kind === 'miniBoss') {
    const difficulty = node.kind === 'combat' ? (node.difficulty ?? 1) : cfg.rewards.miniBossDifficulty
    reward = rollCombatReward({ ...run, coins }, difficulty, progress.unlockedUpgrades, cfg.upgrades.catalog, cfg.rewards, rng)
    if (reward.kind === 'coins') coins += reward.amount
    else build = addOrEvolve(build, reward.id, cfg.upgrades.catalog, getModel(run.modelId, cfg))
  }

  const done = {
    ...run,
    coins,
    build,
    completedNodeIds: [...run.completedNodeIds, node.id],
    asteroids: [],
    enemies: [],
    boss: null,
    drones: [],
    projectiles: [],
  }
  if (node.kind === 'boss') {
    return { run: { ...done, screen: 'ended', victory: true, phase: 'ended' }, reward }
  }
  return { run: refreshShip({ ...done, screen: 'map', phase: 'nodeCleared' }, cfg), reward }
}
