import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { initialProgress, parseProgress, printProgress } from '../../src/script/core/progress.js'
import { applyRunToProgress, emptyRunStats } from '../../src/script/core/achievements.js'
import { shopListing, purchase } from '../../src/script/core/shop.js'

const summary = (o = {}) => ({ nodesCompleted: 0, score: 0, victory: false, ...o })
const catalogIds = cfg.upgrades.catalog.map((u) => u.id)
const modelIds = cfg.models.map((m) => m.id)

describe('catálogo de conquistas', () => {
  it('todo id de unlocks existe e não é item padrão', () => {
    const defaults = [...cfg.progress.defaultUnlockedUpgrades, ...cfg.progress.defaultUnlockedModels]
    for (const a of cfg.achievements) {
      for (const id of a.unlocks) {
        expect([...catalogIds, ...modelIds]).toContain(id)
        expect(defaults).not.toContain(id)
      }
    }
  })
  it('todo item fora do padrão é liberado por alguma conquista', () => {
    const all = new Set(cfg.achievements.flatMap((a) => a.unlocks))
    const missing = [...catalogIds, ...modelIds].filter(
      (id) => !cfg.progress.defaultUnlockedUpgrades.includes(id) && !cfg.progress.defaultUnlockedModels.includes(id) && !all.has(id),
    )
    expect(missing).toEqual([])
  })
  it('ids de conquista são únicos', () => {
    const ids = cfg.achievements.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('applyRunToProgress', () => {
  it('soma estatísticas e conta a partida', () => {
    const run = { ...emptyRunStats(), asteroids: 10, enemies: 2 }
    const { progress } = applyRunToProgress(initialProgress(), run, summary({ nodesCompleted: 4, score: 900, victory: true }))
    expect(progress.stats).toEqual({ runsPlayed: 1, runsWon: 1, asteroids: 10, enemies: 2, miniBosses: 0, bosses: 0, nodesCompleted: 4, bestScore: 900 })
  })
  it('derrota não conta vitória e bestScore guarda o maior', () => {
    const p0 = { ...initialProgress(), stats: { ...initialProgress().stats, bestScore: 500 } }
    const { progress } = applyRunToProgress(p0, emptyRunStats(), summary({ score: 100 }))
    expect(progress.stats.runsWon).toBe(0)
    expect(progress.stats.bestScore).toBe(500)
  })
  it('primeira partida obtém Primeiro voo e coloca os itens a venda', () => {
    const { progress, unlocked } = applyRunToProgress(initialProgress(), emptyRunStats(), summary())
    expect(unlocked.map((a) => a.id)).toEqual(['firstFlight'])
    expect(progress.achievements).toEqual(['firstFlight'])
    expect(progress.shopUnlocked).toEqual(['multiShot', 'shotRange'])
  })
  it('não repete conquista já obtida nem duplica itens', () => {
    const r1 = applyRunToProgress(initialProgress(), emptyRunStats(), summary())
    const r2 = applyRunToProgress(r1.progress, emptyRunStats(), summary())
    expect(r2.unlocked).toEqual([])
    expect(r2.progress.achievements).toEqual(['firstFlight'])
    expect(r2.progress.shopUnlocked).toEqual(['multiShot', 'shotRange'])
  })
  it('várias conquistas na mesma partida e acúmulo entre partidas', () => {
    const r1 = applyRunToProgress(initialProgress(), { ...emptyRunStats(), asteroids: 30 }, summary())
    expect(r1.unlocked.map((a) => a.id)).toEqual(['firstFlight'])
    const r2 = applyRunToProgress(r1.progress, { asteroids: 30, enemies: 20, miniBosses: 1, bosses: 1 }, summary())
    expect(r2.unlocked.map((a) => a.id)).toEqual(['rockHunter', 'firstBlood', 'guardBreaker', 'bossSlayer'])
    expect(r2.progress.shopUnlocked).toContain('interceptor')
  })
  it('não altera a entrada e o resultado faz ida e volta', () => {
    const p0 = initialProgress()
    const snap = structuredClone(p0)
    const { progress } = applyRunToProgress(p0, { asteroids: 400, enemies: 120, miniBosses: 3, bosses: 1 }, summary({ nodesCompleted: 30, victory: true }))
    expect(p0).toEqual(snap)
    expect(parseProgress(printProgress(progress))).toEqual({ ok: true, data: progress })
  })
})

describe('parseProgress: compatibilidade', () => {
  it('save antigo sem os campos novos usa os padrões', () => {
    const old = { version: 2, balance: 5, unlockedUpgrades: ['shotDamage'], unlockedModels: ['standard'], highScore: 9 }
    const r = parseProgress(JSON.stringify(old))
    expect(r.ok).toBe(true)
    expect(r.ok && r.data).toEqual({ ...old, stats: initialProgress().stats, achievements: [], shopUnlocked: [] })
  })
})

describe('shopListing e purchase (conquistas)', () => {
  it('sem conquistas, as listas ficam vazias', () => {
    expect(shopListing(initialProgress())).toEqual({ forSale: [], bought: [] })
  })
  it('separa à venda e comprado, com preço da raridade e do modelo', () => {
    const p = { ...initialProgress(), shopUnlocked: ['sphere', 'interceptor', 'pierce'], unlockedUpgrades: [...initialProgress().unlockedUpgrades, 'pierce'] }
    const { forSale, bought } = shopListing(p)
    expect(forSale).toEqual([
      { kind: 'upgrade', id: 'sphere', name: expect.any(String), price: cfg.permanentShop.priceByRarity.rare },
      { kind: 'model', id: 'interceptor', name: expect.any(String), price: 150 },
    ])
    expect(bought.map((i) => i.id)).toEqual(['pierce'])
  })
  it('itens padrão nunca aparecem', () => {
    const p = { ...initialProgress(), shopUnlocked: ['shotDamage', 'standard', 'sphere'] }
    const { forSale, bought } = shopListing(p)
    expect([...forSale, ...bought].map((i) => i.id)).toEqual(['sphere'])
  })
  it('purchase recusa item não liberado por conquista (locked) e aceita depois', () => {
    const p = { ...initialProgress(), balance: 1000 }
    expect(purchase(p, { kind: 'upgrade', id: 'sphere' }, cfg.upgrades.catalog, cfg.models)).toEqual({ ok: false, reason: 'locked' })
    const r = purchase({ ...p, shopUnlocked: ['sphere'] }, { kind: 'upgrade', id: 'sphere' }, cfg.upgrades.catalog, cfg.models)
    expect(r.ok).toBe(true)
  })
  it('já liberado vence locked; desconhecido vence tudo', () => {
    const p = { ...initialProgress(), balance: 1000 }
    expect(purchase(p, { kind: 'upgrade', id: 'shotDamage' }, cfg.upgrades.catalog, cfg.models)).toEqual({ ok: false, reason: 'alreadyUnlocked' })
    expect(purchase(p, { kind: 'model', id: 'x' }, cfg.upgrades.catalog, cfg.models)).toEqual({ ok: false, reason: 'unknownItem' })
  })
})