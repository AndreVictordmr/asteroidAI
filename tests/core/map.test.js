import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { generateMap, nextNodes } from '../../src/script/core/map.js'

describe('generateMap', () => {
  const map = generateMap(GameConfig, createRng(7))

  it('mesma semente gera o mesmo mapa (18.5)', () => {
    expect(generateMap(GameConfig, createRng(7))).toEqual(map)
  })

  it('tem um nó inicial e um chefe na última camada (18.1)', () => {
    const last = GameConfig.map.layerWidths.length - 1
    expect(map.nodes[map.startId].layer).toBe(0)
    expect(map.nodes[map.bossId]).toMatchObject({ kind: 'boss', layer: last })
    expect(map.nodes.filter((n) => n.kind === 'boss')).toHaveLength(1)
  })

  it('toda rota passa por loja e mini chefe, e todo nó alcança o chefe (18.3, 18.4)', () => {
    /** @param {number} id @returns {string[][]} */
    const routes = (id) => {
      const n = map.nodes[id]
      if (n.next.length === 0) return [[n.kind]]
      return n.next.flatMap((x) => routes(x)).map((r) => [n.kind, ...r])
    }
    const all = routes(map.startId)
    expect(all.length).toBeGreaterThan(0)
    for (const r of all) {
      expect(r).toContain('shop')
      expect(r).toContain('miniBoss')
      expect(r[r.length - 1]).toBe('boss')
    }
  })

  it('todo nó, exceto o inicial, tem entrada; combate tem de 1 a 5 ondas e dificuldade (5.4, 19.1)', () => {
    const incoming = new Set(map.nodes.flatMap((n) => n.next))
    for (const n of map.nodes) {
      if (n.id !== map.startId) expect(incoming.has(n.id)).toBe(true)
      if (n.kind === 'combat') {
        expect(n.waves).toBeGreaterThanOrEqual(1)
        expect(n.waves).toBeLessThanOrEqual(5)
        expect([1, 2, 3]).toContain(n.difficulty)
      }
    }
  })

  it('várias sementes mantêm as garantias', () => {
    for (let seed = 0; seed < 50; seed++) {
      const m = generateMap(GameConfig, createRng(seed))
      const reach = new Set([m.startId])
      for (const n of m.nodes) if (reach.has(n.id)) n.next.forEach((x) => reach.add(x))
      expect(reach.has(m.bossId)).toBe(true)
      expect(reach.size).toBe(m.nodes.length)
    }
  })

  it('nextNodes devolve só os nós ligados', () => {
    const start = map.nodes[map.startId]
    expect(nextNodes(map, map.startId).map((n) => n.id)).toEqual(start.next)
    expect(nextNodes(map, map.bossId)).toEqual([])
    expect(nextNodes(map, 999)).toEqual([])
  })

  it('recusa configuração inválida', () => {
    const bad = { ...GameConfig, map: { ...GameConfig.map, shopLayer: 0 } }
    expect(() => generateMap(bad, createRng(1))).toThrow()
  })
})
