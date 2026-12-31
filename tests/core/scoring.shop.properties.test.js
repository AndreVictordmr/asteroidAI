import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig as cfg } from '../../src/script/core/config.js'
import { nodeCoins, maybeCoinDrop, finishRun } from '../../src/script/core/scoring.js'
import { purchase, priceOf } from '../../src/script/core/shop.js'
import { progressArb, nonNegIntArb, UPGRADE_IDS, MODEL_IDS } from '../helpers/progressArbs.js'

const NUM_RUNS = 150
const upgrades = cfg.upgrades.catalog
const models = cfg.models
const allItems = [
  ...UPGRADE_IDS.map((id) => ({ kind: 'upgrade', id })),
  ...MODEL_IDS.map((id) => ({ kind: 'model', id })),
]
const itemArb = fc.constantFrom(...allItems)
const listOf = (p, item) => (item.kind === 'model' ? p.unlockedModels : p.unlockedUpgrades)
const price = (item) => priceOf(item, upgrades, models)

describe('Moeda, saldo e loja permanente (propriedades)', () => {
  // Feature: asteroidV0.1, Property 24: Moeda por nó e por drop
  // Garante que concluir um nó mais difícil nunca paga menos e que o drop sai só quando r < chance.
  // Requisitos: 10.1, 10.2, 19.3
  it('Property 24: nodeCoins é não negativa e crescente; maybeCoinDrop respeita r < p', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(1, 2, 3),
        fc.constantFrom(1, 2, 3),
        fc.constantFrom(...Object.keys(cfg.currency.drops)),
        fc.double({ min: 0, max: 1, noNaN: true }).filter((r) => r < 1),
        (a, b, kind, r) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a]
          expect(nodeCoins(lo, cfg.currency)).toBeGreaterThanOrEqual(0)
          expect(nodeCoins(hi, cfg.currency)).toBeGreaterThanOrEqual(nodeCoins(lo, cfg.currency))
          const { chance, amount } = cfg.currency.drops[kind]
          expect(maybeCoinDrop(kind, cfg.currency, { next: () => r })).toBe(r < chance ? amount : 0)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  it('Property 24 (complemento): drop com configuração arbitrária', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 50 }),
        fc.double({ min: 0, max: 1, noNaN: true }).filter((r) => r < 1),
        (chance, amount, r) => {
          const c = { drops: { x: { chance, amount } } }
          expect(maybeCoinDrop('x', c, { next: () => r })).toBe(r < chance ? amount : 0)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 25: Saldo e recorde ao fim da partida
  // Garante que a moeda que sobrou entra no saldo e o recorde só sobe quando a pontuação o supera.
  // Requisitos: 10.3, 10.5
  it('Property 25: finishRun soma saldo, atualiza recorde e marca newRecord', () => {
    fc.assert(
      fc.property(
        progressArb,
        nonNegIntArb.map((n) => Math.min(n, 1e9)),
        nonNegIntArb.map((n) => Math.min(n, 1e9)),
        fc.array(fc.nat({ max: 30 }), { maxLength: 8 }),
        fc.boolean(),
        (p, coins, score, nodes, victory) => {
          const p0 = { ...p, balance: Math.min(p.balance, 1e9), highScore: Math.min(p.highScore, 1e9) }
          const { progress, summary } = finishRun(p0, { coins, score, completedNodeIds: nodes }, victory)
          expect(progress.balance).toBe(p0.balance + coins)
          expect(progress.highScore).toBe(Math.max(p0.highScore, score))
          expect(summary.newRecord).toBe(score > p0.highScore)
          expect(summary.coinsLeft).toBe(coins)
          expect(summary.nodesCompleted).toBe(nodes.length)
          expect(summary.victory).toBe(victory)
          expect(progress.unlockedUpgrades).toEqual(p0.unlockedUpgrades)
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 26: Compra bem-sucedida na loja permanente
  // Garante que, com saldo suficiente, o preço sai exato do saldo e o item passa a estar liberado.
  // Requisitos: 11.2, 11.8
  it('Property 26: compra com saldo suficiente debita o preço e libera o item', () => {
    fc.assert(
      fc.property(
        progressArb,
        itemArb,
        fc.integer({ min: 0, max: 5000 }),
        (p, item, extra) => {
          const base = { ...p, unlockedUpgrades: p.unlockedUpgrades.filter((i) => i !== item.id), unlockedModels: p.unlockedModels.filter((i) => i !== item.id) }
          // Modelo padrão é sempre liberado: só testamos itens que de fato estão fora da lista.
          fc.pre(!listOf(base, item).includes(item.id) && (item.kind !== 'model' || item.id !== MODEL_IDS[0]))
          const cost = price(item)
          const start = { ...base, balance: cost + extra, shopUnlocked: [item.id] }
          const r = purchase(start, item, upgrades, models)
          expect(r.ok).toBe(true)
          expect(r.progress.balance).toBe(extra)
          expect(listOf(r.progress, item)).toContain(item.id)
          expect(start.balance).toBe(cost + extra) // entrada não é mutada
        },
      ),
      { numRuns: NUM_RUNS },
    )
  })

  // Feature: asteroidV0.1, Property 27: Compra recusada na loja permanente
  // Garante que saldo insuficiente ou item já liberado gera erro tipado e deixa o progresso intacto.
  // Requisitos: 11.3, 11.4
  it('Property 27: compra recusada devolve o motivo e não altera o progresso', () => {
    fc.assert(
      fc.property(progressArb, itemArb, fc.nat({ max: 5000 }), (p, item, bal) => {
        const owned = listOf(p, item).includes(item.id)
        const cost = price(item)
        const start = owned ? p : { ...p, balance: Math.min(bal, cost - 1), shopUnlocked: [item.id] }
        fc.pre(owned || cost > 0)
        const snapshot = JSON.parse(JSON.stringify(start))
        const r = purchase(start, item, upgrades, models)
        expect(r.ok).toBe(false)
        expect(r.reason).toBe(owned ? 'alreadyUnlocked' : 'insufficientFunds')
        expect(start).toEqual(snapshot)
      }),
      { numRuns: NUM_RUNS },
    )
  })

  it('Property 27 (complemento): id desconhecido é recusado', () => {
    fc.assert(
      fc.property(progressArb, fc.constantFrom('upgrade', 'model'), (p, kind) => {
        const r = purchase(p, { kind, id: 'inexistente' }, upgrades, models)
        expect(r).toEqual({ ok: false, reason: 'unknownItem' })
      }),
      { numRuns: 20 },
    )
  })
})