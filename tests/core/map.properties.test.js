import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { generateMap, nextNodes } from '../../src/script/core/map.js'
import { difficultySpec } from '../../src/script/core/waves.js'
import { enterNode } from '../../src/script/core/run.js'
import { modelArb } from '../helpers/buildArbs.js'
import { seedArb, mapConfigArb, walkRun, choicesArb, unlockedArb } from '../helpers/runArbs.js'

/*
 * Propriedades 34 e 35 (mapa e escolha de rota).
 * Para reproduzir uma falha, use a semente que o fast-check imprime (`seed`) e a semente do mapa
 * que aparece no contraexemplo.
 */

/** Conjunto de nós alcançáveis a partir de `from`, sem passar por nós que `skip` recusa. */
function reachable(map, from, skip = () => false) {
  const seen = new Set()
  const stack = skip(map.nodes[from]) ? [] : [from]
  while (stack.length > 0) {
    const id = stack.pop()
    if (seen.has(id)) continue
    seen.add(id)
    for (const n of map.nodes[id].next) if (!skip(map.nodes[n])) stack.push(n)
  }
  return seen
}

describe('Property 34: Mapa', () => {
  // Garante: para qualquer semente e formato de camadas, o mapa tem início e chefe únicos, todo nó
  // está numa rota do início ao chefe, toda rota passa por loja e mini chefe e a mesma semente dá o mesmo mapa.
  it('início, chefe, rotas com loja e mini chefe, ondas de 1 a 5 e determinismo', () => {
    // Feature: asteroidV0.1, Property 34: Mapa (valida 18.1, 18.3, 18.4, 18.5, 19.1, 5.4)
    fc.assert(
      fc.property(mapConfigArb, seedArb, (cfg, seed) => {
        const map = generateMap(cfg, createRng(seed))
        const widths = cfg.map.layerWidths
        const last = widths.length - 1

        // Estrutura: ids = índices, camadas com a largura pedida, ligações só para a camada seguinte.
        map.nodes.forEach((n, i) => expect(n.id).toBe(i))
        widths.forEach((w, layer) => expect(map.nodes.filter((n) => n.layer === layer).length).toBe(w))
        for (const n of map.nodes) {
          for (const t of n.next) expect(map.nodes[t].layer).toBe(n.layer + 1)
          if (n.layer < last) expect(n.next.length).toBeGreaterThanOrEqual(1)
        }

        // Um nó inicial e um único chefe, na última camada.
        expect(map.nodes[map.startId].layer).toBe(0)
        expect(map.nodes[map.bossId].kind).toBe('boss')
        expect(map.nodes[map.bossId].layer).toBe(last)
        expect(map.nodes.filter((n) => n.kind === 'boss').length).toBe(1)

        // Caminho do início ao chefe e nenhum nó órfão (todo nó está em alguma rota até o chefe).
        const fromStart = reachable(map, map.startId)
        expect(fromStart.has(map.bossId)).toBe(true)
        expect(fromStart.size).toBe(map.nodes.length)
        for (const n of map.nodes) expect(reachable(map, n.id).has(map.bossId)).toBe(true)

        // Toda rota tem loja e mini chefe: sem passar por nós desse tipo, o chefe fica inalcançável.
        expect(reachable(map, map.startId, (n) => n.kind === 'shop').has(map.bossId)).toBe(false)
        expect(reachable(map, map.startId, (n) => n.kind === 'miniBoss').has(map.bossId)).toBe(false)

        // Combates: dificuldade 1 a 3, ondas de 1 a 5 dentro dos limites da dificuldade.
        for (const n of map.nodes.filter((x) => x.kind === 'combat')) {
          expect([1, 2, 3]).toContain(n.difficulty)
          // Sobrevivência conta por tempo: tem 1 onda e duration (tarefa de arena de sobrevivência).
          if (n.arena === 'survival') {
            expect(n.waves).toBe(1)
            continue
          }
          const spec = difficultySpec(n.difficulty, cfg)
          expect(n.waves).toBeGreaterThanOrEqual(Math.max(1, spec.minWaves))
          expect(n.waves).toBeLessThanOrEqual(Math.min(5, spec.maxWaves))
        }

        // Mesma semente, mesmo mapa.
        expect(generateMap(cfg, createRng(seed))).toEqual(map)
      }),
      { numRuns: 100 },
    )
  })

  it('o catálogo oferece três níveis de dificuldade (19.1)', () => {
    expect([1, 2, 3].map((l) => difficultySpec(l, GameConfig).maxWaves).every((w) => w >= 1 && w <= 5)).toBe(true)
  })
})

describe('Property 35: Escolha de rota', () => {
  // Garante: `nextNodes` só devolve nós ligados ao atual, e `enterNode` recusa (devolve o mesmo objeto,
  // sem alterar nada) qualquer nó que não seja o permitido; os permitidos são aceitos.
  it('nextNodes só devolve ligados e enterNode recusa os demais sem mudar o estado', () => {
    // Feature: asteroidV0.1, Property 35: Escolha de rota (valida 18.2)
    fc.assert(
      fc.property(modelArb, seedArb, choicesArb, unlockedArb, (model, seed, choices, unlocked) => {
        const run = walkRun(model, seed, choices, unlocked)
        const { map } = run

        for (const n of map.nodes) {
          const linked = nextNodes(map, n.id).map((x) => x.id)
          expect(linked).toEqual(n.next)
        }
        expect(nextNodes(map, -1)).toEqual([])

        const snapshot = JSON.stringify(run)
        const allowed =
          run.screen !== 'map'
            ? []
            : run.completedNodeIds.length === 0
              ? [map.startId]
              : nextNodes(map, run.currentNodeId).map((x) => x.id)

        for (const n of map.nodes) {
          const res = enterNode(run, n.id, createRng(seed + 2), GameConfig)
          if (allowed.includes(n.id)) {
            expect(res.currentNodeId).toBe(n.id)
            expect(res.screen).not.toBe('map')
          } else {
            expect(res).toBe(run)
            expect(JSON.stringify(run)).toBe(snapshot)
          }
        }
        // Nó inexistente também é recusado.
        expect(enterNode(run, map.nodes.length + 5, createRng(1), GameConfig)).toBe(run)
      }),
      { numRuns: 50 },
    )
  })
})
