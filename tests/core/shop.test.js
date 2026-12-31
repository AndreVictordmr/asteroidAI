import { describe, it, expect } from 'vitest'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { purchase, priceOf } from '../../src/script/core/shop.js'
import { initialProgress } from '../../src/script/core/progress.js'

const ups = cfg.upgrades.catalog
const models = cfg.models
const rich = { ...initialProgress(), balance: 1000, shopUnlocked: ['sphere', 'bulwark', 'multiShot'] }

describe('priceOf', () => {
  it('modelo usa price; melhoria usa a raridade; desconhecido é null', () => {
    expect(priceOf({ kind: 'model', id: 'interceptor' }, ups, models)).toBe(150)
    expect(priceOf({ kind: 'upgrade', id: 'sphere' }, ups, models)).toBe(cfg.permanentShop.priceByRarity.rare)
    expect(priceOf({ kind: 'upgrade', id: 'nada' }, ups, models)).toBeNull()
  })
})

describe('purchase (11.2 a 11.4, 11.8)', () => {
  it('compra melhoria: desconta o preço e libera', () => {
    const r = purchase(rich, { kind: 'upgrade', id: 'sphere' }, ups, models)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.progress.balance).toBe(1000 - cfg.permanentShop.priceByRarity.rare)
      expect(r.progress.unlockedUpgrades).toContain('sphere')
    }
  })
  it('compra modelo: desconta e libera', () => {
    const r = purchase(rich, { kind: 'model', id: 'bulwark' }, ups, models)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.progress.balance).toBe(750)
      expect(r.progress.unlockedModels).toContain('bulwark')
    }
  })
  it('saldo insuficiente recusa sem alterar o progresso', () => {
    const p = { ...initialProgress(), balance: 10, shopUnlocked: ['sphere'] }
    const copy = structuredClone(p)
    expect(purchase(p, { kind: 'upgrade', id: 'sphere' }, ups, models)).toEqual({ ok: false, reason: 'insufficientFunds' })
    expect(p).toEqual(copy)
  })
  it('item já liberado é recusado', () => {
    expect(purchase(rich, { kind: 'upgrade', id: 'shotDamage' }, ups, models)).toEqual({ ok: false, reason: 'alreadyUnlocked' })
    expect(purchase(rich, { kind: 'model', id: 'standard' }, ups, models)).toEqual({ ok: false, reason: 'alreadyUnlocked' })
  })
  it('id desconhecido é recusado', () => {
    expect(purchase(rich, { kind: 'model', id: 'x' }, ups, models)).toEqual({ ok: false, reason: 'unknownItem' })
  })
  it('o padrão liberado cobre todas as categorias (11.6)', () => {
    const cats = new Set(ups.filter((u) => rich.unlockedUpgrades.includes(u.id)).map((u) => u.category))
    expect([...cats].sort()).toEqual(['acceleration', 'dash', 'help', 'shot'])
  })
})