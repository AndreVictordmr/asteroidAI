import { GameConfig } from './config.js'
import { addOrEvolve, canGrant, removeUpgrade } from './build.js'
import { getModel } from './models.js'
import { refreshShip } from './run.js'

/**
 * Eventos do mapa (20). O catálogo é dado de configuração (`GameConfig.events`): acrescentar um
 * evento não exige mudar a lógica. Catálogo vazio é válido (20.4).
 *
 * @typedef {import('./config.js').EventDef} EventDef
 * @typedef {import('./config.js').EventOption} EventOption
 * @typedef {import('./run.js').RunState} RunState
 * @typedef {import('./config.js').BuildUpgrade} BuildUpgrade
 */

/**
 * Sorteia um evento do catálogo (20.1). Devolve `null` se o catálogo está vazio (20.4).
 * @param {EventDef[]} catalog
 * @param {import('./rng.js').Rng} rng
 * @returns {EventDef | null}
 */
export function rollEvent(catalog, rng) {
  if (catalog.length === 0) return null
  return catalog[Math.min(catalog.length - 1, Math.floor(rng.next() * catalog.length))]
}

/**
 * Sorteio uniforme.
 * @template T
 * @param {T[]} list Não vazia.
 * @param {import('./rng.js').Rng} rng
 * @returns {T}
 */
function pickOne(list, rng) {
  return list[Math.min(list.length - 1, Math.floor(rng.next() * list.length))]
}

/**
 * Aplica a opção escolhida sem custo de moeda (20.2). Só `remove` e `swapMod` mudam Modificações
 * instaladas, e só a indicada em `choice.removeId` (20.5, 6.17). Entradas inválidas (id que não é
 * Modificação instalada, sem candidato de troca) deixam o estado igual.
 * - `grant`: uma melhoria liberada da categoria, sorteada entre as que podem ser concedidas.
 * - `grantId`: a melhoria indicada, se puder ser concedida (não exige estar liberada).
 * - `remove`: remove a Modificação e as melhorias que dependiam dela.
 * - `swapMod`: troca a Modificação por outra liberada do mesmo slot (mesmo grupo `exclusive`, ou
 *   mesma categoria se não houver grupo), sorteada.
 * - `coins`, `heal`: somam moeda; curam vida até o máximo.
 * @param {RunState} run
 * @param {EventOption} opt
 * @param {{ removeId?: string }} choice
 * @param {string[]} unlocked
 * @param {BuildUpgrade[]} catalog
 * @param {import('./rng.js').Rng} rng
 * @returns {RunState}
 */
export function applyEventOption(run, opt, choice, unlocked, catalog, rng) {
  const model = getModel(run.modelId, GameConfig)
  const fx = opt.effect
  const installedMod = () => {
    const u = catalog.find((c) => c.id === choice.removeId)
    return u && u.group === 'modification' && run.build.some((e) => e.id === u.id) ? u : undefined
  }

  switch (fx.kind) {
    case 'coins':
      return { ...run, coins: Math.max(0, run.coins + fx.amount) }
    case 'heal':
      return { ...run, ship: { ...run.ship, hp: Math.min(run.ship.maxHp, run.ship.hp + fx.amount) } }
    case 'grantId': {
      const build = addOrEvolve(run.build, fx.id, catalog, model)
      return build === run.build ? run : refreshShip({ ...run, build })
    }
    case 'grant': {
      const pool = catalog.filter(
        (u) => (u.category === fx.category || u.sub === fx.category) && unlocked.includes(u.id) && canGrant(run.build, u, catalog, model),
      )
      if (pool.length === 0) return run
      return refreshShip({ ...run, build: addOrEvolve(run.build, pickOne(pool, rng).id, catalog, model) })
    }
    case 'remove': {
      const u = installedMod()
      return u ? refreshShip({ ...run, build: removeUpgrade(run.build, u.id, catalog) }) : run
    }
    case 'swapMod': {
      const u = installedMod()
      if (!u) return run
      const without = removeUpgrade(run.build, u.id, catalog)
      const pool = catalog.filter(
        (c) =>
          c.id !== u.id &&
          c.group === 'modification' &&
          unlocked.includes(c.id) &&
          (u.exclusive ? c.exclusive === u.exclusive : c.category === u.category) &&
          canGrant(without, c, catalog, model),
      )
      if (pool.length === 0) return run
      return refreshShip({ ...run, build: addOrEvolve(without, pickOne(pool, rng).id, catalog, model) })
    }
    default:
      return run
  }
}
