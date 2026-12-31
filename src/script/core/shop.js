import { GameConfig } from './config.js'

/**
 * Loja permanente (11): libera melhorias e modelos com o Saldo. Nao concede melhoria de
 * atributo a nave (11.7). Funcoes puras: o progresso entra e um novo sai.
 *
 * @typedef {{ kind: 'upgrade', id: string } | { kind: 'model', id: string }} ShopItemRef
 * @typedef {{ ok: true, progress: import('./progress.js').ProgressData }
 *   | { ok: false, reason: 'insufficientFunds' | 'alreadyUnlocked' | 'unknownItem' }} PurchaseResult
 */

/**
 * Preco de um item, ou null se o id nao existe. Modelos usam `price`; melhorias usam o
 * preco da raridade em `GameConfig.permanentShop`.
 * @param {ShopItemRef} item
 * @param {import('./config.js').BuildUpgrade[]} upgrades
 * @param {import('./config.js').ShipModel[]} models
 * @param {Record<string, number>} [priceByRarity]
 * @returns {number | null}
 */
export function priceOf(item, upgrades, models, priceByRarity = GameConfig.permanentShop.priceByRarity) {
  if (item.kind === 'model') return models.find((m) => m.id === item.id)?.price ?? null
  const u = upgrades.find((x) => x.id === item.id)
  return u ? (priceByRarity[u.rarity] ?? null) : null
}

/**
 * Compra um item (11.2, 11.3, 11.4, 11.8). Recusa sem mudar o progresso se o id e
 * desconhecido, se ja esta liberado ou se o Saldo e menor que o preco. A gravacao em disco
 * e do `SaveSystem` (11.5).
 * @param {import('./progress.js').ProgressData} progress
 * @param {ShopItemRef} item
 * @param {import('./config.js').BuildUpgrade[]} upgrades
 * @param {import('./config.js').ShipModel[]} models
 * @param {Record<string, number>} [priceByRarity]
 * @returns {PurchaseResult}
 */
export function purchase(progress, item, upgrades, models, priceByRarity = GameConfig.permanentShop.priceByRarity) {
  const price = priceOf(item, upgrades, models, priceByRarity)
  if (price === null) return { ok: false, reason: 'unknownItem' }
  const list = item.kind === 'model' ? progress.unlockedModels : progress.unlockedUpgrades
  if (list.includes(item.id)) return { ok: false, reason: 'alreadyUnlocked' }
  if (progress.balance < price) return { ok: false, reason: 'insufficientFunds' }
  const balance = progress.balance - price
  return {
    ok: true,
    progress:
      item.kind === 'model'
        ? { ...progress, balance, unlockedModels: [...progress.unlockedModels, item.id] }
        : { ...progress, balance, unlockedUpgrades: [...progress.unlockedUpgrades, item.id] },
  }
}
