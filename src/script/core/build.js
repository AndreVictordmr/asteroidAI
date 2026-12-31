import { GameConfig } from './config.js'

/**
 * Build: melhorias de partida (design: Build). Tudo aqui é puro: a build entra e uma
 * nova build (ou as estatísticas) sai. O catálogo vem de `GameConfig.upgrades.catalog`.
 *
 * Conceito (JSDoc): os `@typedef` abaixo descrevem a forma dos objetos para o editor
 * checar os tipos, sem compilador.
 *
 * @typedef {import('./config.js').BuildUpgrade} BuildUpgrade
 * @typedef {import('./config.js').ShipModel} ShipModel
 * @typedef {import('./config.js').ShipStats} ShipStats
 */

/**
 * Entrada da build: id da melhoria e nível (Modificações têm sempre nível 1).
 * @typedef {Object} BuildEntry
 * @property {string} id
 * @property {number} level
 */

/** Categorias base, sempre ativas (22.11). */
const BASE_CATEGORIES = /** @type {const} */ (['shot', 'acceleration', 'dash'])

/**
 * @param {BuildUpgrade[]} catalog
 * @param {string} id
 * @returns {BuildUpgrade | undefined}
 */
function find(catalog, id) {
  return catalog.find((u) => u.id === id)
}

/**
 * Estatística que a melhoria altera: `stat` (atributo) ou `trait` (modificação).
 * @param {BuildUpgrade} u
 * @returns {keyof ShipStats | undefined}
 */
function statKey(u) {
  return u.stat ?? u.trait
}

/**
 * Uma melhoria só vale se a Modificação que ela exige está instalada (6.17).
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade} u
 * @returns {boolean}
 */
function requirementMet(build, u) {
  return !u.requires || build.some((e) => e.id === u.requires)
}

/**
 * Categorias ativas da build (22.11): as três base e cada subcategoria de Ajuda
 * que tem uma Modificação instalada. A ordem segue o catálogo.
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade[]} [catalog]
 * @returns {Array<'shot' | 'acceleration' | 'dash' | 'drones' | 'sustain' | 'shield'>}
 */
export function activeCategories(build, catalog = GameConfig.upgrades.catalog) {
  /** @type {Array<'shot' | 'acceleration' | 'dash' | 'drones' | 'sustain' | 'shield'>} */
  const active = [...BASE_CATEGORIES]
  for (const u of catalog) {
    if (u.group !== 'modification' || !u.sub || active.includes(u.sub)) continue
    if (build.some((e) => e.id === u.id)) active.push(u.sub)
  }
  return active
}

/**
 * Uma Modificação com grupo `exclusive` fica bloqueada quando outra Modificação do
 * mesmo grupo já está instalada (22.13). Use também ao montar candidatos de
 * recompensa e de loja. Melhorias sem `exclusive` nunca são bloqueadas.
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade} u
 * @param {BuildUpgrade[]} [catalog]
 * @returns {boolean}
 */
export function isExclusiveBlocked(build, u, catalog = GameConfig.upgrades.catalog) {
  if (!u.exclusive) return false
  return build.some((e) => e.id !== u.id && find(catalog, e.id)?.exclusive === u.exclusive)
}

/**
 * Ordem de computeStats: base do modelo, `set` das Modificações, soma dos `step`,
 * teto e piso (com `limitDelta` somado). Ids desconhecidos e melhorias cuja
 * Modificação exigida não está instalada são ignorados.
 *
 * Estatísticas da nave: `baseStats` do modelo mais `level * step` de cada entrada,
 * limitadas a `model.limits` (6.4, 6.11, 24.5). Ids desconhecidos e melhorias cuja
 * Modificação exigida não está instalada são ignorados.
 * @param {ShipModel} model
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade[]} [catalog]
 * @returns {ShipStats}
 */
