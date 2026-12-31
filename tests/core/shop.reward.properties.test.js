import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { GameConfig } from '../../src/script/core/config.js'
import { createRng } from '../../src/script/core/rng.js'
import {
  rollCombatReward,
  rollStock,
  buyFromStock,
  rerollCost,
  reroll,
  addOrEvolve,
  activeCategories,
  canGrant,
  isComplete,
  isExclusiveBlocked,
} from '../../src/script/core/build.js'
import { completeNode } from '../../src/script/core/run.js'
import { nodeCoins } from '../../src/script/core/scoring.js'
import { CATALOG } from '../helpers/buildArbs.js'
import { seedArb, unlockedArb, modelBuildArb, makeRun, ALL_IDS } from '../helpers/runArbs.js'

/*
 * Propriedades 15, 36 e 37 (estoque, recompensa de combate, compra e renovação).
 * Em falha, o fast-check imprime o `seed` da execução e o contraexemplo (inclui a semente do rng).
 */

const byId = (id) => CATALOG.find((u) => u.id === id)
const RARITIES = Object.keys(GameConfig.shop.priceByRarity)

describe('Property 15: Estoque da loja da partida', () => {
  // Garante: o estoque nunca passa de seis itens, não repete item, só traz melhorias liberadas e
  // aplicáveis (requisito cumprido, sem Modificação instalada e sem slot ocupado), com o preço da raridade.
  it('até 6 itens distintos, liberados, com preço da raridade e aplicáveis', () => {
    // Feature: asteroidV0.1, Property 15: Estoque da loja da partida (valida 21.1, 21.5, 21.6)
    fc.assert(
      fc.property(modelBuildArb, unlockedArb, seedArb, ({ model, build }, unlocked, seed) => {
        const run = makeRun(model, 1, build, 0)
        const stock = rollStock(run, unlocked, CATALOG, GameConfig.shop, createRng(seed))
        const ids = stock.items.map((i) => i.id)
        expect(stock.items.length).toBeLessThanOrEqual(6)
        expect(new Set(ids).size).toBe(ids.length)
        for (const item of stock.items) {
          const u = byId(item.id)
          expect(u).toBeDefined()
          expect(unlocked).toContain(item.id)
          expect(item.price).toBe(GameConfig.shop.priceByRarity[u.rarity])
          if (u.requires) expect(build.some((e) => e.id === u.requires)).toBe(true)
          if (u.group === 'modification') {
            expect(build.some((e) => e.id === item.id)).toBe(false)
            expect(isExclusiveBlocked(build, u, CATALOG)).toBe(false)
          }
        }
        // Estoque cheio sempre que há candidatos de sobra: o tamanho só cai por falta de candidatos.
        const candidates = CATALOG.filter((u) => unlocked.includes(u.id) && canGrant(build, u, CATALOG, model))
        expect(stock.items.length).toBe(Math.min(6, GameConfig.shop.size, candidates.length))
        expect(stock.rerolls).toBe(0)
      }),
      { numRuns: 100 },
    )
  })

  it('as raridades do catálogo têm preço configurado', () => {
    for (const u of CATALOG) expect(RARITIES).toContain(u.rarity)
  })
})

describe('Property 36: Recompensa de combate', () => {
  // Garante: a recompensa sempre respeita as regras de 23 (evolui atributo que existe e não está completo,
  // senão concede item novo liberado e aplicável, senão moeda) e nunca mexe em outra melhoria da build.
  // Também confere que a frequência do grupo Atributo tende a `attributeWeight`.
  it('evolui, concede ou dá moeda sem alterar o resto da build; frequência do grupo', () => {
    // Feature: asteroidV0.1, Property 36: Recompensa de combate (valida 6.5, 6.17, 23.1 a 23.6)
    fc.assert(
      fc.property(
        modelBuildArb,
        fc.constantFrom(1, 2, 3),
        unlockedArb,
        seedArb,
        ({ model, build }, difficulty, unlocked, seed) => {
          const run = makeRun(model, 1, build, 0)
          const r = rollCombatReward(run, difficulty, unlocked, CATALOG, GameConfig.rewards, createRng(seed))

          if (r.kind === 'coins') {
            expect(r.amount).toBe(GameConfig.rewards.fallbackCoins[difficulty - 1])
            return
          }
          const u = byId(r.id)
          expect(u).toBeDefined()
          if (u.requires) expect(build.some((e) => e.id === u.requires)).toBe(true)
          const next = addOrEvolve(build, r.id, CATALOG, model)

          if (r.evolved) {
            // Só atributo evolui, nunca Modificação; o item existe, não está completo e a categoria é ativa.
            expect(u.group).toBe('attribute')
            const entry = build.find((e) => e.id === r.id)
            expect(entry).toBeDefined()
            expect(isComplete(model, build, u, CATALOG)).toBe(false)
            expect(next.length).toBe(build.length)
            expect(next.find((e) => e.id === r.id).level).toBe(entry.level + 1)
            expect(next.filter((e) => e.id !== r.id)).toEqual(build.filter((e) => e.id !== r.id))
            expect(activeCategories(build, CATALOG).some((c) => u.category === c || u.sub === c)).toBe(true)
          } else {
            // Item novo: liberado, ainda fora da build, concedível (slot livre, requisito cumprido).
            expect(unlocked).toContain(r.id)
            expect(build.some((e) => e.id === r.id)).toBe(false)
            expect(canGrant(build, u, CATALOG, model)).toBe(true)
            expect(next).toEqual([...build, { id: r.id, level: 1 }])
            if (u.group === 'modification') expect(isExclusiveBlocked(build, u, CATALOG)).toBe(false)
            else expect(activeCategories(build, CATALOG).some((c) => u.category === c || u.sub === c)).toBe(true)
          }
        },
      ),
      { numRuns: 100 },
    )

    // Frequência: com build vazia e tudo liberado, toda rolagem concede item e o grupo segue o peso.
    const w = GameConfig.rewards.attributeWeight
    const emptyRun = makeRun(GameConfig.models[0], 1, [], 0)
    fc.assert(
      fc.property(seedArb, (seed) => {
        const rng = createRng(seed)
        const n = 1000
        let attributes = 0
        for (let i = 0; i < n; i++) {
          const r = rollCombatReward(emptyRun, 2, ALL_IDS, CATALOG, GameConfig.rewards, rng)
          expect(r.kind).toBe('upgrade')
          if (byId(r.id).group === 'attribute') attributes++
        }
        expect(Math.abs(attributes / n - w)).toBeLessThan(0.06)
      }),
      { numRuns: 5 },
    )
  })
})

