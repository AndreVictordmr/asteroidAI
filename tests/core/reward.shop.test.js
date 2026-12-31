import { describe, it, expect } from 'vitest'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import {
  rollCombatReward,
  rollStock,
  buyFromStock,
  rerollCost,
  reroll,
  isExclusiveBlocked,
} from '../../src/script/core/build.js'

const catalog = GameConfig.upgrades.catalog
const all = catalog.map((u) => u.id)
const byId = (id) => catalog.find((u) => u.id === id)
const run = (build = [], coins = 0) => ({ modelId: 'standard', build, coins })

describe('rollCombatReward', () => {
  it('nunca oferece Modificação cujo slot está ocupado (22.13)', () => {
    const build = [{ id: 'bounce', level: 1 }, { id: 'drones', level: 1 }]
    for (let seed = 0; seed < 300; seed++) {
      const r = rollCombatReward(run(build), 2, all, catalog, GameConfig.rewards, createRng(seed))
      if (r.kind !== 'upgrade') continue
      const u = byId(r.id)
      if (u.group === 'modification') {
        expect(isExclusiveBlocked(build, u, catalog)).toBe(false)
        expect(build.some((e) => e.id === r.id)).toBe(false)
      }
      if (u.requires) expect(build.some((e) => e.id === u.requires)).toBe(true)
    }
  })

  it('nunca evolve nem repete Modificação instalada', () => {
    const build = [{ id: 'machineGun', level: 1 }]
    for (let seed = 0; seed < 200; seed++) {
      const r = rollCombatReward(run(build), 3, all, catalog, GameConfig.rewards, createRng(seed))
      expect(r.kind === 'upgrade' && r.id === 'machineGun').toBe(false)
    }
  })

  it('só concede melhorias liberadas', () => {
    for (let seed = 0; seed < 100; seed++) {
      const r = rollCombatReward(run(), 1, ['shotDamage'], catalog, GameConfig.rewards, createRng(seed))
      if (r.kind === 'upgrade') expect(r.id).toBe('shotDamage')
    }
  })

  it('devolve moeda quando não há candidato', () => {
    const r = rollCombatReward(run(), 2, [], catalog, GameConfig.rewards, createRng(1))
    expect(r).toEqual({ kind: 'coins', amount: GameConfig.rewards.fallbackCoins[1] })
  })

  it('evolui atributo que a build já tem, ou dá moeda se completo (23.2, 23.3)', () => {
    const cfg = { ...GameConfig.rewards, attributeWeight: 1 }
    const only = ['shotDamage']
    const rEvolve = rollCombatReward(run([{ id: 'shotDamage', level: 1 }]), 1, only, catalog, cfg, createRng(1))
    // A categoria sorteada pode não ser a de tiro: varre sementes e confere que, ao cair em tiro, evolui.
    let evolved = false
    for (let seed = 0; seed < 100; seed++) {
      const r = rollCombatReward(run([{ id: 'shotDamage', level: 1 }]), 1, only, catalog, cfg, createRng(seed))
      if (r.kind === 'upgrade') {
        expect(r).toEqual({ kind: 'upgrade', id: 'shotDamage', evolved: true })
        evolved = true
      }
    }
    expect(evolved).toBe(true)
    expect(rEvolve).toBeDefined()
    for (let seed = 0; seed < 100; seed++) {
      const r = rollCombatReward(run([{ id: 'shotDamage', level: 5 }]), 1, only, catalog, cfg, createRng(seed))
      expect(r.kind).toBe('coins')
    }
  })

  it('é determinística para a mesma semente', () => {
    const a = rollCombatReward(run(), 3, all, catalog, GameConfig.rewards, createRng(9))
    const b = rollCombatReward(run(), 3, all, catalog, GameConfig.rewards, createRng(9))
    expect(a).toEqual(b)
  })
})

describe('loja da partida', () => {
  const cfg = GameConfig.shop

  it('estoque: até 6 itens distintos, liberados, com preço da raridade, sem slot ocupado (21.1, 21.5, 21.6)', () => {
    const build = [{ id: 'bounce', level: 1 }, { id: 'shield', level: 1 }]
    for (let seed = 0; seed < 100; seed++) {
      const stock = rollStock(run(build), all, catalog, cfg, createRng(seed))
      expect(stock.items.length).toBeLessThanOrEqual(6)
      expect(new Set(stock.items.map((i) => i.id)).size).toBe(stock.items.length)
      for (const i of stock.items) {
        const u = byId(i.id)
        expect(i.price).toBe(cfg.priceByRarity[u.rarity])
        if (u.group === 'modification') {
          expect(build.some((e) => e.id === i.id)).toBe(false)
          expect(isExclusiveBlocked(build, u, catalog)).toBe(false)
        }
        if (u.requires) expect(build.some((e) => e.id === u.requires)).toBe(true)
      }
    }
  })

  it('estoque respeita a lista de liberadas', () => {
    const stock = rollStock(run(), ['shotDamage', 'speed'], catalog, cfg, createRng(1))
    expect(stock.items.map((i) => i.id).sort()).toEqual(['shotDamage', 'speed'])
  })

  it('compra desconta o preço, aplica a melhoria e tira o item', () => {
    const stock = { items: [{ id: 'shotDamage', price: 15 }, { id: 'speed', price: 15 }], rerolls: 0 }
    const r = buyFromStock(run([], 20), stock, 'shotDamage', catalog)
    expect(r.run.coins).toBe(5)
    expect(r.run.build).toEqual([{ id: 'shotDamage', level: 1 }])
    expect(r.stock.items.map((i) => i.id)).toEqual(['speed'])
  })

  it('compra sem moeda ou fora do estoque dá erro sem mudar nada', () => {
    const stock = { items: [{ id: 'shotDamage', price: 15 }], rerolls: 0 }
    expect(buyFromStock(run([], 14), stock, 'shotDamage', catalog)).toEqual({ error: 'insufficientFunds' })
    expect(buyFromStock(run([], 99), stock, 'speed', catalog)).toEqual({ error: 'notInStock' })
  })

  it('comprar uma Modificação tira do estoque as do mesmo slot', () => {
    const stock = { items: [{ id: 'bounce', price: 45 }, { id: 'machineGun', price: 45 }, { id: 'speed', price: 15 }], rerolls: 0 }
    const r = buyFromStock(run([], 100), stock, 'bounce', catalog)
    expect(r.stock.items.map((i) => i.id)).toEqual(['speed'])
  })

  it('renovação: custo cresce, desconta e sorteia novo estoque; sem moeda dá erro', () => {
    const stock = { items: [], rerolls: 2 }
    expect(rerollCost(stock, cfg)).toBe(cfg.rerollBase + 2 * cfg.rerollStep)
    expect(reroll(run([], 1), stock, all, catalog, cfg, createRng(1))).toEqual({ error: 'insufficientFunds' })
    const r = reroll(run([], 100), stock, all, catalog, cfg, createRng(1))
    expect(r.run.coins).toBe(100 - rerollCost(stock, cfg))
    expect(r.stock.rerolls).toBe(3)
    expect(r.stock.items.length).toBeLessThanOrEqual(6)
  })
})