export function computeStats(model, build, catalog = GameConfig.upgrades.catalog) {
  /** @type {Record<string, number>} */
  const stats = { ...model.baseStats }
  /** @type {Array<[BuildEntry, BuildUpgrade]>} */
  const active = []
  for (const entry of build) {
    const u = find(catalog, entry.id)
    if (u && requirementMet(build, u)) active.push([entry, u])
  }
  // 1) `set` das Modificações define valores (modo de tiro).
  for (const [, u] of active) Object.assign(stats, u.set)
  // 2) Soma dos `step`.
  for (const [entry, u] of active) {
    const key = statKey(u)
    if (key) stats[key] = (stats[key] ?? 0) + entry.level * (u.step ?? 0)
  }
  // 3) Teto e piso do modelo, com `limitDelta` das Modificações somado.
  /** @type {Record<string, number>} */
  const delta = {}
  for (const [, u] of active) {
    for (const [key, d] of Object.entries(u.limitDelta ?? {})) delta[key] = (delta[key] ?? 0) + d
  }
  for (const [key, limit] of Object.entries(model.limits)) {
    if (stats[key] === undefined) continue
    const d = delta[key] ?? 0
    if (limit.max !== undefined) stats[key] = Math.min(stats[key], limit.max + d)
    if (limit.min !== undefined) stats[key] = Math.max(stats[key], limit.min + d)
  }
  return /** @type {ShipStats} */ (stats)
}

/**
 * A melhoria está completa quando chegou ao `maxLevel` ou quando a estatística
 * dela já está no limite do modelo (6.12). Uma Modificação instalada está completa.
 * @param {ShipModel} model
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade} u
 * @param {BuildUpgrade[]} [catalog]
 * @returns {boolean}
 */
export function isComplete(model, build, u, catalog = GameConfig.upgrades.catalog) {
  const level = build.find((e) => e.id === u.id)?.level ?? 0
  if (level >= u.maxLevel) return true

  const key = statKey(u)
  const step = u.step ?? 0
  const limit = key && model.limits[key]
  if (!key || !limit || step === 0) return false
  const value = computeStats(model, build, catalog)[key] ?? 0
  if (step > 0 && limit.max !== undefined) return value >= limit.max
  if (step < 0 && limit.min !== undefined) return value <= limit.min
  return false
}

/**
 * Soma um nível a uma Melhoria_de_Atributo ou instala a melhoria no nível 1.
 * Devolve a própria build, sem mudança, quando:
 * - o id não existe no catálogo;
 * - é uma Modificação já instalada (6.5, 6.17);
 * - a Modificação exigida (`requires`) não está instalada (6.17);
 * - a melhoria está no `maxLevel` ou, se `model` foi informado, no limite do modelo.
 * @param {BuildEntry[]} build
 * @param {string} id
 * @param {BuildUpgrade[]} [catalog]
 * @param {ShipModel} [model] Opcional: ativa a checagem do Teto_de_Atributo.
 * @returns {BuildEntry[]}
 */
export function addOrEvolve(build, id, catalog = GameConfig.upgrades.catalog, model) {
  const u = find(catalog, id)
  if (!u || !requirementMet(build, u) || isExclusiveBlocked(build, u, catalog)) return build

  const current = build.find((e) => e.id === id)
  if (u.group === 'modification') {
    return current ? build : [...build, { id, level: 1 }]
  }
  if ((current?.level ?? 0) >= u.maxLevel) return build
  if (model && isComplete(model, build, u, catalog)) return build
  if (!current) return [...build, { id, level: 1 }]
  return build.map((e) => (e.id === id ? { ...e, level: e.level + 1 } : e))
}

/**
 * Remove uma melhoria. Só deve ser chamada por evento de remoção (20.5). As
 * melhorias que exigiam a removida (`requires`) saem junto, para não sobrarem
 * valores sem a Modificação que os sustenta.
 * @param {BuildEntry[]} build
 * @param {string} id
 * @param {BuildUpgrade[]} [catalog]
 * @returns {BuildEntry[]}
 */
export function removeUpgrade(build, id, catalog = GameConfig.upgrades.catalog) {
  const removed = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const e of build) {
      const requires = find(catalog, e.id)?.requires
      if (!removed.has(e.id) && requires && removed.has(requires)) {
        removed.add(e.id)
        grew = true
      }
    }
  }
  return build.filter((e) => !removed.has(e.id))
}

// ---------------------------------------------------------------------------
// Recompensa de combate (23) e loja da partida (21)
// ---------------------------------------------------------------------------

/**
 * Parte do `RunState` usada aqui (o tipo completo está em `run.js`).
 * @typedef {Object} RunBuildView
 * @property {string} modelId
 * @property {BuildEntry[]} build
 * @property {number} coins
 */

/**
 * @typedef {{ kind: 'upgrade', id: string, evolved: boolean } | { kind: 'coins', amount: number }} CombatReward
 * @typedef {{ items: Array<{ id: string, price: number }>, rerolls: number }} Stock
 * @typedef {import('./config.js').RewardConfig} RewardConfig
 * @typedef {import('./config.js').ShopConfig} ShopConfig
 * @typedef {import('./rng.js').Rng} Rng
 */