describe('Property 37: Compra e renovação na loja da partida', () => {
  // Garante: comprar com moeda suficiente desconta exatamente o preço e aplica a melhoria; sem moeda
  // (ou item fora do estoque) devolve erro e nada muda; renovar custa `rerollCost`; sair da loja não gasta moeda.
  it('compra, renovação e saída da loja', () => {
    // Feature: asteroidV0.1, Property 37: Compra e renovação na loja da partida (valida 21.2 a 21.6)
    fc.assert(
      fc.property(
        modelBuildArb,
        unlockedArb,
        seedArb,
        fc.integer({ min: 0, max: 150 }),
        fc.nat({ max: 20 }),
        fc.nat({ max: 5 }),
        ({ model, build }, unlocked, seed, coins, pick, rerolls) => {
          const run = makeRun(model, 1, build, coins)
          const cfg = GameConfig.shop
          const stock = { ...rollStock(run, unlocked, CATALOG, cfg, createRng(seed)), rerolls }
          const before = JSON.stringify({ run, stock })

          // Compra de um item do estoque (ou de um id fora dele, quando `pick` passa do fim).
          const id = pick < stock.items.length ? stock.items[pick].id : 'inexistente'
          const bought = buyFromStock(run, stock, id, CATALOG)
          if (id === 'inexistente') {
            expect(bought).toEqual({ error: 'notInStock' })
          } else {
            const price = stock.items[pick].price
            if (coins >= price) {
              expect('error' in bought).toBe(false)
              expect(bought.run.coins).toBe(coins - price)
              expect(bought.run.build).toEqual(addOrEvolve(build, id, CATALOG, model))
              expect(bought.run.build).not.toEqual(build)
              expect(bought.stock.items.length).toBeLessThanOrEqual(6)
              expect(bought.stock.items.map((i) => i.id)).not.toContain(id)
              expect(bought.stock.rerolls).toBe(rerolls)
            } else {
              expect(bought).toEqual({ error: 'insufficientFunds' })
            }
          }

          // Renovação: custo base + passo * renovações; sem moeda, erro.
          const cost = rerollCost(stock, cfg)
          expect(cost).toBe(cfg.rerollBase + cfg.rerollStep * rerolls)
          const renewed = reroll(run, stock, unlocked, CATALOG, cfg, createRng(seed + 1))
          if (coins >= cost) {
            expect('error' in renewed).toBe(false)
            expect(renewed.run.coins).toBe(coins - cost)
            expect(renewed.run.build).toEqual(build)
            expect(renewed.stock.rerolls).toBe(rerolls + 1)
            expect(renewed.stock.items.length).toBeLessThanOrEqual(6)
            expect(new Set(renewed.stock.items.map((i) => i.id)).size).toBe(renewed.stock.items.length)
          } else {
            expect(renewed).toEqual({ error: 'insufficientFunds' })
          }

          // Entradas não são mutadas (funções puras), e erros não mudam nada.
          expect(JSON.stringify({ run, stock })).toBe(before)

          // Sair da loja (concluir o nó de loja) mantém a moeda não gasta.
          const shopNode = run.map.nodes.find((n) => n.kind === 'shop')
          const inShop = { ...run, screen: 'shop', currentNodeId: shopNode.id }
          const left = completeNode(inShop, createRng(seed), { unlockedUpgrades: unlocked }, GameConfig)
          expect(left.run.coins).toBe(coins + nodeCoins('shop', GameConfig.currency))
          expect(left.run.coins).toBe(coins)
          expect(left.reward).toBeNull()
          expect(left.run.screen).toBe('map')
        },
      ),
      { numRuns: 100 },
    )
  })
})
