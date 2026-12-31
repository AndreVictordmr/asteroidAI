// Geradores e auxiliares para as propriedades da arena de sobrevivência (56 a 63).
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { startRun, enterNode } from '../../src/script/core/run.js'
import { getModel } from '../../src/script/core/models.js'
import { createRng } from '../../src/script/core/rng.js'

export const DT = 1 / 120

/** Configuração com sobrevivência em todo combate da camada 2 em diante, para achar o nó rápido. */
export function survivalCfg(overrides = {}) {
  return { ...GameConfig, survival: { ...GameConfig.survival, chance: 1, ...overrides } }
}

/**
 * Entra num nó de sobrevivência do mapa da semente (caminho forçado: ignora a rota).
 * @returns {{ run: any, node: any, rng: import('../../src/script/core/rng.js').Rng }}
 */
export function enterSurvival(seed, cfg, difficulty) {
  const model = getModel('standard', cfg)
  // Alguns mapas não têm nó de combate depois da camada 1 (viraram evento): usa a próxima semente com nó de sobrevivência.
  let run = startRun(model, seed, cfg)
  for (let s = seed + 1; !run.map.nodes.some((n) => n.kind === 'combat' && n.arena === 'survival'); s++) run = startRun(model, s, cfg)
  const nodes = run.map.nodes.filter((n) => n.kind === 'combat' && n.arena === 'survival')
  const node = nodes.find((n) => n.difficulty === difficulty) ?? nodes[0]
  const rng = createRng(seed)
  const mapped = {
    ...run,
    completedNodeIds: [run.map.startId],
    currentNodeId: run.map.startId,
    map: { ...run.map, nodes: run.map.nodes.map((n) => (n.id === run.map.startId ? { ...n, next: [node.id] } : n)) },
  }
  return { run: enterNode(mapped, node.id, rng, cfg), node, rng }
}

/** Entrada da nave sem disparo (disparo quebraria asteroides e aumentaria a contagem). */
export const arbMoveInput = fc.record({
  turn: fc.constantFrom(-1, 0, 1),
  thrust: fc.boolean(),
  fire: fc.constant(false),
  dash: fc.boolean(),
})

/** Entrada completa, com disparo. */
export const arbFullInput = fc.record({
  turn: fc.constantFrom(-1, 0, 1),
  thrust: fc.boolean(),
  fire: fc.boolean(),
  dash: fc.boolean(),
})

export const arbSeed = fc.integer({ min: 1, max: 100000 })
export const arbDifficulty = fc.constantFrom(1, 2, 3)

/** Larguras de camada: início e chefe com 1 nó, camadas do meio com 1 a 4, de 5 a 9 camadas. */
export const arbLayerWidths = fc
  .array(fc.integer({ min: 1, max: 4 }), { minLength: 3, maxLength: 7 })
  .map((mid) => [1, ...mid, 1])
  .chain((widths) => {
    const last = widths.length - 1
    return fc
      .uniqueArray(fc.integer({ min: 1, max: last - 1 }), { minLength: 2, maxLength: 2 })
      .map(([shopLayer, miniBossLayer]) => ({ layerWidths: widths, shopLayer, miniBossLayer }))
  })