/**
 * @param {RunBuildView} run
 * @returns {ShipModel}
 */
function modelOf(run) {
  const model = GameConfig.models.find((m) => m.id === run.modelId)
  if (!model) throw new Error(`Modelo desconhecido: ${run.modelId}`)
  return model
}

/**
 * Sorteio uniforme de um item.
 * @template T
 * @param {T[]} list Não vazia.
 * @param {Rng} rng
 * @returns {T}
 */
function pickOne(list, rng) {
  return list[Math.min(list.length - 1, Math.floor(rng.next() * list.length))]
}

/**
 * Sorteio ponderado pela raridade. Se todos os pesos forem 0, sorteia por igual.
 * @param {BuildUpgrade[]} list Não vazia.
 * @param {RewardConfig['rarityWeights'][number]} weights
 * @param {Rng} rng
 * @returns {BuildUpgrade}
 */
function pickByRarity(list, weights, rng) {
  const total = list.reduce((s, u) => s + (weights[u.rarity] ?? 0), 0)
  if (!(total > 0)) return pickOne(list, rng)
  let r = rng.next() * total
  for (const u of list) {
    r -= weights[u.rarity] ?? 0
    if (r < 0) return u
  }
  return list[list.length - 1]
}

/**
 * A categoria sorteada vale para a melhoria: categoria base igual, ou subcategoria de Ajuda igual.
 * @param {BuildUpgrade} u
 * @param {string} category
 * @returns {boolean}
 */
function inCategory(u, category) {
  return u.category === category || u.sub === category
}

/**
 * A melhoria pode ser concedida agora? Vale o mesmo teste de `addOrEvolve`: modificação não
 * instalada, requisito cumprido, slot livre (22.13), atributo abaixo do nível máximo e do teto.
 * Use para montar candidatos de recompensa, loja e evento.
 * @param {BuildEntry[]} build
 * @param {BuildUpgrade} u
 * @param {BuildUpgrade[]} catalog
 * @param {ShipModel} [model]
 * @returns {boolean}
 */
export function canGrant(build, u, catalog, model) {
  return addOrEvolve(build, u.id, catalog, model) !== build
}

/**
 * Recompensa de combate (23.1 a 23.6). Sorteia o grupo (`attributeWeight` para Atributo, o resto
 * para Modificação) e uma categoria ativa. Grupo Atributo: evolui uma melhoria da categoria que a
 * build já tem (moeda se estiver completa) ou, se não tem nenhuma, concede uma liberada da categoria.
 * Grupo Modificação: concede uma liberada que a build não tem e cujo slot está livre, da categoria
 * ou de qualquer subcategoria de Ajuda ainda não instalada. Sem candidato, devolve moeda. Nunca
 * evolui nem troca uma Modificação instalada. Não aplica a recompensa: `completeNode` faz isso.
 * @param {RunBuildView} run
 * @param {1 | 2 | 3} difficulty
 * @param {string[]} unlocked Ids de melhorias liberadas.
 * @param {BuildUpgrade[]} catalog
 * @param {RewardConfig} cfg
 * @param {Rng} rng
 * @returns {CombatReward}
 */
export function rollCombatReward(run, difficulty, unlocked, catalog, cfg, rng) {
  const model = modelOf(run)
  const build = run.build
  const coins = /** @type {CombatReward} */ ({
    kind: 'coins',
    amount: cfg.fallbackCoins[difficulty - 1] ?? cfg.fallbackCoins[cfg.fallbackCoins.length - 1] ?? 0,
  })
  const weights = cfg.rarityWeights[difficulty - 1] ?? cfg.rarityWeights[cfg.rarityWeights.length - 1]
  const group = rng.next() < cfg.attributeWeight ? 'attribute' : 'modification'
  const active = activeCategories(build, catalog)
  const category = pickOne(active, rng)

  if (group === 'attribute') {
    const owned = build
      .map((e) => find(catalog, e.id))
      .filter((u) => u && u.group === 'attribute' && inCategory(u, category) && requirementMet(build, u))
    if (owned.length > 0) {
      const u = /** @type {BuildUpgrade} */ (pickOne(owned, rng))
      if (isComplete(model, build, u, catalog)) return coins
      return { kind: 'upgrade', id: u.id, evolved: true }
    }
    const candidates = catalog.filter(
      (u) => u.group === 'attribute' && inCategory(u, category) && unlocked.includes(u.id) && canGrant(build, u, catalog, model),
    )
    if (candidates.length === 0) return coins
    return { kind: 'upgrade', id: pickByRarity(candidates, weights, rng).id, evolved: false }
  }

  const candidates = catalog.filter(
    (u) =>
      u.group === 'modification' &&
      unlocked.includes(u.id) &&
      (inCategory(u, category) || (u.category === 'help' && !active.includes(/** @type {any} */ (u.sub)))) &&
      canGrant(build, u, catalog, model),
  )
  if (candidates.length === 0) return coins
  return { kind: 'upgrade', id: pickByRarity(candidates, weights, rng).id, evolved: false }
}

