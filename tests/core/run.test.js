import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import { startRun, enterNode, completeNode } from '../../src/script/core/run.js'

const model = GameConfig.models[0]
const progress = { unlockedUpgrades: GameConfig.upgrades.catalog.map((u) => u.id) }

describe('startRun', () => {
  it('começa com build vazia, moeda zero e na tela do mapa (6.6)', () => {
    const run = startRun(model, 3, GameConfig)
    expect(run).toMatchObject({ build: [], coins: 0, screen: 'map', completedNodeIds: [], victory: false })
    expect(run.ship.hp).toBe(model.baseHp)
    expect(startRun(model, 3, GameConfig).map).toEqual(run.map)
  })
})

describe('enterNode', () => {
  it('só aceita o nó inicial antes de qualquer conclusão', () => {
    const run = startRun(model, 3, GameConfig)
    const other = run.map.nodes.find((n) => n.id !== run.map.startId).id
    expect(enterNode(run, other, createRng(1))).toBe(run)
    const entered = enterNode(run, run.map.startId, createRng(1))
    expect(entered.screen).toBe('combat')
    expect(entered.asteroids.length).toBeGreaterThan(0)
    expect(entered.wavesTotal).toBe(run.map.nodes[run.map.startId].waves)
  })

  it('recusa nó não ligado ao atual (18.2)', () => {
    const run = startRun(model, 3, GameConfig)
    const { run: done } = completeNode(enterNode(run, run.map.startId, createRng(1)), createRng(2), progress)
    expect(done.screen).toBe('map')
    const linked = done.map.nodes[done.currentNodeId].next
    const notLinked = done.map.nodes.find((n) => !linked.includes(n.id) && n.id !== done.currentNodeId).id
    expect(enterNode(done, notLinked, createRng(1))).toBe(done)
    expect(enterNode(done, linked[0], createRng(1))).not.toBe(done)
    expect(enterNode(done, done.currentNodeId, createRng(1))).toBe(done)
  })
})

describe('completeNode', () => {
  it('soma a moeda do nó, marca como concluído e aplica a recompensa (5.3)', () => {
    const run = startRun(model, 3, GameConfig)
    const node = run.map.nodes[run.map.startId]
    const entered = enterNode(run, node.id, createRng(1))
    const { run: done, reward } = completeNode(entered, createRng(5), progress)
    expect(done.completedNodeIds).toEqual([node.id])
    expect(done.coins).toBeGreaterThanOrEqual(GameConfig.currency.nodeCoins[node.difficulty])
    expect(reward).not.toBeNull()
    expect(done.asteroids).toEqual([])
    if (reward.kind === 'upgrade') expect(done.build.some((e) => e.id === reward.id)).toBe(true)
  })

  it('não conclui duas vezes nem fora do combate', () => {
    const run = startRun(model, 3, GameConfig)
    expect(completeNode(run, createRng(1), progress).run).toBe(run)
    const { run: done } = completeNode(enterNode(run, run.map.startId, createRng(1)), createRng(2), progress)
    expect(completeNode(done, createRng(2), progress).run).toBe(done)
  })

  it('o chefe termina a corrida com vitória e dá moeda extra (8.4)', () => {
    const run = startRun(model, 3, GameConfig)
    const atBoss = { ...run, screen: 'combat', currentNodeId: run.map.bossId, completedNodeIds: [0] }
    const { run: done, reward } = completeNode(atBoss, createRng(1), progress)
    expect(done).toMatchObject({ screen: 'ended', victory: true, phase: 'ended' })
    expect(done.coins).toBe(GameConfig.currency.nodeCoins.boss)
    expect(reward).toBeNull()
  })

  it('evento e loja concluem sem moeda', () => {
    const run = startRun(model, 3, GameConfig)
    const shop = run.map.nodes.find((n) => n.kind === 'shop')
    const { run: done } = completeNode({ ...run, screen: 'shop', currentNodeId: shop.id }, createRng(1), progress)
    expect(done.coins).toBe(0)
    expect(done.screen).toBe('map')
    expect(done.completedNodeIds).toEqual([shop.id])
  })
})
