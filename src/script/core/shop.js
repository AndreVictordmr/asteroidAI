import { GameConfig } from './config.js'

/**
 * Loja permanente (11): libera melhorias e modelos com o Saldo. Nao concede melhoria de
 * atributo a nave (11.7). Funcoes puras: o progresso entra e um novo sai.
 *
 * @typedef {{ kind: 'upgrade', id: string } | { kind: 'model', id: string }} ShopItemRef
 * @typedef {{ ok: true, progress: import('./progress.js').ProgressData }
 *   | { ok: false, reason: 'insufficientFunds' | 'alreadyUnlocked' | 'unknownItem' | 'locked' }} PurchaseResult
 * @typedef {{ kind: 'upgrade' | 'model', id: string, name: string, price: number }} ListItem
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
 * desconhecido, se ja esta liberado, se nenhuma conquista o colocou a venda (locked) ou se
 * o Saldo e menor que o preco. A gravacao em disco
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
  if (!progress.shopUnlocked.includes(item.id)) return { ok: false, reason: 'locked' }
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

/**
 * Lista da loja permanente: o que as conquistas puseram a venda e o que ja foi comprado.
 * Itens liberados por padrao nunca aparecem (nao estao em `shopUnlocked`).
 * @param {import('./progress.js').ProgressData} progress
 * @param {import('./config.js').GameConfig} [cfg]
 * @returns {{ forSale: ListItem[], bought: ListItem[] }}
 */
export function shopListing(progress, cfg = GameConfig) {
  /** @type {ListItem[]} */ const forSale = []
  /** @type {ListItem[]} */ const bought = []
  const upgrades = cfg.upgrades.catalog
  for (const id of progress.shopUnlocked) {
    const isModel = cfg.models.some((m) => m.id === id)
    const kind = isModel ? 'model' : 'upgrade'
    const price = priceOf({ kind, id }, upgrades, cfg.models, cfg.permanentShop.priceByRarity)
    const def = isModel ? cfg.models.find((m) => m.id === id) : upgrades.find((x) => x.id === id)
    if (price === null || !def) continue
    const owned = (isModel ? progress.unlockedModels : progress.unlockedUpgrades).includes(id)
    const defaults = isModel ? cfg.progress.defaultUnlockedModels : cfg.progress.defaultUnlockedUpgrades
    if (defaults.includes(id)) continue
    ;(owned ? bought : forSale).push({ kind, id, name: def.name, price })
  }
  return { forSale, bought }
}