/**
 * Sorteia o estoque da loja da partida (21.1, 21.5, 21.6): até `cfg.size` (no máximo 6) melhorias
 * distintas, liberadas, que podem ser concedidas agora (sem Modificação instalada, sem slot ocupado,
 * com requisito cumprido). Preço pela raridade. Sorteio uniforme entre os candidatos.
 * @param {RunBuildView} run
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {ShopConfig} cfg
 * @param {Rng} rng
 * @returns {Stock}
 */
export function rollStock(run, unlocked, catalog, cfg, rng) {
  return { items: drawItems(run, unlocked, catalog, cfg, rng), rerolls: 0 }
}

/**
 * @param {RunBuildView} run
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {ShopConfig} cfg
 * @param {Rng} rng
 * @returns {Stock['items']}
 */
function drawItems(run, unlocked, catalog, cfg, rng) {
  const model = modelOf(run)
  const pool = catalog.filter((u) => unlocked.includes(u.id) && canGrant(run.build, u, catalog, model))
  const size = Math.min(6, cfg.size)
  /** @type {Stock['items']} */
  const items = []
  while (items.length < size && pool.length > 0) {
    const [u] = pool.splice(Math.min(pool.length - 1, Math.floor(rng.next() * pool.length)), 1)
    items.push({ id: u.id, price: cfg.priceByRarity[u.rarity] })
  }
  return items
}

/**
 * Compra um item do estoque (21.2, 21.3). Desconta o preço, aplica a melhoria e tira o item do
 * estoque (uma compra por item). Itens que deixaram de ser concedíveis depois da compra (por
 * exemplo, outra Modificação do mesmo slot) também saem. Erros não mudam o estado: `notInStock`
 * vale também para item que não pode mais ser aplicado.
 * @param {RunBuildView} run
 * @param {Stock} stock
 * @param {string} id
 * @param {BuildUpgrade[]} catalog
 * @returns {{ run: RunBuildView, stock: Stock } | { error: 'insufficientFunds' | 'notInStock' }}
 */
export function buyFromStock(run, stock, id, catalog) {
  const item = stock.items.find((i) => i.id === id)
  const u = find(catalog, id)
  if (!item || !u) return { error: 'notInStock' }
  const model = modelOf(run)
  if (!canGrant(run.build, u, catalog, model)) return { error: 'notInStock' }
  if (run.coins < item.price) return { error: 'insufficientFunds' }
  const build = addOrEvolve(run.build, id, catalog, model)
  const items = stock.items.filter((i) => {
    const other = find(catalog, i.id)
    return i.id !== id && !!other && canGrant(build, other, catalog, model)
  })
  return { run: { ...run, coins: run.coins - item.price, build }, stock: { ...stock, items } }
}

/**
 * Custo da próxima renovação: base mais passo por renovação anterior (21.4).
 * @param {Stock} stock
 * @param {ShopConfig} cfg
 * @returns {number}
 */
export function rerollCost(stock, cfg) {
  return cfg.rerollBase + cfg.rerollStep * stock.rerolls
}

/**
 * Renova o estoque (21.4): desconta `rerollCost` e sorteia novos itens. Sem moeda, não muda nada.
 * @param {RunBuildView} run
 * @param {Stock} stock
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {ShopConfig} cfg
 * @param {Rng} rng
 * @returns {{ run: RunBuildView, stock: Stock } | { error: 'insufficientFunds' }}
 */
export function reroll(run, stock, unlocked, catalog, cfg, rng) {
  const cost = rerollCost(stock, cfg)
  if (run.coins < cost) return { error: 'insufficientFunds' }
  const paid = { ...run, coins: run.coins - cost }
  return { run: paid, stock: { items: drawItems(paid, unlocked, catalog, cfg, rng), rerolls: stock.rerolls + 1 } }
}