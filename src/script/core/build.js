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
