import { difficultySpec } from './waves.js'

/**
 * Mapa de nós (18). Funções puras: o mapa depende só da configuração e do `rng` com semente (18.5).
 *
 * @typedef {'combat' | 'event' | 'shop' | 'miniBoss' | 'boss'} NodeKind
 * @typedef {Object} MapNode
 * @property {number} id Igual ao índice em `GameMap.nodes`.
 * @property {number} layer
 * @property {NodeKind} kind
 * @property {1 | 2 | 3} [difficulty] Só nós de combate.
 * @property {number} [waves] Ondas do nó (1 a 5): combate sorteia, mini chefe e chefe têm 1 (sobrevivência também).
 * @property {'wave' | 'survival'} [arena] Só combate; ausente vale 'wave'.
 * @property {number} [duration] Segundos da fase, só em arena de sobrevivência.
 * @property {string} [profile] Só mini chefe e chefe: id do perfil sorteado em GameConfig.bosses (ex. 'scouterMaster', 'eliteHunter').
 * @property {number[]} next Ids dos nós da camada seguinte ligados a este.
 * @typedef {Object} GameMap
 * @property {MapNode[]} nodes
 * @property {number} startId
 * @property {number} bossId
 */

/**
 * Sorteia o índice de uma lista com `rng`.
 * @param {number} n Tamanho da lista (> 0).
 * @param {import('./rng.js').Rng} rng
 * @returns {number}
 */
function pickIndex(n, rng) {
  return Math.min(n - 1, Math.floor(rng.next() * n))
}

/**
 * Gera o mapa (18.1). Camadas em losango (`cfg.map.layerWidths`): a primeira tem o nó inicial,
 * a última só o Nó_de_Chefe. Toda rota cruza cada camada uma vez, então uma camada só de lojas
 * e outra só de mini chefes garantem os dois em qualquer rota (18.3). Cada nó liga a um ou dois
 * nós da camada seguinte e todo nó da camada seguinte recebe pelo menos uma entrada (18.4).
 * Lança erro se a configuração do mapa for inválida.
 * @param {import('./config.js').GameConfig} cfg Usa `cfg.map` e `cfg.waves` (número de ondas por dificuldade).
 * @param {import('./rng.js').Rng} rng
 * @returns {GameMap}
 */
export function generateMap(cfg, rng) {
  const m = cfg.map
  const widths = m.layerWidths
  const last = widths.length - 1
  if (last < 2 || widths[0] !== 1 || widths[last] !== 1 || widths.some((w) => !(w >= 1))) {
    throw new Error('map.layerWidths inválido: mínimo 3 camadas, início e chefe com 1 nó')
  }
  for (const layer of [m.shopLayer, m.miniBossLayer]) {
    if (!(layer >= 1 && layer < last)) throw new Error('shopLayer e miniBossLayer devem ser camadas intermediárias')
  }
  if (m.shopLayer === m.miniBossLayer) throw new Error('shopLayer e miniBossLayer devem ser diferentes')

  /** @type {MapNode[]} */
  const nodes = []

  /** Faz do nó um combate da dificuldade da camada, com o número de ondas sorteado. @param {MapNode} node */
  function toCombat(node) {
    const level = /** @type {1 | 2 | 3} */ (Math.min(3, Math.max(1, m.difficultyByLayer[node.layer] ?? 1)))
    const spec = difficultySpec(level, cfg)
    node.kind = 'combat'
    node.difficulty = level
    // Sobrevivência só da camada 2 em diante; as primeiras camadas são sempre ondas.
    if (node.layer >= 2 && rng.next() < cfg.survival.chance) {
      const list = cfg.survival.durationByDifficulty
      node.arena = 'survival'
      node.duration = list[Math.min(level, list.length) - 1]
      node.waves = 1
      return
    }
    node.waves = spec.minWaves + pickIndex(spec.maxWaves - spec.minWaves + 1, rng)
  }
  /** @type {number[][]} */
  const layers = []
  for (let layer = 0; layer <= last; layer++) {
    /** @type {number[]} */
    const ids = []
    for (let i = 0; i < widths[layer]; i++) {
      /** @type {NodeKind} */
      let kind
      if (layer === last) kind = 'boss'
      else if (layer === m.shopLayer) kind = 'shop'
      else if (layer === m.miniBossLayer) kind = 'miniBoss'
      else if (layer === 0) kind = 'combat'
      else kind = rng.next() < m.eventChance ? 'event' : 'combat'

      /** @type {MapNode} */
      const node = { id: nodes.length, layer, kind, next: [] }
      if (kind === 'combat') {
        toCombat(node)
      } else if (kind === 'miniBoss' || kind === 'boss') {
        node.waves = 1
        const ids = cfg.bosses.tiers[kind]
        node.profile = ids[pickIndex(ids.length, rng)]
      }
      nodes.push(node)
      ids.push(node.id)
    }
    layers.push(ids)
  }

  for (let layer = 0; layer < last; layer++) {
    const from = layers[layer]
    const to = layers[layer + 1]
    const n = from.length
    const k = to.length
    /** @type {Array<Set<number>>} */
    const links = from.map((_, i) => new Set([n === 1 ? 0 : Math.round((i * (k - 1)) / (n - 1))]))
    // Todo nó da próxima camada precisa de uma entrada.
    for (let j = 0; j < k; j++) {
      if (links.some((s) => s.has(j))) continue
      links[k === 1 ? 0 : Math.round((j * (n - 1)) / (k - 1))].add(j)
    }
    // Segunda saída por sorteio, só para quem tem uma.
    links.forEach((s) => {
      if (s.size !== 1 || !(rng.next() < m.extraLinkChance)) return
      const t = [...s][0]
      const other = t + 1 < k ? t + 1 : t - 1
      if (other >= 0 && other !== t) s.add(other)
    })
    from.forEach((id, i) => {
      nodes[id].next = [...links[i]].sort((a, b) => a - b).map((j) => to[j])
    })
  }

  // Um evento nunca leva direto a outro evento: o destino vira combate (as camadas vêm em ordem).
  for (const node of nodes) {
    if (node.kind !== 'event') continue
    for (const id of node.next) if (nodes[id].kind === 'event') toCombat(nodes[id])
  }

  return { nodes, startId: layers[0][0], bossId: layers[last][0] }
}

/**
 * Nós para onde se pode ir a partir do nó atual (18.2).
 * @param {GameMap} map
 * @param {number} currentId
 * @returns {MapNode[]}
 */
export function nextNodes(map, currentId) {
  const node = map.nodes[currentId]
  return node ? node.next.map((id) => map.nodes[id]) : []
}
